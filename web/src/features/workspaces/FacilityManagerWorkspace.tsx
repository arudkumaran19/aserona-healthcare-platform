/**
 * Facility Manager Workspace
 * Clinical operations center for inventory positions, stockout forecasts,
 * incoming deliveries, donor buffer retention safeguards, and cold-chain disposition.
 */

import React, { useState, useMemo } from "react";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../../components/ui";
import { BentoCardPrimitive } from "../../components/ui/BentoCardPrimitive";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import { ArrheniusStabilityGauge } from "../../components/telemetry/ArrheniusStabilityGauge";
import { EpidemicSurgeEnvelope } from "../../components/telemetry/EpidemicSurgeEnvelope";
import {
  MOCK_FACILITY_STORAGE_POSITIONS,
  MOCK_STOCKOUT_RISKS,
  MOCK_INCOMING_DELIVERIES,
  MOCK_TRANSFER_REQUESTS,
  MOCK_FACILITY_ARRHENIUS_PROPS,
  MOCK_FACILITY_SURGE_PROPS,
  MOCK_FACILITIES,
  type FacilityStoragePosition,
  type StockoutBufferBreachForecast,
  type InterHospitalTransferRequest,
} from "./fixtures/workspaceFixtures";
import {
  AlertTriangle,
  Building2,
  Package,
  Clock,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Truck,
  Layers,
  Thermometer,
  Sparkles,
  Lock,
} from "lucide-react";

import type { DispositionStatus } from "../../components/telemetry/ArrheniusStabilityGauge";

