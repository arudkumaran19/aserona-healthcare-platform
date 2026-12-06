import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { KPICard, PageHeader } from "../../components/ui";
import { Breadcrumbs } from "../../components/common/Breadcrumbs";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { inventoryApi, medicineApi } from "../../services/inventoryApi";
import {
  coldChainApi,
  getQuarantineBatchId,
  isQuarantineActive,
  QuarantineRecordDto,
} from "../../services/coldChainApi";
import { useAuth } from "../auth/AuthContext";
import type { Batch, Inventory, Medicine, StockTransaction } from "../../types/inventory";
import {
  validateMedicineName,
  validateMinimumStock,
  validateUnit,
} from "../../utils/inventoryValidation";
import {
  ArrowLeft,
  Sliders,
  Archive,
  AlertCircle,
  CheckCircle2,
  Save,
  Activity,
  Lock,
  ShieldAlert,
  Layers,
  PackagePlus,
  Eye,
  Boxes,
  Clock,
} from "lucide-react";

export function InventoryDetailPage() {
  const { id } = useParams();
  const { canManageMedicineAndExpiry } = useAuth();
  const canManage = canManageMedicineAndExpiry();

  const [item, setItem] = useState<Inventory>();
  const [medicine, setMedicine] = useState<Medicine>();
  const [facilityBatches, setFacilityBatches] = useState<Batch[]>([]);
  const [quarantines, setQuarantines] = useState<QuarantineRecordDto[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);

  const [delta, setDelta] = useState("0");
  const [reason, setReason] = useState("");
  const [reserveQty, setReserveQty] = useState("");
  const [reserveReason, setReserveReason] = useState("");
  const [archiveReason, setArchiveReason] = useState("");
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editErrors, setEditErrors] = useState<{
    name?: string;
    unit?: string;
    minimumStockLevel?: string;
  }>({});
  const [now] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    if (!id) return;
    await Promise.resolve();
    setIsLoading(true);
    setError("");
    try {
      const balance = await inventoryApi.get(id);
      const [medicineData, history, allBatches, activeQuarantines] = await Promise.all([
        inventoryApi.medicine(balance.medicineId),
        inventoryApi.transactions(balance.medicineId, balance.facilityId),
        inventoryApi.batches().catch(() => [] as Batch[]),
        coldChainApi.getActiveQuarantines(balance.facilityId).catch(() => [] as QuarantineRecordDto[]),
      ]);
      setItem(balance);
      setMedicine(medicineData);
      setTransactions(history);
      setFacilityBatches(
        allBatches
          .filter((b) => b.medicineId === balance.medicineId && b.facilityId === balance.facilityId)
          .sort((a, b) => new Date(a.expiryDateUtc).getTime() - new Date(b.expiryDateUtc).getTime())
      );
      setQuarantines(activeQuarantines);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const activeQuarantineMap = useMemo(() => {
    const map = new Map<string, QuarantineRecordDto>();
    for (const q of quarantines) {
      if (isQuarantineActive(q)) {
        const bId = getQuarantineBatchId(q);
        if (bId) map.set(bId, q);
      }
    }
    return map;
  }, [quarantines]);

  const quantityBreakdown = useMemo(() => {
    if (!item) {
      return { onHand: 0, reserved: 0, quarantined: 0, expired: 0, available: 0 };
    }
    let quarantined = 0;
    let expired = 0;
    for (const batch of facilityBatches) {
      if (activeQuarantineMap.has(batch.id)) {
        quarantined += batch.quantityOnHand;
      } else if (new Date(batch.expiryDateUtc).getTime() <= now && batch.quantityOnHand > 0) {
        expired += batch.quantityOnHand;
      }
    }
    const allocatable = Math.max(0, item.quantityOnHand - item.quantityReserved - quarantined - expired);
    return {
      onHand: item.quantityOnHand,
      reserved: item.quantityReserved,
      quarantined,
      expired,
      available: allocatable,
    };
  }, [item, facilityBatches, activeQuarantineMap, now]);

  const adjust = async (event: FormEvent) => {
    event.preventDefault();
    if (!item || !canManage || isSubmitting) return;
    const numericDelta = Number(delta);
    if (!Number.isInteger(numericDelta) || numericDelta === 0) {
      setError("Quantity adjustment must be a non-zero whole number.");
      return;
    }
    if (item.quantityOnHand + numericDelta < item.quantityReserved) {
      setError("Adjustment would reduce on-hand stock below reserved allocations.");
      return;
    }
    if (!reason.trim()) {
      setError("An audit reason is required for stock adjustments.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      await inventoryApi.adjust({
        medicineId: item.medicineId,
        facilityId: item.facilityId,
        quantityDelta: numericDelta,
        reason: reason.trim(),
      });
      setMessage("Stock adjustment recorded and audit ledger updated.");
      setDelta("0");
      setReason("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const reserve = async (event: FormEvent) => {
    event.preventDefault();
    if (!item || !canManage || isSubmitting) return;
    const qty = Number(reserveQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      setError("Reservation quantity must be a positive whole number.");
      return;
    }
    if (qty > quantityBreakdown.available) {
      setError(
        `Reservation (${qty}) cannot exceed allocatable available stock (${quantityBreakdown.available}). Quarantined and expired stock cannot be reserved.`
      );
      return;
    }
    if (!reserveReason.trim()) {
      setError("A clinical or order reason is required for stock reservations.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      await inventoryApi.reserve({
        medicineId: item.medicineId,
        facilityId: item.facilityId,
        quantity: qty,
        reason: reserveReason.trim(),
      });
      setMessage(`Reserved ${qty} ${medicine?.unit ?? "units"} for allocation.`);
      setReserveQty("");
      setReserveReason("");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const edit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!medicine || !canManage || isSubmitting) return;
    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get("name")),
      unit: String(form.get("unit")),
      minimumStockLevel: String(form.get("minimumStockLevel")),
    };
    const validation = {
      name: validateMedicineName(values.name),
      unit: validateUnit(values.unit),
      minimumStockLevel: validateMinimumStock(values.minimumStockLevel),
    };
    setEditErrors(validation);
    if (Object.values(validation).some(Boolean)) return;
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const updated = await medicineApi.update(medicine.id, {
        name: values.name.trim(),
        unit: values.unit.trim(),
        minimumStockLevel: Number(values.minimumStockLevel),
      });
      setMedicine(updated);
      setMessage("Medicine parameters updated.");
      setEditErrors({});
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const performArchive = async () => {
    if (!item || !medicine || !archiveReason.trim() || !canManage || isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const archived = await inventoryApi.archiveMedicine(item.medicineId, archiveReason.trim());
      setMedicine(archived);
      setConfirmArchiveOpen(false);
      setArchiveReason("");
      setMessage("Medicine archived. Historical stock and transaction records remain preserved.");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      setConfirmArchiveOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    height: 38,
    padding: "0 10px",
    border: "1px solid var(--border-base, #e2e8f0)",
    borderRadius: "var(--radius-md, 8px)",
    fontSize: 13,
    background: "#fff",
    boxSizing: "border-box",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 12,
    fontWeight: 600,
    color: "var(--text-secondary, #475569)",
    marginBottom: 5,
  };

  return (
    <div className="page-container">
      <Breadcrumbs
        items={[
          { label: "Inventory", to: "/inventory" },
          {
            label: item ? `${item.medicineName} (${item.facilityName})` : "Stock Balance",
            isCurrent: true,
          },
        ]}
      />

      <div style={{ marginBottom: 8 }}>
        <Link
          to="/inventory"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: "var(--text-sm, 13px)",
            color: "var(--color-primary-700, #0f766e)",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to inventory
        </Link>
      </div>

      {isLoading && (
        <div style={{ padding: 64, textAlign: "center", color: "var(--text-secondary)" }}>
          <div className="spinner mb-3" style={{ margin: "0 auto" }} />
          <p role="status">Loading balance, batch breakdown, and transaction history…</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 18px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#b91c1c",
            marginBottom: 24,
            fontSize: "var(--text-sm, 13px)",
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refresh()}
            style={{
              marginLeft: "auto",
              padding: "4px 12px",
              background: "#fff",
              border: "1px solid #fca5a5",
              borderRadius: "6px",
              color: "#b91c1c",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Retry
          </button>
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#15803d",
            marginBottom: 24,
            fontSize: "var(--text-sm, 13px)",
          }}
        >
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      {item && medicine && (
        <>
          <PageHeader
            eyebrow={`Facility Stock Record · ${item.facilityName}`}
            title={item.medicineName}
            subtitle={
              <>
                <code
                  style={{
                    background: "var(--surface-subtle, #f1f5f9)",
                    padding: "2px 7px",
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  {medicine.code}
                </code>{" "}
                · Unit: <strong>{medicine.unit}</strong>{" "}
                {item.packBreakdown ? `· Pack: ${item.packBreakdown} ` : ""}· Status:{" "}
                <span
                  style={{
                    display: "inline-block",
                    padding: "2px 9px",
                    borderRadius: 9999,
                    fontSize: 11,
                    fontWeight: 600,
                    background: medicine.isActive ? "#dcfce7" : "#f1f5f9",
                    color: medicine.isActive ? "#15803d" : "#64748b",
                  }}
                >
                  {medicine.isActive ? "Active Formulary" : "Archived"}
                </span>
              </>
            }
            actions={
              canManage && medicine.isActive ? (
                <Link
                  to="/inventory/receive"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 14px",
                    background: "var(--color-primary-700, #0f766e)",
                    color: "#fff",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  <PackagePlus size={15} /> Receive batch
                </Link>
              ) : undefined
            }
          />

          {/* Authoritative Quantity Breakdown KPI Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
              gap: 14,
              marginBottom: 28,
            }}
          >
            <KPICard
              label="On Hand"
              value={quantityBreakdown.onHand.toLocaleString()}
              context={`Physical ${medicine.unit}s in store`}
              icon={<Layers size={18} />}
              accent="#0f766e"
              compact
            />
            <KPICard
              label="Reserved / Allocated"
              value={quantityBreakdown.reserved.toLocaleString()}
              context="Held for active orders & transfers"
              icon={<Lock size={18} />}
              accent="#475569"
              compact
            />
            <KPICard
              label="Quarantined"
              value={quantityBreakdown.quarantined.toLocaleString()}
              context="Excluded from clinical allocation"
              icon={<ShieldAlert size={18} />}
              accent={quantityBreakdown.quarantined > 0 ? "#dc2626" : "#64748b"}
              variant={quantityBreakdown.quarantined > 0 ? "danger" : "default"}
              compact
            />
            <KPICard
              label="Expired Stock"
              value={quantityBreakdown.expired.toLocaleString()}
              context="Requires retirement or disposal"
              icon={<Clock size={18} />}
              accent={quantityBreakdown.expired > 0 ? "#d97706" : "#64748b"}
              variant={quantityBreakdown.expired > 0 ? "warning" : "default"}
              compact
            />
            <KPICard
              label="Available (Allocatable)"
              value={quantityBreakdown.available.toLocaleString()}
              context={`Min Buffer: ${item.minimumStockLevel.toLocaleString()}`}
              icon={<Boxes size={18} />}
              accent={item.isBelowMinimum ? "#dc2626" : "#059669"}
              variant={item.isBelowMinimum ? "danger" : "success"}
              compact
            />
          </div>

          {/* FEFO Batch & Lot Breakdown Section */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--border-base, #e2e8f0)",
              borderRadius: "var(--radius-xl, 12px)",
              padding: "24px",
              marginBottom: 28,
              boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 16,
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <div>
                <p
                  style={{
                    margin: "0 0 4px",
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "var(--color-primary-700, #0f766e)",
                  }}
                >
                  FEFO Allocation Order
                </p>
                <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0, color: "var(--text-primary, #0f172a)" }}>
                  Tracked Facility Batches
                </h2>
              </div>
              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                {facilityBatches.length} active batch{facilityBatches.length === 1 ? "" : "es"}
              </span>
            </div>

            {facilityBatches.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>
                No active batches currently hold stock for this medicine at {item.facilityName}.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>FEFO Rank</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Batch Number</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Quantity</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Manufactured</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Expiry Date</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Allocation Eligibility</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {facilityBatches.map((batch, idx) => {
                      const qRec = activeQuarantineMap.get(batch.id);
                      const isExpired = new Date(batch.expiryDateUtc).getTime() <= now;
                      const isBlocked = Boolean(qRec) || isExpired;
                      return (
                        <tr key={batch.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td className="tabular-nums" style={{ padding: "10px 12px", fontWeight: 700, color: isBlocked ? "#94a3b8" : "#0f766e" }}>
                            {isBlocked ? "Blocked" : `#${idx + 1}`}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            <code style={{ background: "#f1f5f9", padding: "2px 7px", borderRadius: 4, fontSize: 12 }}>
                              {batch.batchNumber}
                            </code>
                          </td>
                          <td className="tabular-nums" style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600 }}>
                            {batch.quantityOnHand.toLocaleString()}
                          </td>
                          <td className="tabular-nums" style={{ padding: "10px 12px", color: "#64748b" }}>
                            {new Date(batch.manufacturingDateUtc).toLocaleDateString()}
                          </td>
                          <td className="tabular-nums" style={{ padding: "10px 12px", color: isExpired ? "#b91c1c" : "#334155", fontWeight: isExpired ? 700 : 400 }}>
                            {new Date(batch.expiryDateUtc).toLocaleDateString()}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            {qRec ? (
                              <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 9999, fontSize: 11, fontWeight: 600, background: "#fee2e2", color: "#991b1b" }}>
                                Quarantined
                              </span>
                            ) : isExpired ? (
                              <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 9999, fontSize: 11, fontWeight: 600, background: "#fef3c7", color: "#92400e" }}>
                                Expired · Excluded
                              </span>
                            ) : (
                              <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 9999, fontSize: 11, fontWeight: 600, background: "#dcfce7", color: "#166534" }}>
                                Eligible (FEFO)
                              </span>
                            )}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            <Link
                              to={`/batches/${batch.id}`}
                              style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: "#0f766e", textDecoration: "none" }}
                            >
                              <Eye size={14} /> Inspect batch
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Authorized Stock Operations & Catalog Controls */}
          {medicine.isActive && !canManage && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "14px 18px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                color: "#475569",
                fontSize: 13,
                marginBottom: 28,
              }}
            >
              <Lock size={16} />
              <span>
                Read-only view: Stock adjustments, reservations, and formulary parameter updates require Store Officer or Administrator privileges.
              </span>
            </div>
          )}

          {medicine.isActive && canManage && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                gap: 24,
                marginBottom: 32,
              }}
            >
              {/* Adjust Stock & Reserve Stock */}
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--border-base, #e2e8f0)",
                    borderRadius: "var(--radius-xl, 12px)",
                    padding: "20px 24px",
                    boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <Sliders size={15} color="var(--color-primary-700, #0f766e)" />
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-primary-700, #0f766e)" }}>
                      Audited Stock Adjustment
                    </p>
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: "4px 0 16px", color: "var(--text-primary, #0f172a)" }}>
                    Record inventory adjustment
                  </h3>
                  <form onSubmit={adjust} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
                      <div>
                        <label htmlFor="adjust-delta" style={labelStyle}>Quantity delta (+/-)</label>
                        <input
                          id="adjust-delta"
                          required
                          type="number"
                          step="1"
                          value={delta}
                          onChange={(e) => setDelta(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="adjust-reason" style={labelStyle}>Audit Reason</label>
                        <input
                          id="adjust-reason"
                          required
                          placeholder="e.g. Cycle count reconciliation, breakage..."
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <button
                      disabled={isSubmitting}
                      type="submit"
                      style={{
                        height: 36,
                        background: "var(--surface-subtle, #f8fafc)",
                        border: "1px solid var(--border-base, #e2e8f0)",
                        borderRadius: "var(--radius-md, 8px)",
                        color: "var(--text-primary, #0f172a)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting ? "not-allowed" : "pointer",
                      }}
                    >
                      {isSubmitting ? "Saving…" : "Record adjustment"}
                    </button>
                  </form>
                </div>

                {/* Reserve Stock */}
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--border-base, #e2e8f0)",
                    borderRadius: "var(--radius-xl, 12px)",
                    padding: "20px 24px",
                    boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <Lock size={15} color="var(--color-primary-700, #0f766e)" />
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-primary-700, #0f766e)" }}>
                      Allocation Hold
                    </p>
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: "4px 0 6px", color: "var(--text-primary, #0f172a)" }}>
                    Reserve stock units
                  </h3>
                  <p style={{ fontSize: 12, color: "var(--text-secondary)", margin: "0 0 12px" }}>
                    Max allocatable reserve right now: <strong className="tabular-nums">{quantityBreakdown.available}</strong> {medicine.unit}s.
                  </p>
                  <form onSubmit={reserve} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
                      <div>
                        <label htmlFor="reserve-qty" style={labelStyle}>Quantity</label>
                        <input
                          id="reserve-qty"
                          required
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 25"
                          value={reserveQty}
                          onChange={(e) => setReserveQty(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label htmlFor="reserve-reason" style={labelStyle}>Reservation Reason</label>
                        <input
                          id="reserve-reason"
                          required
                          placeholder="e.g. Scheduled ICU allocation or transfer hold"
                          value={reserveReason}
                          onChange={(e) => setReserveReason(e.target.value)}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                    <button
                      disabled={isSubmitting || quantityBreakdown.available <= 0}
                      type="submit"
                      style={{
                        height: 36,
                        background: "var(--color-primary-700, #0f766e)",
                        border: "none",
                        borderRadius: "var(--radius-md, 8px)",
                        color: "#ffffff",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting || quantityBreakdown.available <= 0 ? "not-allowed" : "pointer",
                        opacity: isSubmitting || quantityBreakdown.available <= 0 ? 0.6 : 1,
                      }}
                    >
                      {isSubmitting ? "Reserving…" : "Reserve stock"}
                    </button>
                  </form>
                </div>
              </div>

              {/* Edit Medicine & Archive Medicine */}
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid var(--border-base, #e2e8f0)",
                    borderRadius: "var(--radius-xl, 12px)",
                    padding: "24px",
                    boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <Save size={15} color="var(--color-primary-700, #0f766e)" />
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-primary-700, #0f766e)" }}>
                      Catalog Details
                    </p>
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, margin: "4px 0 20px", color: "var(--text-primary, #0f172a)" }}>
                    Edit medicine parameters
                  </h3>
                  <form noValidate onSubmit={edit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div>
                      <label htmlFor="edit-med-name" style={labelStyle}>Medicine name</label>
                      <input
                        id="edit-med-name"
                        name="name"
                        required
                        aria-invalid={Boolean(editErrors.name)}
                        aria-describedby="edit-medicine-name-error"
                        defaultValue={medicine.name}
                        onChange={(e) =>
                          setEditErrors((errors) => ({ ...errors, name: validateMedicineName(e.target.value) }))
                        }
                        style={{
                          ...inputStyle,
                          borderColor: editErrors.name ? "#fca5a5" : undefined,
                        }}
                      />
                      {editErrors.name && (
                        <small id="edit-medicine-name-error" role="alert" style={{ color: "#dc2626", fontSize: 11, marginTop: 4 }}>
                          {editErrors.name}
                        </small>
                      )}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      <div>
                        <label htmlFor="edit-med-unit" style={labelStyle}>Unit</label>
                        <input
                          id="edit-med-unit"
                          name="unit"
                          required
                          aria-invalid={Boolean(editErrors.unit)}
                          aria-describedby="edit-medicine-unit-error"
                          defaultValue={medicine.unit}
                          onChange={(e) =>
                            setEditErrors((errors) => ({ ...errors, unit: validateUnit(e.target.value) }))
                          }
                          style={{
                            ...inputStyle,
                            borderColor: editErrors.unit ? "#fca5a5" : undefined,
                          }}
                        />
                        {editErrors.unit && (
                          <small id="edit-medicine-unit-error" role="alert" style={{ color: "#dc2626", fontSize: 11, marginTop: 4 }}>
                            {editErrors.unit}
                          </small>
                        )}
                      </div>
                      <div>
                        <label htmlFor="edit-med-min" style={labelStyle}>Minimum stock</label>
                        <input
                          id="edit-med-min"
                          name="minimumStockLevel"
                          required
                          type="text"
                          inputMode="numeric"
                          aria-invalid={Boolean(editErrors.minimumStockLevel)}
                          aria-describedby="edit-minimum-stock-error"
                          defaultValue={medicine.minimumStockLevel}
                          onChange={(e) =>
                            setEditErrors((errors) => ({
                              ...errors,
                              minimumStockLevel: validateMinimumStock(e.target.value),
                            }))
                          }
                          style={{
                            ...inputStyle,
                            borderColor: editErrors.minimumStockLevel ? "#fca5a5" : undefined,
                          }}
                        />
                        {editErrors.minimumStockLevel && (
                          <small id="edit-minimum-stock-error" role="alert" style={{ color: "#dc2626", fontSize: 11, marginTop: 4 }}>
                            {editErrors.minimumStockLevel}
                          </small>
                        )}
                      </div>
                    </div>
                    <button
                      disabled={isSubmitting}
                      type="submit"
                      style={{
                        height: 38,
                        background: "var(--color-primary-700, #0f766e)",
                        color: "#fff",
                        border: "none",
                        borderRadius: "var(--radius-md, 8px)",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting ? "not-allowed" : "pointer",
                        opacity: isSubmitting ? 0.7 : 1,
                        transition: "opacity 0.15s",
                      }}
                    >
                      {isSubmitting ? "Saving…" : "Save medicine details"}
                    </button>
                  </form>
                </div>

                <div
                  style={{
                    background: "#fffafb",
                    border: "1px solid #fee2e2",
                    borderRadius: "var(--radius-xl, 12px)",
                    padding: "20px 24px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                    <Archive size={15} color="#b91c1c" />
                    <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#b91c1c" }}>
                      Lifecycle Management
                    </p>
                  </div>
                  <h3 style={{ fontSize: 15, fontWeight: 700, margin: "4px 0 6px", color: "#991b1b" }}>
                    Archive medicine
                  </h3>
                  <p style={{ fontSize: 12, color: "var(--text-secondary, #64748b)", margin: "0 0 12px" }}>
                    Archiving is permitted only once all on-hand and reserved balances are cleared.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (archiveReason.trim()) setConfirmArchiveOpen(true);
                    }}
                    style={{ display: "flex", gap: 10 }}
                  >
                    <input
                      required
                      placeholder="Reason for archiving..."
                      value={archiveReason}
                      onChange={(e) => setArchiveReason(e.target.value)}
                      style={{
                        flex: 1,
                        height: 36,
                        padding: "0 10px",
                        border: "1px solid #fca5a5",
                        borderRadius: "var(--radius-md, 8px)",
                        fontSize: 13,
                        background: "#fff",
                      }}
                    />
                    <button
                      disabled={isSubmitting || !archiveReason.trim()}
                      type="submit"
                      style={{
                        height: 36,
                        padding: "0 16px",
                        background: "#dc2626",
                        border: "none",
                        borderRadius: "var(--radius-md, 8px)",
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting || !archiveReason.trim() ? "not-allowed" : "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Archive
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Transaction History */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--border-base, #e2e8f0)",
              borderRadius: "var(--radius-xl, 12px)",
              padding: "24px",
              boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
              }}
            >
              <div>
                <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-primary-700, #0f766e)" }}>
                  Audit Trail
                </p>
                <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: "var(--text-primary, #0f172a)" }}>
                  Stock transaction history
                </h2>
              </div>
              <span
                className="tabular-nums"
                style={{
                  fontSize: 12,
                  color: "var(--text-secondary, #64748b)",
                  background: "var(--surface-subtle, #f1f5f9)",
                  padding: "4px 10px",
                  borderRadius: 9999,
                  fontWeight: 600,
                }}
              >
                {transactions.length} records
              </span>
            </div>

            {transactions.length === 0 ? (
              <div
                style={{
                  padding: "32px 24px",
                  textAlign: "center",
                  color: "var(--text-secondary, #64748b)",
                  background: "var(--surface-subtle, #f8fafc)",
                  borderRadius: "var(--radius-lg, 10px)",
                }}
              >
                <Activity size={28} style={{ margin: "0 auto 10px", color: "#cbd5e1" }} />
                <p style={{ margin: 0 }}>No transactions recorded for this balance.</p>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm, 13px)" }}>
                  <thead>
                    <tr style={{ background: "var(--surface-subtle, #f8fafc)", borderBottom: "1px solid var(--border-base, #e2e8f0)" }}>
                      {["Date", "Type", "Quantity", "Reason", "Batch", "Balance After"].map((h, i) => (
                        <th
                          key={h}
                          style={{
                            padding: "10px 14px",
                            textAlign: i === 2 || i === 5 ? "right" : "left",
                            fontSize: 11,
                            color: "var(--text-muted, #94a3b8)",
                            fontWeight: 600,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx, idx) => (
                      <tr
                        key={tx.id}
                        style={{
                          borderBottom:
                            idx < transactions.length - 1
                              ? "1px solid var(--border-subtle, #f1f5f9)"
                              : "none",
                        }}
                      >
                        <td className="tabular-nums" style={{ padding: "12px 14px", color: "var(--text-secondary, #64748b)" }}>
                          {new Date(tx.createdAtUtc).toLocaleString()}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "2px 8px",
                              borderRadius: 4,
                              fontSize: 11,
                              fontWeight: 600,
                              background: "var(--surface-subtle, #f1f5f9)",
                              color: "var(--text-secondary, #475569)",
                            }}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td
                          className="tabular-nums"
                          style={{
                            padding: "12px 14px",
                            textAlign: "right",
                            fontWeight: 700,
                            color: tx.quantity > 0 ? "#15803d" : "#b91c1c",
                          }}
                        >
                          {tx.quantity > 0 ? `+${tx.quantity.toLocaleString()}` : tx.quantity.toLocaleString()}
                        </td>
                        <td style={{ padding: "12px 14px", color: "var(--text-primary, #334155)" }}>
                          {tx.reason}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          {tx.batchNumber ? (
                            <code style={{ background: "var(--surface-subtle, #f1f5f9)", padding: "2px 6px", borderRadius: 4, fontSize: 12 }}>
                              {tx.batchNumber}
                            </code>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="tabular-nums" style={{ padding: "12px 14px", textAlign: "right", fontWeight: 700, color: "var(--text-primary, #0f172a)" }}>
                          {tx.balanceAfter.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmArchiveOpen}
        title="Archive medicine from active formulary?"
        message={`Archive "${medicine?.name ?? ""}"? Historical stock balances and audit transactions will remain preserved.`}
        confirmLabel="Confirm archive"
        destructive
        busy={isSubmitting}
        onConfirm={() => void performArchive()}
        onCancel={() => setConfirmArchiveOpen(false)}
      />
    </div>
  );
}
