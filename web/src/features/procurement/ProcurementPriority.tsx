import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ProcurementAgentPanel } from "./ProcurementAgentPanel";
import {
  procurementApi,
  type SupplierItem,
  type ValidateProcurementResponse,
  type ReplenishmentRequest,
} from "../../services/procurementApi";
import { apiRequest } from "../../services/apiClient";
import { PageHeader, KPICard } from "../../components/ui";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import styles from "./ProcurementPages.module.css";
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  FileText,
  Plus,
  X,
  Building2,
  Pill,
  ClipboardList,
  Search,
} from "lucide-react";

interface InventoryMedicineItem {
  id: string;
  name: string;
  code: string;
  unit?: string;
  minimumStockLevel?: number;
  currentStock?: number;
  minimumStock?: number;
  unitPrice?: number;
}

interface FacilityOption {
  id: string;
  name: string;
  code?: string;
  isActive?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}

export function ProcurementPriority() {
  const queryClient = useQueryClient();
  const [medicines, setMedicines] = useState<InventoryMedicineItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [replenishments, setReplenishments] = useState<ReplenishmentRequest[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>("");
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Duplicate submission prevention locks
  const [submittingMedId, setSubmittingMedId] = useState<string | null>(null);
  const [submittingReqId, setSubmittingReqId] = useState<string | null>(null);

  // Policy validation test state
  const [validationResult, setValidationResult] = useState<ValidateProcurementResponse | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  function getReplenishmentQuantity(med: InventoryMedicineItem): number {
    const minThreshold = med.minimumStockLevel ?? med.minimumStock ?? 100;
    return Math.max(minThreshold, 10);
  }

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [medList, supList, facList, reqList] = await Promise.all([
        apiRequest<InventoryMedicineItem[]>("/api/medicines"),
        procurementApi.getSuppliers(undefined, true),
        apiRequest<FacilityOption[]>("/api/facilities"),
        procurementApi.getReplenishmentRequests().catch(() => [] as ReplenishmentRequest[]),
      ]);
      const validFacilities = Array.isArray(facList)
        ? facList.filter((f) => f && f.id && f.isActive !== false)
        : [];
      setMedicines(medList || []);
      setSuppliers(supList || []);
      setFacilities(validFacilities);
      setReplenishments(Array.isArray(reqList) ? reqList : []);
      if (validFacilities.length > 0 && (!selectedFacilityId || !validFacilities.some((f) => f.id === selectedFacilityId))) {
        setSelectedFacilityId(validFacilities[0].id);
      }
      if (supList.length > 0 && (!selectedSupplierId || !supList.some((s) => s.id === selectedSupplierId))) {
        setSelectedSupplierId(supList[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load catalog data.");
    } finally {
      setIsLoading(false);
    }
  }, [selectedFacilityId, selectedSupplierId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleTestValidation(med: InventoryMedicineItem) {
    const facilityId = selectedFacilityId || facilities[0]?.id;
    const supplierId = selectedSupplierId || suppliers[0]?.id;
    const qty = getReplenishmentQuantity(med);

    if (!facilityId) {
      setError("Select a target healthcare facility before checking policy compliance.");
      return;
    }
    if (!supplierId) {
      setError("Select a supplier before checking policy compliance.");
      return;
    }

    setIsValidating(true);
    setError(null);
    try {
      const result = await procurementApi.validateProcurement({
        facilityId,
        supplierId,
        items: [
          {
            medicineId: med.id,
            requestedQuantity: qty,
            unitPrice: med.unitPrice || 12.5,
          },
        ],
      });
      setValidationResult(result);
    } catch (e) {
      setError(
        e instanceof Error
          ? "Policy validation could not be completed. Please try again."
          : "Policy validation could not be completed. Please try again."
      );
    } finally {
      setIsValidating(false);
    }
  }

  async function handleFastReplenish(med: InventoryMedicineItem) {
    if (submittingMedId) return;
    const facilityId = selectedFacilityId || facilities[0]?.id;
    const supplierId = selectedSupplierId || suppliers[0]?.id;
    const qty = getReplenishmentQuantity(med);
    const unitName = med.unit ?? "units";

    if (!facilityId) {
      setError("No registered clinical facility selected.");
      return;
    }
    if (!supplierId) {
      setError("No active supplier selected to fulfill order.");
      return;
    }

    setSubmittingMedId(med.id);
    setError(null);
    try {
      const order = await procurementApi.createPurchaseOrder({
        supplierId,
        facilityId,
        items: [
          {
            medicineId: med.id,
            requestedQuantity: qty,
            unitPrice: med.unitPrice || 12.0,
          },
        ],
      });

      // Submit immediately so the requisition enters PendingApproval and appears on the Approvals & Workflow views
      await procurementApi.submitPurchaseOrder(order.id);

      setSuccessMessage(
        `Purchase order PO-${order.id.slice(0, 8)} created & submitted for approval for ${med.name} (${qty} ${unitName}).`
      );

      // Invalidate queries so that other screens / views update immediately
      void queryClient.invalidateQueries({ queryKey: ["approvals", "pending"] });
      void queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });

      window.dispatchEvent(
        new CustomEvent("aserona:approval-updated", {
          detail: { orderId: order.id, status: "PendingApproval" },
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Requisition creation failed. Please try again.");
    } finally {
      setSubmittingMedId(null);
    }
  }

  async function handleConvertReplenishmentToPo(req: ReplenishmentRequest) {
    if (submittingReqId) return;
    const supplierId = selectedSupplierId || suppliers[0]?.id;
    if (!supplierId) {
      setError("Select an active supplier before generating a draft purchase order.");
      return;
    }
    setSubmittingReqId(req.id);
    setError(null);
    try {
      const result = await procurementApi.createPoFromReplenishment(req.id, {
        supplierId,
      });
      setSuccessMessage(
        `Draft PO-${result.purchaseOrderId.slice(0, 8)} created from replenishment request (${req.medicineName ?? "Medicine"} × ${req.requestedQuantity}). Review and submit it in Purchase Orders.`
      );
      void queryClient.invalidateQueries({ queryKey: ["purchase-orders"] });
      void loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create draft purchase order from replenishment request.");
    } finally {
      setSubmittingReqId(null);
    }
  }

  const openReplenishments = useMemo(
    () => replenishments.filter((r) => r.status !== "PO_CREATED" && !r.purchaseOrderId),
    [replenishments]
  );

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q)
    );
  }, [medicines, searchQuery]);

  const medicineColumns: ColumnDef<InventoryMedicineItem>[] = [
    {
      key: "name",
      header: "Medicine",
      sortable: true,
      render: (m) => <strong>{m.name}</strong>,
    },
    {
      key: "code",
      header: "Code & Unit",
      sortable: true,
      render: (m) => (
        <span>
          <code>{m.code}</code>
          <span style={{ marginLeft: 8, fontSize: "0.75rem", color: "#64748b", background: "#f1f5f9", padding: "2px 6px", borderRadius: 4 }}>
            {m.unit ?? "units"}
          </span>
        </span>
      ),
    },
    {
      key: "minimumStockLevel",
      header: "Policy Safety Level",
      align: "right",
      isNumeric: true,
      sortable: true,
      render: (m) => (
        <span style={{ fontSize: "0.8125rem", color: "#0f766e", fontWeight: 600 }}>
          Min {m.minimumStockLevel ?? m.minimumStock ?? 100} {m.unit ?? "units"}
        </span>
      ),
    },
    {
      key: "unitPrice",
      header: "Unit Cost",
      align: "right",
      isNumeric: true,
      sortable: true,
      render: (m) => (
        <strong style={{ color: "#0f172a" }}>
          ${(m.unitPrice || 12.5).toFixed(2)}
        </strong>
      ),
    },
    {
      key: "policyCheck",
      header: "Policy Pre-Check",
      render: (m) => {
        const replenishQty = getReplenishmentQuantity(m);
        const unitStr = m.unit ?? "units";
        return (
          <button
            type="button"
            className={styles.actionBtnSecondary}
            disabled={isValidating}
            onClick={() => void handleTestValidation(m)}
            title={`Test policy compliance for ${replenishQty} ${unitStr}`}
          >
            <ShieldCheck size={13} /> Check Policy ({replenishQty})
          </button>
        );
      },
    },
    {
      key: "action",
      header: "Procurement Action",
      render: (m) => {
        const replenishQty = getReplenishmentQuantity(m);
        const unitStr = m.unit ?? "units";
        const isRowSubmitting = submittingMedId === m.id;
        return (
          <button
            type="button"
            className={styles.actionBtnPrimary}
            disabled={Boolean(submittingMedId)}
            onClick={() => void handleFastReplenish(m)}
            title={`Create & submit purchase requisition for ${replenishQty} ${unitStr}`}
          >
            <Plus size={13} /> {isRowSubmitting ? "Submitting…" : `Replenish (${replenishQty} ${unitStr})`}
          </button>
        );
      },
    },
  ];

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Replenishment Governance"
        title="Procurement Priorities"
        subtitle="Review clinical medications that require replenishment based on stock balances, run-rate demand, and institutional policies."
        actions={
          <div style={{ display: "flex", gap: 10 }}>
            <Link to="/procurement/orders" className={styles.secondaryButton}>
              <FileText size={16} /> Purchase Orders Directory
            </Link>
          </div>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <KPICard
          label="Tracked Formulary"
          value={isLoading ? "…" : medicines.length}
          context="Catalog items evaluated"
          icon={<Pill size={20} />}
          accent="#0f766e"
        />
        <KPICard
          label="Accredited Suppliers"
          value={isLoading ? "…" : suppliers.length}
          context="Active approved vendors"
          icon={<Building2 size={20} />}
          accent="#2563eb"
        />
        <KPICard
          label="Clinical Sites"
          value={isLoading ? "…" : facilities.length}
          context="Connected hospital sites"
          icon={<Building2 size={20} />}
          accent="#7c3aed"
        />
        <KPICard
          label="Open Requisitions"
          value={isLoading ? "…" : openReplenishments.length}
          context="Awaiting draft PO conversion"
          icon={<ClipboardList size={20} />}
          accent="#d97706"
          variant={openReplenishments.length > 0 ? "warning" : "default"}
        />
      </div>

      <ProcurementAgentPanel onOrderCreated={() => void loadData()} />

      {error && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}
      {successMessage && (
        <div className={styles.successBanner} role="status">
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {validationResult && (
        <div
          style={{
            background: !validationResult.isValid ? "#fef2f2" : validationResult.requiresApproval ? "#fffbeb" : "#f0fdf4",
            border: `1px solid ${!validationResult.isValid ? "#fecaca" : validationResult.requiresApproval ? "#fde68a" : "#bbf7d0"}`,
            padding: 18,
            borderRadius: 10,
            marginBottom: 24,
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          }}
          role="status"
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {!validationResult.isValid ? (
                <AlertCircle size={20} style={{ color: "#991b1b" }} />
              ) : validationResult.requiresApproval ? (
                <AlertTriangle size={20} style={{ color: "#92400e" }} />
              ) : (
                <CheckCircle2 size={20} style={{ color: "#166534" }} />
              )}
              <strong
                style={{
                  fontSize: "0.95rem",
                  color: !validationResult.isValid
                    ? "#991b1b"
                    : validationResult.requiresApproval
                    ? "#92400e"
                    : "#166534",
                }}
              >
                {!validationResult.isValid
                  ? "Policy Exception Identified"
                  : validationResult.requiresApproval
                  ? "Policy Review Required (High-Value / Bulk Rule)"
                  : "Institutional Policy Passed"}
              </strong>
            </div>
            <button
              type="button"
              style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
              onClick={() => setValidationResult(null)}
              aria-label="Dismiss validation result"
            >
              <X size={16} />
            </button>
          </div>
          <p style={{ margin: "8px 0 0 28px", fontSize: "0.875rem", color: "#1e293b" }}>
            {!validationResult.isValid
              ? validationResult.message
              : validationResult.requiresApproval
              ? "This request exceeds institutional thresholds ($10,000+ or 1,000+ units). Managerial approval sign-off will be triggered automatically upon submission."
              : "No policy blockers found. The requisition complies with hospital formulary and standard authorization limits."}
          </p>
          <p style={{ margin: "4px 0 0 28px", fontSize: "0.8125rem", color: "#64748b" }}>
            Estimated Order Value: <strong>${validationResult.totalEstimatedCost.toFixed(2)}</strong> • Supplier Lead Time: <strong>{validationResult.supplierLeadTimeDays} days</strong>
          </p>
        </div>
      )}

      {/* Target Parameters Toolbar */}
      <div
        style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          marginBottom: 20,
          flexWrap: "wrap",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: "16px 20px",
        }}
      >
        <div style={{ flex: 1, minWidth: 240 }}>
          <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b", display: "block", marginBottom: 6, textTransform: "uppercase" }}>
            Target Clinical Facility {isLoading ? "(Loading...)" : `(${facilities.length} available)`}
          </label>
          {isLoading ? (
            <div style={{ fontSize: "0.875rem", color: "#64748b", padding: "8px 0" }}>Loading authorized facilities…</div>
          ) : facilities.length === 0 ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: "0.8125rem", color: "#b91c1c" }}>No eligible active facilities found.</span>
              <button
                type="button"
                onClick={() => void loadData()}
                style={{ fontSize: "0.75rem", padding: "3px 8px", cursor: "pointer" }}
              >
                Retry
              </button>
            </div>
          ) : (
            <select
              className={styles.filterSelect}
              style={{ width: "100%" }}
              value={selectedFacilityId}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
              aria-label="Target Healthcare Facility"
            >
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name} {fac.code ? `(${fac.code})` : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b", display: "block", marginBottom: 6, textTransform: "uppercase" }}>
            Primary Vendor Partner
          </label>
          {suppliers.length === 0 ? (
            <div style={{ fontSize: "0.8125rem", color: "#64748b" }}>No active suppliers found.</div>
          ) : (
            <select
              className={styles.filterSelect}
              style={{ width: "100%" }}
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              aria-label="Primary Vendor Partner"
            >
              {suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.leadTimeDays ?? 5}d lead time)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Open Replenishment Requests from Facilities / Transfers */}
      {openReplenishments.length > 0 && (
        <section style={{ marginBottom: 24 }} aria-label="Open replenishment requests">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: "#0f172a" }}>
              Open Facility Replenishment Requests ({openReplenishments.length})
            </h2>
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
              Creates a Draft PO for managerial approval — never auto-approved
            </span>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Facility</th>
                  <th className={styles.th}>Medicine</th>
                  <th className={styles.th} style={{ textAlign: "right" }}>Requested Qty</th>
                  <th className={styles.th}>Priority</th>
                  <th className={styles.th}>Reason / Source</th>
                  <th className={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {openReplenishments.map((req) => (
                  <tr key={req.id} className={styles.tr}>
                    <td className={styles.td}>{req.facilityName || req.facilityId.slice(0, 8)}</td>
                    <td className={styles.td}><strong>{req.medicineName || req.medicineId.slice(0, 8)}</strong></td>
                    <td className={styles.td} style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                      <strong>{req.requestedQuantity.toLocaleString()}</strong>
                    </td>
                    <td className={styles.td}>
                      <span className={req.priority === "Critical" || req.priority === "High" ? styles.badgeWarning : styles.badgeNeutral}>
                        {req.priority}
                      </span>
                    </td>
                    <td className={styles.td} style={{ maxWidth: 260, fontSize: "0.8125rem", color: "#475569" }}>
                      {req.reason || "Replenishment demand"}
                      {req.sourceTransferNumber ? ` (${req.sourceTransferNumber})` : ""}
                    </td>
                    <td className={styles.td}>
                      <button
                        type="button"
                        className={styles.actionBtnPrimary}
                        disabled={Boolean(submittingReqId)}
                        onClick={() => void handleConvertReplenishmentToPo(req)}
                      >
                        <Plus size={13} />
                        {submittingReqId === req.id ? "Creating Draft…" : "Create Draft PO"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Formulary Search + Priorities Table */}
      <div className={styles.toolbar}>
        <div className={styles.searchGroup}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} style={{ position: "absolute", left: 12, top: 12, color: "#64748b" }} />
            <input
              type="text"
              className={styles.searchInput}
              style={{ width: "100%", paddingLeft: 36 }}
              placeholder="Search formulary by medicine name or code…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search formulary medicines"
            />
          </div>
        </div>
      </div>

      <DataTablePrimitive
        data={filteredMedicines}
        columns={medicineColumns}
        keyExtractor={(m) => m.id}
        isLoading={isLoading}
        pageSize={10}
        emptyTitle="No formulary items matched"
        emptyDescription="No medicines currently recorded or matching your search filter."
      />
    </div>
  );
}
