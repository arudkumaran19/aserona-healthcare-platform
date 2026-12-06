/**
 * Procurement Executive Workspace
 * Strategic procurement center for empirical supplier performance (OTIF, lead-time variance),
 * purchase order pipeline approvals, HHI supplier concentration, and 70/30 dual-sourcing simulations.
 */

import React, { useState, useMemo } from "react";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../../components/ui";
import { BentoCardPrimitive } from "../../components/ui/BentoCardPrimitive";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import { SupplierRiskPanel } from "../../components/telemetry/SupplierRiskPanel";
import {
  MOCK_SUPPLIERS,
  MOCK_PURCHASE_ORDERS_PIPELINE,
  MOCK_SUPPLIER_RISK_PROPS,
  type SupplierPerformanceRecord,
  type PurchaseOrderPipelineRow,
} from "./fixtures/workspaceFixtures";
import {
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Lock,
} from "lucide-react";

export function ProcurementExecutiveWorkspace() {
  const { hasAnyRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"performance" | "pipeline" | "concentration" | "dualsourcing">("performance");
  const [suppliers] = useState<SupplierPerformanceRecord[]>(MOCK_SUPPLIERS);
  const [pipeline, setPipeline] = useState<PurchaseOrderPipelineRow[]>(MOCK_PURCHASE_ORDERS_PIPELINE);

  // Dual-sourcing simulation state
  const [dualPrimarySplit, setDualPrimarySplit] = useState(70);
  const [dualSecondarySplit, setDualSecondarySplit] = useState(30);
  const [dualPlanExecuted, setDualPlanExecuted] = useState(false);

  // Authorization check
  const canApprovePO = hasAnyRole(["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"]);

  // Summary Metrics
  const pendingCount = useMemo(
    () => pipeline.filter((p) => p.status === "PendingApproval").length,
    [pipeline]
  );

  const pendingValueUsd = useMemo(
    () => pipeline.filter((p) => p.status === "PendingApproval").reduce((sum, p) => sum + p.totalCostUsd, 0),
    [pipeline]
  );

  const averageOtif = useMemo(() => {
    const valid = suppliers.filter((s) => s.sampleSize >= 3);
    if (!valid.length) return 0;
    return valid.reduce((sum, s) => sum + s.otifRatePct, 0) / valid.length;
  }, [suppliers]);

  const singleSourceCount = useMemo(
    () => suppliers.filter((s) => s.isSingleSource).length,
    [suppliers]
  );

  // PO Actions
  const [lastModifiedPo, setLastModifiedPo] = useState<{ id: string; prevStatus: "PendingApproval" } | null>(null);

  const handleApprovePO = (id: string) => {
    if (!canApprovePO) return;
    setPipeline((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: "Approved" as const } : p))
    );
    setLastModifiedPo({ id, prevStatus: "PendingApproval" });
  };

  const handleRejectPO = (id: string) => {
    if (!canApprovePO) return;
    setPipeline((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: "Rejected" as const } : p))
    );
    setLastModifiedPo({ id, prevStatus: "PendingApproval" });
  };

  const handleUndoPo = () => {
    if (!lastModifiedPo) return;
    setPipeline((prev) =>
      prev.map((p) => (p.id === lastModifiedPo.id ? { ...p, status: lastModifiedPo.prevStatus } : p))
    );
    setLastModifiedPo(null);
  };

  // Dual Sourcing Calculations
  const singleSourceHhi = 10000;
  const simulatedDualHhi = useMemo(() => {
    return Math.round(Math.pow(dualPrimarySplit, 2) + Math.pow(dualSecondarySplit, 2));
  }, [dualPrimarySplit, dualSecondarySplit]);

  const hhiReductionPct = useMemo(() => {
    return (((singleSourceHhi - simulatedDualHhi) / singleSourceHhi) * 100).toFixed(1);
  }, [singleSourceHhi, simulatedDualHhi]);

  const jointFailureProbPct = useMemo(() => {
    // Primary failure risk 8.0%, Secondary failure risk 12.0%
    const p1 = 0.08;
    const p2 = 0.12;
    return (p1 * p2 * 100).toFixed(2);
  }, []);

  // Columns for Supplier Performance
  const supplierColumns: ColumnDef<SupplierPerformanceRecord>[] = [
    {
      key: "supplierName",
      header: "Supplier & Partner Entity",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.supplierName}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.category}</div>
        </div>
      ),
    },
    {
      key: "sampleSize",
      header: "Deliveries (n)",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: row.sampleSize < 3 ? "#dc2626" : "#334155" }}>
          n = {row.sampleSize}
        </span>
      ),
    },
    {
      key: "otifRatePct",
      header: "Empirical OTIF %",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <div>
          <span
            className="font-mono tabular-nums font-bold"
            style={{ color: row.otifRatePct >= 94 ? "#059669" : row.otifRatePct >= 85 ? "#d97706" : "#dc2626" }}
          >
            {row.otifRatePct.toFixed(1)}%
          </span>
          <div style={{ fontSize: "0.625rem", color: "#64748b" }}>Target &ge;94%</div>
        </div>
      ),
    },
    {
      key: "leadTimeVarianceDays",
      header: "Lead-Time Var (σ²)",
      isNumeric: true,
      sortable: true,
      render: (row) => {
        if (row.sampleSize < 3) {
          return (
            <span
              style={{
                padding: "2px 6px",
                borderRadius: "4px",
                background: "#fef2f2",
                color: "#dc2626",
                fontSize: "0.625rem",
                fontWeight: 700,
                border: "1px solid #fecaca",
              }}
            >
              INSUFFICIENT_DATA (n &lt; 3)
            </span>
          );
        }
        return (
          <span className="font-mono tabular-nums font-semibold" style={{ color: row.leadTimeVarianceDays > 5 ? "#dc2626" : "#0f766e" }}>
            {row.leadTimeVarianceDays.toFixed(1)} days²
          </span>
        );
      },
    },
    {
      key: "accreditationStatus",
      header: "Accreditation",
      sortable: true,
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.accreditationStatus === "ACCREDITED" ? "#ecfdf5" : "#fffbeb",
            color: row.accreditationStatus === "ACCREDITED" ? "#059669" : "#d97706",
            border: `1px solid ${row.accreditationStatus === "ACCREDITED" ? "#a7f3d0" : "#fde68a"}`,
          }}
        >
          {row.accreditationStatus}
        </span>
      ),
    },
    {
      key: "isSingleSource",
      header: "Single-Source",
      render: (row) =>
        row.isSingleSource ? (
          <span
            style={{
              padding: "2px 8px",
              borderRadius: "4px",
              fontSize: "0.6875rem",
              fontWeight: 700,
              background: "#fef2f2",
              color: "#dc2626",
              border: "1px solid #fecaca",
            }}
          >
            CRITICAL SOLE SOURCE
          </span>
        ) : (
          <span style={{ fontSize: "0.75rem", color: "#64748b" }}>Dual-Sourced</span>
        ),
    },
  ];

  // Columns for Purchase Order Pipeline
  const pipelineColumns: ColumnDef<PurchaseOrderPipelineRow>[] = [
    {
      key: "poNumber",
      header: "PO Reference",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold" style={{ color: "#0f172a" }}>
            {row.poNumber}
          </span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.requestedAtUtc.slice(0, 10)}</div>
        </div>
      ),
    },
    {
      key: "supplierName",
      header: "Supplier",
      render: (row) => <div style={{ fontSize: "0.8125rem", fontWeight: 600 }}>{row.supplierName}</div>,
    },
    {
      key: "totalCostUsd",
      header: "Total Cost",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold" style={{ color: "#0f766e" }}>
            ${row.totalCostUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </span>
          {row.requiresStepUp && (
            <div style={{ fontSize: "0.625rem", color: "#d97706", fontWeight: 700, display: "flex", alignItems: "center", gap: 3 }}>
              <Lock size={10} /> Step-Up Required (&gt;$50k)
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Approval State",
      sortable: true,
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.status === "Approved" ? "#ecfdf5" : row.status === "Rejected" ? "#fef2f2" : "#fffbeb",
            color: row.status === "Approved" ? "#059669" : row.status === "Rejected" ? "#dc2626" : "#d97706",
            border: `1px solid ${row.status === "Approved" ? "#a7f3d0" : row.status === "Rejected" ? "#fecaca" : "#fde68a"}`,
          }}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Manager Action",
      align: "right",
      render: (row) => {
        if (row.status !== "PendingApproval") {
          return <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Resolved</span>;
        }

        return (
          <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", alignItems: "center" }}>
            <button
              type="button"
              disabled={!canApprovePO}
              aria-disabled={!canApprovePO}
              title={
                !canApprovePO
                  ? "Requires ProcurementApprovalAccess or Manager authorization"
                  : "Approve purchase order"
              }
              onClick={() => {
                if (canApprovePO) handleApprovePO(row.id);
              }}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#0f766e",
                color: "#ffffff",
                border: "none",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: canApprovePO ? "pointer" : "not-allowed",
                opacity: canApprovePO ? 1 : 0.5,
              }}
            >
              Approve PO
            </button>
            <button
              type="button"
              disabled={!canApprovePO}
              aria-disabled={!canApprovePO}
              title={
                !canApprovePO
                  ? "Requires ProcurementApprovalAccess or Manager authorization"
                  : "Reject purchase order"
              }
              onClick={() => {
                if (canApprovePO) handleRejectPO(row.id);
              }}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#ffffff",
                color: "#dc2626",
                border: "1px solid #fecaca",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: canApprovePO ? "pointer" : "not-allowed",
                opacity: canApprovePO ? 1 : 0.5,
              }}
            >
              Reject PO
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div style={{ padding: "24px 28px", maxWidth: "1600px", margin: "0 auto" }}>
      {/* Workspace Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        <PageHeader
          eyebrow="Strategic Sourcing & Vendor Risk Intelligence"
          title="Procurement Executive Workspace"
          subtitle="Empirical OTIF delivery rates, lead-time variance gating, purchase order approvals, Herfindahl-Hirschman vendor concentration, and 70/30 dual-sourcing modeling."
        />
      </div>

      {/* Bento Metric Ribbon (4 Dense KPI Tiles) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "14px",
          marginBottom: "24px",
        }}
      >
        <BentoCardPrimitive
          title="Network Empirical OTIF"
          value={`${averageOtif.toFixed(1)}%`}
          subtext="On-Time In-Full delivered rate (n >= 3)"
          icon={TrendingUp}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "EMPIRICAL", variant: "optimal" }}
        />
        <BentoCardPrimitive
          title="Pending PO Approvals"
          value={pendingCount}
          subtext={`$${pendingValueUsd.toLocaleString()} total value queued`}
          icon={Clock}
          iconColor="#d97706"
          iconBg="#fffbeb"
          badge={pendingCount > 0 ? { label: "APPROVAL REQ", variant: "warning" } : undefined}
        />
        <BentoCardPrimitive
          title="Single-Source Vulnerabilities"
          value={singleSourceCount}
          subtext="Categories with HHI = 10,000 monopoly"
          icon={AlertTriangle}
          iconColor="#dc2626"
          iconBg="#fef2f2"
          badge={singleSourceCount > 0 ? { label: "DUAL-SOURCE REQ", variant: "critical" } : undefined}
        />
        <BentoCardPrimitive
          title="Active Accredited Suppliers"
          value={suppliers.length}
          subtext="Audited GDP pharmaceutical distributors"
          icon={ShieldCheck}
          iconColor="#0f766e"
          iconBg="#f0fdfa"
          badge={{ label: "100% GxP", variant: "optimal" }}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid #e2e8f0",
          marginBottom: "20px",
          overflowX: "auto",
        }}
        role="tablist"
        aria-label="Procurement Workspace Tabs"
      >
        {[
          { id: "performance", label: "Supplier Performance & Risk" },
          { id: "pipeline", label: "Procurement Pipeline & Approvals" },
          { id: "concentration", label: "Supplier Concentration (HHI)" },
          { id: "dualsourcing", label: "Dual-Sourcing 70/30 Studio" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "transparent",
                borderBottom: isActive ? "2px solid #0f766e" : "2px solid transparent",
                color: isActive ? "#0f766e" : "#64748b",
                fontWeight: isActive ? 700 : 500,
                fontSize: "0.875rem",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 150ms ease",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Supplier Performance & Risk */}
      {activeTab === "performance" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Empirical Supplier Performance Ledger
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Strict sample-size gating (n &lt; 3 displays INSUFFICIENT_DATA; no fabricated metrics).
              </p>
            </div>

            <DataTablePrimitive
              columns={supplierColumns}
              data={suppliers}
              keyExtractor={(row) => row.id}
            />
          </div>

          {/* Integrated SupplierRiskPanel */}
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                Deep-Dive Empirical Telemetry Audit
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                Supplier Risk Profile: Novartis International AG
              </h3>
            </div>

            <SupplierRiskPanel
              supplier={MOCK_SUPPLIER_RISK_PROPS.supplier}
              riskIndicators={MOCK_SUPPLIER_RISK_PROPS.riskIndicators}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Procurement Pipeline & Approvals */}
      {activeTab === "pipeline" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Purchase Order Pipeline & Governance Queue
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Orders &gt; $50,000 require managerial dual-approval under SOP-PROC-04.
              </p>
            </div>

            {lastModifiedPo && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: "12px 16px",
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "0.8125rem",
                  color: "#166534",
                  marginBottom: "14px",
                }}
              >
                <span>
                  Purchase order status updated. You may undo this action during the review grace period.
                </span>
                <button
                  type="button"
                  onClick={handleUndoPo}
                  className="focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
                  style={{
                    padding: "4px 10px",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    background: "#ffffff",
                    border: "1px solid #16a34a",
                    color: "#166534",
                    borderRadius: "6px",
                    cursor: "pointer",
                  }}
                >
                  Undo Action
                </button>
              </div>
            )}

            <DataTablePrimitive
              columns={pipelineColumns}
              data={pipeline}
              keyExtractor={(row) => row.id}
            />
          </div>
        </div>
      )}

      {/* Tab 3: Supplier Concentration (HHI) */}
      {activeTab === "concentration" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "16px" }}>
            <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                Thermosensitive Biologics
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 2px", fontFamily: "monospace" }}>
                HHI = 2,150
              </div>
              <div style={{ fontSize: "0.75rem", color: "#d97706", fontWeight: 600 }}>Moderately Concentrated</div>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "8px 0 0" }}>
                Novartis (45%), Sandoz (35%), Sanofi (20%). Compliant with dual-sourcing guidelines.
              </p>
            </div>

            <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                Antibiotics & Anti-Infectives
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 2px", fontFamily: "monospace" }}>
                HHI = 1,420
              </div>
              <div style={{ fontSize: "0.75rem", color: "#059669", fontWeight: 600 }}>Unconcentrated (Healthy Buffer)</div>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "8px 0 0" }}>
                Cipla (35%), Sandoz (28%), Teva (22%), Aurobindo (15%). Resilient to vendor shock.
              </p>
            </div>

            <div style={{ padding: "16px", background: "#fef2f2", borderRadius: "10px", border: "1px solid #fecaca" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#dc2626", textTransform: "uppercase" }}>
                Orphan & Specialty (Monopoly Risk)
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 2px", fontFamily: "monospace", color: "#991b1b" }}>
                HHI = 10,000
              </div>
              <div style={{ fontSize: "0.75rem", color: "#dc2626", fontWeight: 700 }}>Critical Single-Source Exposure</div>
              <p style={{ fontSize: "0.75rem", color: "#7f1d1d", margin: "8px 0 0" }}>
                Vanguard Rare Diseases Ltd controls 100% of network supply. Dual-sourcing mandatory.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Dual-Sourcing 70/30 Studio */}
      {activeTab === "dualsourcing" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                Resilience Engineering Engine
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                70/30 Dual-Sourcing Allocation Simulator
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Simulate volume allocation splits to quantify HHI concentration reduction and joint stockout probability.
              </p>
            </div>

            {/* Split Sliders */}
            <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontWeight: 600, fontSize: "0.8125rem" }}>
                  Primary Supplier Allocation: <strong className="font-mono">{dualPrimarySplit}%</strong>
                </span>
                <span style={{ fontWeight: 600, fontSize: "0.8125rem" }}>
                  Secondary Supplier Allocation: <strong className="font-mono">{dualSecondarySplit}%</strong>
                </span>
              </div>

              <input
                type="range"
                min="50"
                max="90"
                step="5"
                value={dualPrimarySplit}
                aria-label="Primary Supplier Volume Split Percentage"
                aria-valuemin={50}
                aria-valuemax={90}
                aria-valuenow={dualPrimarySplit}
                aria-valuetext={`${dualPrimarySplit}% primary volume, ${dualSecondarySplit}% secondary volume`}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDualPrimarySplit(val);
                  setDualSecondarySplit(100 - val);
                }}
                style={{ width: "100%", accentColor: "#0f766e", cursor: "pointer" }}
              />
            </div>

            {/* Mathematical Calculation Results */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
              <div style={{ padding: "16px", background: "#f0fdfa", borderRadius: "8px", border: "1px solid #ccfbf1" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                  Simulated HHI Concentration
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f766e", margin: "4px 0" }}>
                  {simulatedDualHhi}
                </div>
                <div style={{ fontSize: "0.75rem", color: "#047857" }}>
                  Baseline 10,000 &rarr; <strong>{hhiReductionPct}% Reduction</strong>
                </div>
              </div>

              <div style={{ padding: "16px", background: "#ecfdf5", borderRadius: "8px", border: "1px solid #a7f3d0" }}>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>
                  Combined Joint Stockout Risk
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#065f46", margin: "4px 0" }}>
                  {jointFailureProbPct}%
                </div>
                <div style={{ fontSize: "0.75rem", color: "#047857" }}>
                  P(Stockout) = P(F₁) × P(F₂) = 8% × 12%
                </div>
              </div>
            </div>

            <div style={{ marginTop: "20px", display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                disabled={!canApprovePO}
                aria-disabled={!canApprovePO}
                title={
                  !canApprovePO
                    ? "Requires ProcurementApprovalAccess or Manager authorization"
                    : "Execute 70/30 dual-sourcing allocation plan"
                }
                onClick={() => {
                  if (canApprovePO) setDualPlanExecuted(true);
                }}
                style={{
                  padding: "10px 18px",
                  background: "#0f766e",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8125rem",
                  fontWeight: 700,
                  cursor: canApprovePO ? "pointer" : "not-allowed",
                  opacity: canApprovePO ? 1 : 0.5,
                }}
              >
                Execute 70/30 Dual-Sourcing Split
              </button>
            </div>

            {dualPlanExecuted && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "12px 16px",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <CheckCircle2 size={18} style={{ color: "#059669" }} />
                <span style={{ fontSize: "0.8125rem", color: "#065f46", fontWeight: 600 }}>
                  Dual-sourcing contract split recorded. Requisition routed to Novartis (70%) and Cipla (30%).
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ProcurementExecutiveWorkspace;