export function FacilityManagerWorkspace() {
  const { hasAnyRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"inventory" | "surge" | "transfers" | "coldchain">("inventory");
  const [selectedFacilityId, setSelectedFacilityId] = useState("fac-st-jude");
  const [transferRequests, setTransferRequests] = useState<InterHospitalTransferRequest[]>(MOCK_TRANSFER_REQUESTS);
  const [dispositionStatus, setDispositionStatus] = useState<DispositionStatus>("MANDATORY_QUARANTINE");
  const [isSimulatingSurge, setIsSimulatingSurge] = useState(false);
  const [surgeSimulated, setSurgeSimulated] = useState(false);
  const [lastModifiedTransfer, setLastModifiedTransfer] = useState<{ id: string; prevStatus: "PENDING_APPROVAL" } | null>(null);

  // Authorization checks
  const canApprove = hasAnyRole(["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"]);
  const isGlobalScope = hasAnyRole(["Administrator", "ADMIN"]);

  // Calculate dynamic metrics
  const activeBufferBreaches = useMemo(
    () => MOCK_STOCKOUT_RISKS.filter((r) => r.riskSeverity === "HIGH").length,
    []
  );

  const pendingTransferCount = useMemo(
    () => transferRequests.filter((t) => t.status === "PENDING_APPROVAL").length,
    [transferRequests]
  );

  const activeInboundCount = useMemo(
    () => MOCK_INCOMING_DELIVERIES.filter((d) => d.status === "InTransit").length,
    []
  );

  const handleApproveTransfer = (id: string) => {
    if (!canApprove) return;
    setTransferRequests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: "APPROVED" as const } : t))
    );
    setLastModifiedTransfer({ id, prevStatus: "PENDING_APPROVAL" });
  };

  const handleRejectTransfer = (id: string) => {
    if (!canApprove) return;
    setTransferRequests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: "REJECTED" as const } : t))
    );
    setLastModifiedTransfer({ id, prevStatus: "PENDING_APPROVAL" });
  };

  const handleUndoTransferAction = () => {
    if (!lastModifiedTransfer) return;
    setTransferRequests((prev) =>
      prev.map((t) => (t.id === lastModifiedTransfer.id ? { ...t, status: lastModifiedTransfer.prevStatus } : t))
    );
    setLastModifiedTransfer(null);
  };

  const handleSimulateSurge = () => {
    setIsSimulatingSurge(true);
    setTimeout(() => {
      setIsSimulatingSurge(false);
      setSurgeSimulated(true);
    }, 400);
  };

  // Columns for Inventory Table
  const inventoryColumns: ColumnDef<FacilityStoragePosition>[] = [
    {
      key: "medicineName",
      header: "Medicine & Formulation",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.medicineName}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b", fontFamily: "monospace" }}>{row.medicineCode}</div>
        </div>
      ),
    },
    {
      key: "storageZone",
      header: "Storage Zone",
      sortable: true,
      render: (row) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.75rem",
            fontWeight: 600,
            background: row.storageZone.includes("Cold") ? "#f0fdfa" : row.storageZone.includes("Vault") ? "#f5f3ff" : "#f8fafc",
            color: row.storageZone.includes("Cold") ? "#0f766e" : row.storageZone.includes("Vault") ? "#7c3aed" : "#334155",
            border: `1px solid ${row.storageZone.includes("Cold") ? "#ccfbf1" : row.storageZone.includes("Vault") ? "#ede9fe" : "#e2e8f0"}`,
          }}
        >
          {row.storageZone.includes("Cold") ? <Thermometer size={12} /> : <Layers size={12} />}
          {row.storageZone}
        </span>
      ),
    },
    {
      key: "onHand",
      header: "On Hand",
      isNumeric: true,
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums">{row.onHand.toLocaleString()}</span>,
    },
    {
      key: "reserved",
      header: "Reserved",
      isNumeric: true,
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums text-slate-500">{row.reserved.toLocaleString()}</span>,
    },
    {
      key: "available",
      header: "Available Buffer",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: row.available < row.reorderPoint ? "#dc2626" : "#0f766e" }}>
          {row.available.toLocaleString()}
        </span>
      ),
    },
    {
      key: "coverDays",
      header: "Stock Cover Days",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-bold" style={{ color: row.coverDays < 15 ? "#dc2626" : row.coverDays < 45 ? "#d97706" : "#16a34a" }}>
          {row.coverDays.toFixed(1)}d
        </span>
      ),
    },
    {
      key: "healthStatus",
      header: "Buffer Status",
      sortable: true,
      render: (row) => {
        const badgeColors = {
          OPTIMAL: { bg: "#ecfdf5", border: "#a7f3d0", text: "#059669", icon: CheckCircle2 },
          WARNING: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", icon: AlertTriangle },
          CRITICAL: { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", icon: ShieldAlert },
        }[row.healthStatus];
        const Icon = badgeColors.icon;
        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "2px 8px",
              borderRadius: "4px",
              fontSize: "0.6875rem",
              fontWeight: 700,
              background: badgeColors.bg,
              border: `1px solid ${badgeColors.border}`,
              color: badgeColors.text,
            }}
          >
            <Icon size={12} />
            {row.healthStatus}
          </span>
        );
      },
    },
  ];

  // Columns for Forecast Table
  const forecastColumns: ColumnDef<StockoutBufferBreachForecast>[] = [
    {
      key: "medicineName",
      header: "Clinical Item",
      render: (row) => <div style={{ fontWeight: 600 }}>{row.medicineName}</div>,
    },
    {
      key: "currentAvailable",
      header: "Available Stock",
      isNumeric: true,
      render: (row) => <span className="font-mono tabular-nums">{row.currentAvailable} units</span>,
    },
    {
      key: "consumptionVelocity",
      header: "Run-Rate (ADC)",
      isNumeric: true,
      render: (row) => <span className="font-mono tabular-nums">{row.consumptionVelocity}/day</span>,
    },
    {
      key: "daysToStockout",
      header: "Days to Breach",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-bold" style={{ color: row.daysToStockout <= 14 ? "#dc2626" : "#d97706" }}>
          {row.daysToStockout} days
        </span>
      ),
    },
    {
      key: "bufferBreachDate",
      header: "Breach Forecast Date",
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: "#0f172a" }}>
          {row.bufferBreachDate}
        </span>
      ),
    },
    {
      key: "mitigationRecommendation",
      header: "Recommended Mitigation",
      render: (row) => (
        <span style={{ fontSize: "0.75rem", color: "#475569" }}>
          {row.mitigationRecommendation}
        </span>
      ),
    },
  ];

  // Columns for Transfer Requests
  const transferColumns: ColumnDef<InterHospitalTransferRequest>[] = [
    {
      key: "transferNumber",
      header: "Transfer Reference",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.transferNumber}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.requestedAtUtc.slice(0, 10)}</div>
        </div>
      ),
    },
    {
      key: "destinationFacilityName",
      header: "Destination Hospital",
      render: (row) => <div style={{ fontSize: "0.8125rem" }}>{row.destinationFacilityName}</div>,
    },
    {
      key: "medicineName",
      header: "Medicine & Quantity",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.medicineName}</div>
          <div className="font-mono tabular-nums" style={{ fontSize: "0.75rem", color: "#0f766e" }}>
            {row.requestedQuantity} units
          </div>
        </div>
      ),
    },
    {
      key: "donorRetentionDaysAfterTransfer",
      header: "Donor Post-Transfer Buffer",
      render: (row) => (
        <div>
          <span
            className="font-mono tabular-nums font-bold"
            style={{ color: row.isDonorRetentionSafe ? "#16a34a" : "#dc2626" }}
          >
            {row.donorRetentionDaysAfterTransfer.toFixed(1)} days retained
          </span>
          {!row.isDonorRetentionSafe && (
            <div style={{ fontSize: "0.6875rem", color: "#dc2626", fontWeight: 700, display: "flex", alignItems: "center", gap: 3 }}>
              <ShieldAlert size={11} /> Donor Breach (&lt;30d)!
            </div>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.status === "APPROVED" ? "#ecfdf5" : row.status === "REJECTED" ? "#fef2f2" : "#fffbeb",
            color: row.status === "APPROVED" ? "#059669" : row.status === "REJECTED" ? "#dc2626" : "#d97706",
            border: `1px solid ${row.status === "APPROVED" ? "#a7f3d0" : row.status === "REJECTED" ? "#fecaca" : "#fde68a"}`,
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
        if (row.status !== "PENDING_APPROVAL") {
          return <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Resolved</span>;
        }

        return (
          <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", alignItems: "center" }}>
            <button
              type="button"
              disabled={!canApprove}
              aria-disabled={!canApprove}
              title={
                !canApprove
                  ? "Requires FacilityManager or Administrator authorization"
                  : "Approve this transfer request"
              }
              onClick={() => {
                if (canApprove) handleApproveTransfer(row.id);
              }}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#0f766e",
                color: "#ffffff",
                border: "none",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: canApprove ? "pointer" : "not-allowed",
                opacity: canApprove ? 1 : 0.5,
              }}
            >
              Approve
            </button>
            <button
              type="button"
              disabled={!canApprove}
              aria-disabled={!canApprove}
              title={
                !canApprove
                  ? "Requires FacilityManager or Administrator authorization"
                  : "Reject this transfer request"
              }
              onClick={() => {
                if (canApprove) handleRejectTransfer(row.id);
              }}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#ffffff",
                color: "#dc2626",
                border: "1px solid #fecaca",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: canApprove ? "pointer" : "not-allowed",
                opacity: canApprove ? 1 : 0.5,
              }}
            >
              Reject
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
          eyebrow="Clinical Logistics & Facility Governance"
          title="Facility Manager Operations Center"
          subtitle="Real-time storage zone capacity, stockout prevention envelopes, inter-hospital transfer coordination, and donor depot retention protection."
        />

        {/* Facility Context Selector */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {isGlobalScope ? (
            <select
              value={selectedFacilityId}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
              aria-label="Filter by authorized hospital facility"
              style={{
                padding: "8px 14px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: "#0f172a",
                cursor: "pointer",
              }}
            >
              {MOCK_FACILITIES.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name} ({fac.code})
                </option>
              ))}
            </select>
          ) : (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                background: "#f1f5f9",
                border: "1px solid #e2e8f0",
                borderRadius: "6px",
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "#334155",
              }}
            >
              <Building2 size={14} style={{ color: "#0f766e" }} />
              Assigned Facility: St. Jude Referral Hospital
            </div>
          )}
        </div>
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
          title="Buffer Breach Watch"
          value={activeBufferBreaches}
          subtext="Essential clinical items < safety stock"
          icon={AlertTriangle}
          iconColor="#dc2626"
          iconBg="#fef2f2"
          badge={activeBufferBreaches > 0 ? { label: "CRITICAL BREACH", variant: "critical" } : undefined}
        />
        <BentoCardPrimitive
          title="Donor Buffer Retention"
          value="98.4%"
          subtext="Outbound transfers comply with >=30d cover"
          icon={ShieldCheck}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "DONOR SAFE", variant: "optimal" }}
        />
        <BentoCardPrimitive
          title="Active Inbound Deliveries"
          value={activeInboundCount}
          subtext="Shipments ETA within next 24 hours"
          icon={Truck}
          iconColor="#0f766e"
          iconBg="#f0fdfa"
          badge={{ label: "IN-TRANSIT", variant: "staged" }}
        />
        <BentoCardPrimitive
          title="Transfer Requests Queue"
          value={pendingTransferCount}
          subtext="Awaiting managerial authorization"
          icon={Clock}
          iconColor="#d97706"
          iconBg="#fffbeb"
          badge={pendingTransferCount > 0 ? { label: "ACTION REQUIRED", variant: "warning" } : undefined}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid #e2e8f0",
          marginBottom: "20px",
        }}
        role="tablist"
        aria-label="Facility Manager Workspace Tabs"
      >
        {[
          { id: "inventory", label: "Inventory & Storage Zones" },
          { id: "surge", label: "Stockout Risks & Epidemic Surge" },
          { id: "transfers", label: "Deliveries & Inter-Hospital Transfers" },
          { id: "coldchain", label: "Cold-Chain & Excursion Governance" },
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
                transition: "all 150ms ease",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Inventory & Storage Zones */}
      {activeTab === "inventory" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Zone summary cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
            <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#0f766e", fontWeight: 700, fontSize: "0.875rem" }}>
                <Thermometer size={16} /> Cold Chain Storage (2°C to 8°C)
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 4px", fontFamily: "monospace" }}>
                12,000 L
              </div>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Occupancy: 78.4% · Continuous MKT telemetry active</div>
            </div>

            <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#334155", fontWeight: 700, fontSize: "0.875rem" }}>
                <Package size={16} /> Ambient Warehouse (15°C to 25°C)
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 4px", fontFamily: "monospace" }}>
                400 Pallets
              </div>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Occupancy: 84.1% · FEFO picking flow standard</div>
            </div>

            <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#7c3aed", fontWeight: 700, fontSize: "0.875rem" }}>
                <ShieldCheck size={16} /> Narcotics & Hazardous Vault
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 4px", fontFamily: "monospace" }}>
                100% Locked
              </div>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Dual-key access logging · 21 CFR Part 11 compliant</div>
            </div>
          </div>

          <DataTablePrimitive
            columns={inventoryColumns}
            data={MOCK_FACILITY_STORAGE_POSITIONS}
            keyExtractor={(row) => row.id}
          />
        </div>
      )}

      {/* Tab 2: Stockout Risks & Epidemic Surge */}
      {activeTab === "surge" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div>
                <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                  Dynamic Buffer Breach Forecasts
                </h3>
                <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                  Empirical consumption run-rate versus safety buffer cover days.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSimulateSurge}
                disabled={isSimulatingSurge}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  background: "#0f766e",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Sparkles size={14} />
                {isSimulatingSurge ? "Calculating SEIR R0..." : "Simulate Surge Prepositioning"}
              </button>
            </div>

            <DataTablePrimitive
              columns={forecastColumns}
              data={MOCK_STOCKOUT_RISKS}
              keyExtractor={(row) => row.medicineId}
            />
          </div>

          {/* Integrated EpidemicSurgeEnvelope Visualizer */}
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#4f46e5", textTransform: "uppercase" }}>
                Epidemic Intelligence Visualizer
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                SEIR Outbreak Projection vs. Observed Clinical Consumption
              </h3>
            </div>

            <EpidemicSurgeEnvelope
              historicalDemand={MOCK_FACILITY_SURGE_PROPS.historicalDemand}
              projectedRunRate={MOCK_FACILITY_SURGE_PROPS.projectedRunRate}
              scenarios={MOCK_FACILITY_SURGE_PROPS.scenarios}
              uncertaintyBand={MOCK_FACILITY_SURGE_PROPS.uncertaintyBand}
              stockCoverDays={MOCK_FACILITY_SURGE_PROPS.stockCoverDays}
              bufferBreachDate={MOCK_FACILITY_SURGE_PROPS.bufferBreachDate}
              assumptions={MOCK_FACILITY_SURGE_PROPS.assumptions}
            />

            {surgeSimulated && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "12px 16px",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <CheckCircle2 size={18} style={{ color: "#059669" }} />
                  <div>
                    <span style={{ fontWeight: 700, color: "#065f46", fontSize: "0.8125rem" }}>
                      Preposition Plan Formulated:
                    </span>{" "}
                    <span style={{ fontSize: "0.8125rem", color: "#047857" }}>
                      Transfer 1,400 units of Ceftriaxone 1g from Central Depot. Donor depot retains 45.2 days buffer.
                    </span>
                  </div>
                </div>
                <span
                  style={{
                    padding: "2px 8px",
                    background: "#059669",
                    color: "#ffffff",
                    borderRadius: "4px",
                    fontSize: "0.6875rem",
                    fontWeight: 700,
                  }}
                >
                  DONOR RETENTION SAFE (45.2d &gt; 30d)
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Incoming Deliveries & Inter-Hospital Transfers */}
      {activeTab === "transfers" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Transfer Requests with Donor Buffer Alert */}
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
                Inter-Hospital Transfer Approvals Queue
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Enforces donor depot buffer retention rule (&gt;= 30 days retained post-transfer).
              </p>
            </div>

            {lastModifiedTransfer && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: "12px 16px",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "0.8125rem",
                  color: "#065f46",
                  marginBottom: "14px",
                }}
              >
                <span>
                  Transfer decision recorded. You can revert this authorization during the staging interval.
                </span>
                <button
                  type="button"
                  onClick={handleUndoTransferAction}
                  className="focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
                  style={{
                    padding: "4px 10px",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    background: "#ffffff",
                    border: "1px solid #059669",
                    color: "#065f46",
                    borderRadius: "6px",
                    cursor: "pointer",
                  }}
                >
                  Undo Decision
                </button>
              </div>
            )}

            <DataTablePrimitive
              columns={transferColumns}
              data={transferRequests}
              keyExtractor={(row) => row.id}
            />
          </div>

          {/* Active Deliveries */}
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
                Active In-Transit Deliveries
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Unified tracking of purchase orders and inter-facility stock transfers.
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "12px" }}>
              {MOCK_INCOMING_DELIVERIES.map((del) => (
                <div
                  key={del.deliveryId}
                  style={{
                    padding: "14px",
                    borderRadius: "8px",
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <span className="font-mono tabular-nums" style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e" }}>
                        {del.trackingNumber}
                      </span>
                      <div style={{ fontWeight: 600, color: "#0f172a", marginTop: "2px" }}>{del.itemSummary}</div>
                    </div>
                    <span
                      style={{
                        padding: "2px 6px",
                        borderRadius: "4px",
                        fontSize: "0.6875rem",
                        fontWeight: 700,
                        background: "#f0fdfa",
                        color: "#0f766e",
                        border: "1px solid #ccfbf1",
                      }}
                    >
                      {del.status}
                    </span>
                  </div>

                  <div style={{ marginTop: "10px", fontSize: "0.75rem", color: "#64748b", display: "flex", justifyContent: "space-between" }}>
                    <span>Origin: {del.sourceFacilityName}</span>
                    <span className="font-mono tabular-nums font-semibold" style={{ color: "#0f172a" }}>
                      ETA: {del.etaUtc.slice(11, 16)} UTC
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Cold-Chain Storage & Excursion Governance */}
      {activeTab === "coldchain" && (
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
                USP &lt;1150&gt; Arrhenius Stability Governance
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                Mean Kinetic Temperature (MKT) Excursion Disposition
              </h3>
            </div>

            <ArrheniusStabilityGauge
              observations={MOCK_FACILITY_ARRHENIUS_PROPS.observations}
              policy={MOCK_FACILITY_ARRHENIUS_PROPS.policy}
              mktCelsius={MOCK_FACILITY_ARRHENIUS_PROPS.mktCelsius}
              isExcursion={MOCK_FACILITY_ARRHENIUS_PROPS.isExcursion}
              dispositionStatus={dispositionStatus}
              onDispositionChange={(status) => setDispositionStatus(status)}
            />

            {/* Managerial Disposition Control */}
            <div
              data-testid="managerial-disposition-control"
              style={{
                marginTop: "16px",
                padding: "16px",
                background: "#f8fafc",
                borderRadius: "8px",
                border: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "0.875rem" }}>
                    Managerial Batch Disposition Sign-Off
                  </div>
                  {!canApprove && (
                    <span
                      style={{
                        padding: "1px 6px",
                        borderRadius: "4px",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        color: "#dc2626",
                        fontSize: "0.6875rem",
                        fontWeight: 600,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                      }}
                    >
                      <Lock size={11} /> Requires FacilityManager authorization
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: 2 }}>
                  Current Disposition Status: <strong style={{ color: "#0f766e" }}>{dispositionStatus}</strong>
                </div>
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={!canApprove}
                  aria-disabled={!canApprove}
                  title={
                    !canApprove
                      ? "Requires FacilityManager or Administrator authorization"
                      : "Release batch to active inventory"
                  }
                  onClick={() => {
                    if (canApprove) setDispositionStatus("RELEASED");
                  }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    background: "#059669",
                    color: "#ffffff",
                    border: "none",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: canApprove ? "pointer" : "not-allowed",
                    opacity: canApprove ? 1 : 0.5,
                  }}
                >
                  Release Batch
                </button>
                <button
                  type="button"
                  disabled={!canApprove}
                  aria-disabled={!canApprove}
                  title={
                    !canApprove
                      ? "Requires FacilityManager or Administrator authorization"
                      : "Enforce mandatory quarantine on batch"
                  }
                  onClick={() => {
                    if (canApprove) setDispositionStatus("MANDATORY_QUARANTINE");
                  }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    background: "#d97706",
                    color: "#ffffff",
                    border: "none",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: canApprove ? "pointer" : "not-allowed",
                    opacity: canApprove ? 1 : 0.5,
                  }}
                >
                  Enforce Quarantine
                </button>
                <button
                  type="button"
                  disabled={!canApprove}
                  aria-disabled={!canApprove}
                  title={
                    !canApprove
                      ? "Requires FacilityManager or Administrator authorization"
                      : "Mark batch for regulatory destruction"
                  }
                  onClick={() => {
                    if (canApprove) setDispositionStatus("DISPOSED");
                  }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "6px",
                    background: "#dc2626",
                    color: "#ffffff",
                    border: "none",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    cursor: canApprove ? "pointer" : "not-allowed",
                    opacity: canApprove ? 1 : 0.5,
                  }}
                >
                  Mark for Destruction
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FacilityManagerWorkspace;
