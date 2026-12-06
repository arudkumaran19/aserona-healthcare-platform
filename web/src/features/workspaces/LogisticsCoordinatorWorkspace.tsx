/**
 * Logistics Coordinator Workspace
 * Operational command center for in-transit shipments, vehicle payload utilization,
 * multi-stop route optimization, BLE cold-chain telemetry, reverse logistics, and GLEC eco-emissions.
 */

import React, { useState, useMemo } from "react";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../../components/ui";
import { BentoCardPrimitive } from "../../components/ui/BentoCardPrimitive";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import { EcoLogisticsPanel } from "../../components/telemetry/EcoLogisticsPanel";
import {
  MOCK_LOGISTICS_SHIPMENTS,
  MOCK_REVERSE_LOGISTICS,
  MOCK_ECO_LOGISTICS_PROPS,
  type LogisticsActiveShipment,
  type ReverseLogisticsManifest,
} from "./fixtures/workspaceFixtures";
import {
  Truck,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Thermometer,
  Sparkles,
} from "lucide-react";

export function LogisticsCoordinatorWorkspace() {
  const { hasAnyRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"shipments" | "fleet" | "routes" | "coldchain" | "reverselogistics">("shipments");
  const [shipments] = useState<LogisticsActiveShipment[]>(MOCK_LOGISTICS_SHIPMENTS);
  const [reverseManifests] = useState<ReverseLogisticsManifest[]>(MOCK_REVERSE_LOGISTICS);
  const [routeDispatched, setRouteDispatched] = useState(false);

  // Authorization check
  const canManageLogistics = hasAnyRole([
    "Administrator",
    "ADMIN",
    "LogisticsCoordinator",
    "FacilityManager",
    "FACILITY_MANAGER",
    "TransfersOfficer",
    "OperationalStaff",
  ]);

  // Metrics
  const inTransitCount = useMemo(
    () => shipments.filter((s) => s.status === "InTransit").length,
    [shipments]
  );

  const delayedCount = useMemo(
    () => shipments.filter((s) => s.status === "Delayed").length,
    [shipments]
  );

  const avgPayloadUtilization = useMemo(() => {
    if (!shipments.length) return 0;
    return shipments.reduce((sum, s) => sum + s.payloadUtilizationPct, 0) / shipments.length;
  }, [shipments]);

  // Columns for Shipments
  const shipmentColumns: ColumnDef<LogisticsActiveShipment>[] = [
    {
      key: "shipmentNumber",
      header: "Shipment / Waybill",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold" style={{ color: "#0f172a" }}>
            {row.shipmentNumber}
          </span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.carrierName}</div>
        </div>
      ),
    },
    {
      key: "corridor",
      header: "Transit Corridor",
      render: (row) => (
        <div style={{ fontSize: "0.75rem" }}>
          <div style={{ color: "#334155" }}>
            <strong>From:</strong> {row.sourceName}
          </div>
          <div style={{ color: "#0f766e" }}>
            <strong>To:</strong> {row.destinationName}
          </div>
        </div>
      ),
    },
    {
      key: "payloadMassKg",
      header: "Payload / Capacity",
      isNumeric: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-semibold">
            {row.payloadMassKg} kg / {row.maxMassKg} kg
          </span>
          <div
            className="font-mono tabular-nums font-bold"
            style={{
              fontSize: "0.6875rem",
              color: row.payloadUtilizationPct >= 75 ? "#059669" : row.payloadUtilizationPct >= 50 ? "#d97706" : "#dc2626",
            }}
          >
            {row.payloadUtilizationPct.toFixed(1)}% Mass Capacity
          </div>
        </div>
      ),
    },
    {
      key: "currentTempCelsius",
      header: "BLE Sensor Temp",
      isNumeric: true,
      render: (row) => (
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <Thermometer size={14} style={{ color: row.hasColdChainExcursion ? "#dc2626" : "#0f766e" }} />
          <span className="font-mono tabular-nums font-bold" style={{ color: row.hasColdChainExcursion ? "#dc2626" : "#0f766e" }}>
            {row.currentTempCelsius !== undefined ? `${row.currentTempCelsius.toFixed(1)}°C` : "N/A"}
          </span>
        </div>
      ),
    },
    {
      key: "etaUtc",
      header: "ETA (UTC)",
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: "#0f172a" }}>
          {row.etaUtc.slice(11, 16)} UTC
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.status === "InTransit" ? "#f0fdfa" : row.status === "Delayed" ? "#fffbeb" : "#ecfdf5",
            color: row.status === "InTransit" ? "#0f766e" : row.status === "Delayed" ? "#d97706" : "#059669",
            border: `1px solid ${row.status === "InTransit" ? "#ccfbf1" : row.status === "Delayed" ? "#fde68a" : "#a7f3d0"}`,
          }}
        >
          {row.status === "InTransit" && <span className="beacon-pulse" />}
          {row.status}
        </span>
      ),
    },
  ];

  // Reverse Logistics Columns
  const reverseColumns: ColumnDef<ReverseLogisticsManifest>[] = [
    {
      key: "manifestId",
      header: "Return Manifest",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold">{row.manifestId}</span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.originFacilityName}</div>
        </div>
      ),
    },
    {
      key: "medicineName",
      header: "Quarantined Medicine & Lot",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.medicineName}</div>
          <div className="font-mono tabular-nums" style={{ fontSize: "0.75rem", color: "#dc2626" }}>
            Batch: {row.batchNumber} ({row.quantityUnits} units)
          </div>
        </div>
      ),
    },
    {
      key: "quarantineReason",
      header: "Reason for Return",
      render: (row) => <div style={{ fontSize: "0.75rem", color: "#475569" }}>{row.quarantineReason}</div>,
    },
    {
      key: "custodyTransferSignature",
      header: "Chain of Custody",
      render: (row) => (
        <span className="font-mono tabular-nums" style={{ fontSize: "0.6875rem", color: "#0f766e", fontWeight: 600 }}>
          {row.custodyTransferSignature}
        </span>
      ),
    },
    {
      key: "status",
      header: "Pickup Status",
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: "#fffbeb",
            color: "#d97706",
            border: "1px solid #fde68a",
          }}
        >
          {row.status}
        </span>
      ),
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
          eyebrow="Fleet Operations & Cold-Chain Logistics"
          title="Logistics Coordinator Workspace"
          subtitle="In-transit tracking, vehicle payload utilization, route optimization milk-runs, BLE cold-chain telemetry, reverse-logistics manifests, and GLEC carbon accounting."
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
          title="Active In-Transit Shipments"
          value={inTransitCount}
          subtext="Vehicles actively navigating transit corridors"
          icon={Truck}
          iconColor="#0f766e"
          iconBg="#f0fdfa"
          badge={{ label: "ON-ROUTE", variant: "staged" }}
        />
        <BentoCardPrimitive
          title="Average Fleet Payload"
          value={`${avgPayloadUtilization.toFixed(1)}%`}
          subtext="Mass capacity utilization across active legs"
          icon={Activity}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "OPTIMIZED", variant: "optimal" }}
        />
        <BentoCardPrimitive
          title="Delivery Exception Alerts"
          value={delayedCount}
          subtext="Shipments delayed &gt; 2 hours behind schedule"
          icon={AlertTriangle}
          iconColor="#d97706"
          iconBg="#fffbeb"
          badge={delayedCount > 0 ? { label: "DELAYED ETA", variant: "warning" } : undefined}
        />
        <BentoCardPrimitive
          title="BLE Thermal Corridor"
          value="100% Monitored"
          subtext="Zero active excursion alarms in-transit"
          icon={Thermometer}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "SAFE 2-8°C", variant: "optimal" }}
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
        aria-label="Logistics Workspace Tabs"
      >
        {[
          { id: "shipments", label: "Active Shipment Tracker" },
          { id: "fleet", label: "Fleet Payload & Vehicle Capacity" },
          { id: "routes", label: "Route Optimization & EcoLogistics" },
          { id: "coldchain", label: "BLE Cold-Chain Telemetry Feeds" },
          { id: "reverselogistics", label: "Reverse Logistics & Quarantine Manifests" },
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

      {/* Tab 1: Active Shipment Tracker */}
      {activeTab === "shipments" && (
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
                In-Transit Freight Waybills
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Active inter-hospital transfers and supplier procurement deliveries.
              </p>
            </div>

            <DataTablePrimitive
              columns={shipmentColumns}
              data={shipments}
              keyExtractor={(row) => row.id}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Fleet Payload & Vehicle Capacity */}
      {activeTab === "fleet" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "16px" }}>
            <div style={{ padding: "20px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                Fleet #3: Refrigerated Rigid Truck (7.5t)
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 2px", fontFamily: "monospace" }}>
                81.4% Payload Mass
              </div>
              <div style={{ fontSize: "0.75rem", color: "#059669", fontWeight: 600 }}>High Efficiency Utilization</div>
              <div style={{ marginTop: "12px", fontSize: "0.75rem", color: "#64748b" }}>
                Current Load: 2,850 kg / 3,500 kg maximum cargo payload. TRU refrigeration running at nominal 4.6°C.
              </div>
            </div>

            <div style={{ padding: "20px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#d97706", textTransform: "uppercase" }}>
                Regional Express #7: Standard Van (3.5t)
              </div>
              <div style={{ fontSize: "1.5rem", fontWeight: 700, margin: "8px 0 2px", fontFamily: "monospace", color: "#b45309" }}>
                41.3% Payload Mass
              </div>
              <div style={{ fontSize: "0.75rem", color: "#d97706", fontWeight: 600 }}>Under-Utilized Backhaul Warning</div>
              <div style={{ marginTop: "12px", fontSize: "0.75rem", color: "#64748b" }}>
                Current Load: 620 kg / 1,500 kg maximum cargo payload. Recommend consolidation with Hope Clinic milk-run.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Route Optimization & EcoLogistics */}
      {activeTab === "routes" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                  Green Freight & GLEC v3.0 / ISO 14083 Accounting
                </div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                  Route Optimization & Carbon Reduction Studio
                </h3>
              </div>

              {!routeDispatched ? (
                <button
                  type="button"
                  disabled={!canManageLogistics}
                  aria-disabled={!canManageLogistics}
                  title={
                    !canManageLogistics
                      ? "Requires LogisticsCoordinator or Administrator authorization"
                      : "Dispatch green milk-run route"
                  }
                  onClick={() => {
                    if (canManageLogistics) setRouteDispatched(true);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 16px",
                    background: "#0f766e",
                    color: "#ffffff",
                    borderRadius: "6px",
                    border: "none",
                    fontSize: "0.8125rem",
                    fontWeight: 700,
                    cursor: canManageLogistics ? "pointer" : "not-allowed",
                    opacity: canManageLogistics ? 1 : 0.5,
                  }}
                >
                  <Sparkles size={14} />
                  Dispatch Optimized Milk-Run
                </button>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "6px 12px",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    borderRadius: "6px",
                    color: "#059669",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <CheckCircle2 size={14} />
                    Milk-Run Dispatched & Courier Notified
                  </div>
                  <button
                    type="button"
                    onClick={() => setRouteDispatched(false)}
                    className="focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
                    style={{
                      padding: "2px 8px",
                      background: "#ffffff",
                      border: "1px solid #059669",
                      borderRadius: "4px",
                      fontSize: "0.6875rem",
                      fontWeight: 600,
                      color: "#065f46",
                      cursor: "pointer",
                    }}
                  >
                    Recall Dispatch
                  </button>
                </div>
              )}
            </div>

            {/* Integrated EcoLogisticsPanel */}
            <EcoLogisticsPanel
              route={MOCK_ECO_LOGISTICS_PROPS.route}
              vehicleType={MOCK_ECO_LOGISTICS_PROPS.vehicleType}
              payloadUtilizationPct={MOCK_ECO_LOGISTICS_PROPS.payloadUtilizationPct}
              refrigerationEnergyKwh={MOCK_ECO_LOGISTICS_PROPS.refrigerationEnergyKwh}
              estimatedCo2eKg={MOCK_ECO_LOGISTICS_PROPS.estimatedCo2eKg}
              emissionFactorSource={MOCK_ECO_LOGISTICS_PROPS.emissionFactorSource}
              alternatives={MOCK_ECO_LOGISTICS_PROPS.alternatives}
            />
          </div>
        </div>
      )}

      {/* Tab 4: BLE Cold-Chain Telemetry Feeds */}
      {activeTab === "coldchain" && (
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
                In-Transit BLE Thermal Loggers
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Continuous Bluetooth Low Energy (BLE) temperature logger streaming from vehicle reefers.
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "12px" }}>
              <div style={{ padding: "16px", borderRadius: "8px", border: "1px solid #ccfbf1", background: "#f0fdfa" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, color: "#0f766e", fontSize: "0.875rem" }}>
                    Logger BLE-LOG-4491 (SHP-2026-0812)
                  </span>
                  <span style={{ padding: "2px 6px", background: "#059669", color: "#fff", borderRadius: "4px", fontSize: "0.625rem", fontWeight: 700 }}>
                    STREAMING
                  </span>
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#0f766e", margin: "6px 0" }}>
                  4.6°C
                </div>
                <div style={{ fontSize: "0.75rem", color: "#065f46" }}>
                  Thermal corridor: 2.0°C to 8.0°C · Battery: 94% · Sync interval: 60s
                </div>
              </div>

              <div style={{ padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#f8fafc" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, color: "#334155", fontSize: "0.875rem" }}>
                    Logger BLE-LOG-4492 (SHP-2026-0813)
                  </span>
                  <span style={{ padding: "2px 6px", background: "#3b82f6", color: "#fff", borderRadius: "4px", fontSize: "0.625rem", fontWeight: 700 }}>
                    STREAMING
                  </span>
                </div>
                <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#334155", margin: "6px 0" }}>
                  18.2°C
                </div>
                <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                  Ambient cargo corridor: 15.0°C to 25.0°C · Battery: 88% · Nominal
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Reverse Logistics & Quarantine Manifests */}
      {activeTab === "reverselogistics" && (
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
                Reverse Logistics & Destruction Return Manifests
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Tamper-evident custody chain transfer for recalled or quarantined batches.
              </p>
            </div>

            <DataTablePrimitive
              columns={reverseColumns}
              data={reverseManifests}
              keyExtractor={(row) => row.manifestId}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default LogisticsCoordinatorWorkspace;
