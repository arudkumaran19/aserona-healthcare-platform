import React, { useState } from "react";
import {
  TrendingUp,
  AlertTriangle,
  Truck,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  CheckCircle2,
  FileCheck2,
  Activity,
} from "lucide-react";
import { useToast } from "../Toast";

interface ShockScenario {
  id: string;
  name: string;
  medicine: string;
  baselineDemand: number;
  shockPercentage: number;
  donorFacility: string;
  donorDistanceKm: number;
  donorSurplusUnits: number;
  supplierName: string;
  supplierPoUnits: number;
}

const PRESET_SCENARIOS: ShockScenario[] = [
  {
    id: "dengue-surge",
    name: "Dengue Outbreak Surge (+45%)",
    medicine: "Normal Saline 0.9% IV Infusion 500mL",
    baselineDemand: 120,
    shockPercentage: 45,
    donorFacility: "Colombo South Teaching Hospital",
    donorDistanceKm: 14.2,
    donorSurplusUnits: 1400,
    supplierName: "State Pharmaceuticals Manufacturing (SPMC)",
    supplierPoUnits: 2500,
  },
  {
    id: "antibiotic-shortage",
    name: "API Factory Interruption (+65%)",
    medicine: "Pediatric Amoxicillin 250mg/5mL",
    baselineDemand: 80,
    shockPercentage: 65,
    donorFacility: "Sri Jayewardenepura General Hospital",
    donorDistanceKm: 18.6,
    donorSurplusUnits: 950,
    supplierName: "Astron Healthcare Ltd",
    supplierPoUnits: 1800,
  },
  {
    id: "respiratory-spike",
    name: "Seasonal Pediatric Spike (+35%)",
    medicine: "Salbutamol 100mcg Inhaler",
    baselineDemand: 60,
    shockPercentage: 35,
    donorFacility: "Negombo District General Hospital",
    donorDistanceKm: 32.4,
    donorSurplusUnits: 620,
    supplierName: "GlaxoSmithKline Healthcare",
    supplierPoUnits: 1200,
  },
];

export function SupplyShockSimulator() {
  const { success, info } = useToast();
  const [selectedScenario, setSelectedScenario] = useState<ShockScenario>(PRESET_SCENARIOS[0]);
  const [shockMultiplier, setShockMultiplier] = useState(45);
  const [isMitigated, setIsMitigated] = useState(false);

  // Compute live simulated metrics
  const dailyDemand = Math.round(selectedScenario.baselineDemand * (1 + shockMultiplier / 100));
  const currentStock = 450;
  const unmitigatedRunway = (currentStock / dailyDemand).toFixed(1);
  const transferredUnits = isMitigated ? Math.min(selectedScenario.donorSurplusUnits, 800) : 0;
  const restoredStock = currentStock + transferredUnits;
  const mitigatedRunway = (restoredStock / dailyDemand).toFixed(1);

  const handleScenarioChange = (sc: ShockScenario) => {
    setSelectedScenario(sc);
    setShockMultiplier(sc.shockPercentage);
    setIsMitigated(false);
  };

  const handleSimulateMitigation = () => {
    setIsMitigated(true);
    success(
      `Autonomous mitigation orchestrated for ${selectedScenario.medicine}: 800 units reallocated from ${selectedScenario.donorFacility}.`,
      {
        title: "Inter-Facility Protocol Staged",
      }
    );
  };

  const handleReset = () => {
    setIsMitigated(false);
    info("Simulator reset to baseline regional parameters.");
  };

  // SVG Chart Geometry Calculations
  const chartWidth = 720;
  const chartHeight = 180;
  const padLeft = 50;
  const padRight = 30;
  const padTop = 20;
  const padBottom = 30;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const maxDays = 8;
  const maxStock = 1400;

  const getX = (days: number) => padLeft + (days / maxDays) * plotW;
  const getY = (stock: number) => padTop + plotH - (Math.max(0, Math.min(stock, maxStock)) / maxStock) * plotH;

  // 48h emergency reserve buffer stock level
  const bufferThresholdStock = dailyDemand * 2;
  const bufferY = getY(bufferThresholdStock);

  // Unmitigated trajectory
  const unmitigatedDays = currentStock / dailyDemand;
  const unmitigatedEndX = getX(Math.min(unmitigatedDays, maxDays));
  const unmitigatedEndY = getY(Math.max(0, currentStock - dailyDemand * Math.min(unmitigatedDays, maxDays)));

  // Mitigated trajectory
  // Day 0: 450 units
  // Day 1.2: drops to 450 - 1.2 * dailyDemand, then jumps by +800 units
  const transitArrivalDay = 1.2;
  const stockAtArrival = Math.max(0, currentStock - transitArrivalDay * dailyDemand);
  const stockAfterRestock = stockAtArrival + 800;
  const mitigatedTotalDays = stockAfterRestock / dailyDemand + transitArrivalDay;
  const mitigatedEndX = getX(Math.min(mitigatedTotalDays, maxDays));
  const mitigatedEndY = getY(Math.max(0, stockAfterRestock - dailyDemand * (Math.min(mitigatedTotalDays, maxDays) - transitArrivalDay)));

  return (
    <div
      role="region"
      aria-label="Live Supply Shock Simulator"
      style={{
        background: "#ffffff",
        border: "1px solid #cbd5e1",
        borderRadius: "14px",
        padding: "28px 32px",
        color: "#0f172a",
        boxShadow: "0 4px 20px -2px rgba(15, 23, 42, 0.05), 0 1px 3px rgba(15, 23, 42, 0.03)",
      }}
    >
      {/* ── Header: Title & Context ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "20px",
          paddingBottom: "16px",
          borderBottom: "1px solid #e2e8f0",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 8px",
                borderRadius: "4px",
                background: "#f0fdfa",
                border: "1px solid #ccfbf1",
                color: "#0f766e",
                fontSize: "0.6875rem",
                fontWeight: 700,
                letterSpacing: "0.05em",
                textTransform: "uppercase",
              }}
            >
              <Activity size={12} />
              Clinical Decision Benchmark
            </span>
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
              Dynamic Multi-Facility Reserve Simulator · Non-Mutating
            </span>
          </div>

          <h3
            style={{
              margin: "4px 0 0",
              fontSize: "1.25rem",
              fontWeight: 700,
              letterSpacing: "-0.015em",
              color: "#0f172a",
            }}
          >
            Regional Supply Shock &amp; Autonomous Orchestration Simulator
          </h3>
          <p
            style={{
              margin: "6px 0 0 0",
              fontSize: "0.875rem",
              color: "#475569",
              lineHeight: 1.5,
              maxWidth: "760px",
            }}
          >
            Adjust the regional demand shock velocity. Observe how Aserona's Autonomous Cognitive Orchestrator
            detects deficit vulnerability and drafts an Inter-Facility Reallocation Protocol in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 12px",
            borderRadius: "6px",
            background: "#ffffff",
            color: "#475569",
            border: "1px solid #cbd5e1",
            fontSize: "0.75rem",
            fontWeight: 600,
            cursor: "pointer",
            transition: "all 120ms ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#f8fafc";
            e.currentTarget.style.borderColor = "#94a3b8";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "#ffffff";
            e.currentTarget.style.borderColor = "#cbd5e1";
          }}
        >
          <RotateCcw size={12} />
          Reset Simulator
        </button>
      </div>

      {/* ── Preset Scenario Selector Tabs ── */}
      <div style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
          <span
            style={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#475569",
            }}
          >
            Select Epidemic or Supply Disruption Scenario:
          </span>
          <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
            Target Medicine: <strong style={{ color: "#0f172a" }}>{selectedScenario.medicine}</strong>
          </span>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {PRESET_SCENARIOS.map((sc) => {
            const isSelected = selectedScenario.id === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleScenarioChange(sc)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 14px",
                  borderRadius: "6px",
                  background: isSelected ? "#0f766e" : "#f8fafc",
                  border: isSelected ? "1px solid #0f766e" : "1px solid #cbd5e1",
                  color: isSelected ? "#ffffff" : "#334155",
                  fontSize: "0.8125rem",
                  fontWeight: isSelected ? 600 : 500,
                  cursor: "pointer",
                  transition: "all 120ms ease",
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = "#e2e8f0";
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = "#f8fafc";
                }}
              >
                <TrendingUp size={13} style={{ color: isSelected ? "#ffffff" : "#0f766e" }} />
                {sc.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Interactive Shock Velocity Controller ── */}
      <div
        style={{
          background: "#f8fafc",
          borderRadius: "8px",
          padding: "16px 20px",
          marginBottom: "20px",
          border: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "10px",
          }}
        >
          <div>
            <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#334155" }}>
              Regional Demand Velocity Surge:
            </span>
            <span
              className="font-mono tabular-nums font-bold"
              style={{
                marginLeft: "8px",
                fontSize: "0.875rem",
                color: shockMultiplier > 50 ? "#dc2626" : shockMultiplier > 25 ? "#b45309" : "#0f766e",
              }}
            >
              +{shockMultiplier}% Above Baseline
            </span>
            <span style={{ fontSize: "0.75rem", color: "#64748b", marginLeft: "10px" }}>
              (Consuming <strong>{dailyDemand} units/day</strong>)
            </span>
          </div>

          <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
            Initial On-Hand Buffer: <strong style={{ color: "#0f172a" }}>{currentStock} units</strong>
          </div>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          step="5"
          value={shockMultiplier}
          onChange={(e) => {
            setShockMultiplier(Number(e.target.value));
            setIsMitigated(false);
          }}
          aria-label="Demand velocity surge percentage"
          className="supply-shock-slider"
          style={{ width: "100%", cursor: "pointer" }}
        />

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "0.6875rem",
            color: "#64748b",
            marginTop: "6px",
          }}
        >
          <span>Normal Baseline (0%)</span>
          <span>Moderate Surge (+25%)</span>
          <span>Severe Epidemic (+50%)</span>
          <span>Critical Outbreak (+100%)</span>
        </div>
      </div>

      {/* ── Dynamic Visual Chart: Supply Runway & Depletion Trajectory ── */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: "8px",
          border: "1px solid #e2e8f0",
          padding: "16px 20px",
          marginBottom: "20px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Activity size={14} style={{ color: "#0f766e" }} />
            <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#1e293b" }}>
              Simulated Clinical Runway &amp; Buffer Trajectory
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "16px", fontSize: "0.75rem" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#dc2626" }}>
              <span style={{ width: "12px", height: "2px", background: "#dc2626", display: "inline-block" }} />
              Unmitigated Depletion
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#0f766e" }}>
              <span style={{ width: "12px", height: "3px", background: "#0f766e", display: "inline-block" }} />
              Autonomous Rebalancing (+800 Units)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#b45309" }}>
              <span style={{ width: "12px", height: "0px", borderTop: "2px dashed #b45309", display: "inline-block" }} />
              48h Reserve Threshold
            </span>
          </div>
        </div>

        {/* Responsive Interactive SVG */}
        <div style={{ width: "100%", overflowX: "auto" }}>
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            style={{ width: "100%", height: "auto", display: "block", minWidth: "580px" }}
            aria-label="Supply depletion runway chart"
          >
            <defs>
              <linearGradient id="dangerZoneGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fee2e2" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#fee2e2" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id="restoredZoneGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ccfbf1" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#ccfbf1" stopOpacity="0.05" />
              </linearGradient>
            </defs>

            {/* Background Grid Lines */}
            {[0, 2, 4, 6, 8].map((day) => (
              <g key={day}>
                <line
                  x1={getX(day)}
                  y1={padTop}
                  x2={getX(day)}
                  y2={padTop + plotH}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
                <text
                  x={getX(day)}
                  y={chartHeight - 8}
                  fill="#94a3b8"
                  fontSize="10"
                  textAnchor="middle"
                  fontFamily="Inter, sans-serif"
                >
                  Day {day}
                </text>
              </g>
            ))}

            {[0, 400, 800, 1200].map((units) => (
              <g key={units}>
                <line
                  x1={padLeft}
                  y1={getY(units)}
                  x2={chartWidth - padRight}
                  y2={getY(units)}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={getY(units) + 3}
                  fill="#94a3b8"
                  fontSize="10"
                  textAnchor="end"
                  fontFamily="monospace"
                >
                  {units}
                </text>
              </g>
            ))}

            {/* 48h Danger Buffer Zone */}
            <rect
              x={padLeft}
              y={bufferY}
              width={plotW}
              height={Math.max(0, padTop + plotH - bufferY)}
              fill="url(#dangerZoneGrad)"
            />

            <line
              x1={padLeft}
              y1={bufferY}
              x2={chartWidth - padRight}
              y2={bufferY}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={chartWidth - padRight - 6}
              y={bufferY - 5}
              fill="#b45309"
              fontSize="9"
              fontWeight="600"
              textAnchor="end"
            >
              48h Emergency Safety Buffer ({bufferThresholdStock} units)
            </text>

            {/* Path 1: Unmitigated Depletion Curve */}
            <path
              d={`M ${getX(0)} ${getY(currentStock)} L ${unmitigatedEndX} ${unmitigatedEndY}`}
              fill="none"
              stroke="#dc2626"
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />

            {/* Breach Marker */}
            <circle cx={unmitigatedEndX} cy={unmitigatedEndY} r="4.5" fill="#dc2626" />
            <text
              x={unmitigatedEndX + 8}
              y={unmitigatedEndY + 4}
              fill="#991b1b"
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              Breach ({unmitigatedRunway}d)
            </text>

            {/* Path 2: Mitigated Curve (if active) */}
            {isMitigated ? (
              <>
                {/* Polygon fill under restored curve */}
                <path
                  d={`M ${getX(0)} ${getY(currentStock)} 
                      L ${getX(transitArrivalDay)} ${getY(stockAtArrival)} 
                      L ${getX(transitArrivalDay)} ${getY(stockAfterRestock)} 
                      L ${mitigatedEndX} ${mitigatedEndY} 
                      L ${mitigatedEndX} ${padTop + plotH} 
                      L ${getX(0)} ${padTop + plotH} Z`}
                  fill="url(#restoredZoneGrad)"
                />

                {/* Restocked jump & glidepath line */}
                <path
                  d={`M ${getX(0)} ${getY(currentStock)} 
                      L ${getX(transitArrivalDay)} ${getY(stockAtArrival)} 
                      L ${getX(transitArrivalDay)} ${getY(stockAfterRestock)} 
                      L ${mitigatedEndX} ${mitigatedEndY}`}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />

                {/* Restock event pin */}
                <circle cx={getX(transitArrivalDay)} cy={getY(stockAfterRestock)} r="5" fill="#0f766e" stroke="#ffffff" strokeWidth="2" />
                <text
                  x={getX(transitArrivalDay) + 8}
                  y={getY(stockAfterRestock) - 8}
                  fill="#0f766e"
                  fontSize="10"
                  fontWeight="700"
                >
                  +800 Units Reallocated
                </text>

                {/* Protected Runway Label */}
                <circle cx={mitigatedEndX} cy={mitigatedEndY} r="4" fill="#0f766e" />
                <text
                  x={mitigatedEndX - 6}
                  y={mitigatedEndY - 8}
                  fill="#0f766e"
                  fontSize="10"
                  fontWeight="700"
                  textAnchor="end"
                >
                  Safe Runway: {mitigatedRunway} Days
                </text>
              </>
            ) : null}

            {/* Initial Stock Origin Marker */}
            <circle cx={getX(0)} cy={getY(currentStock)} r="4" fill="#0f172a" />
          </svg>
        </div>
      </div>

      {/* ── Comparison Grid: Unmitigated Stockout vs Autonomous Orchestration ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        {/* Unmitigated Deficit Vulnerability */}
        <div
          style={{
            background: "#fff5f5",
            border: "1px solid #fecaca",
            borderRadius: "8px",
            padding: "18px 20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
              <AlertTriangle size={16} style={{ color: "#dc2626" }} />
              <span style={{ fontSize: "0.8125rem", fontWeight: 700, color: "#991b1b" }}>
                Unmitigated Stockout Exposure
              </span>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <span
                className="font-mono tabular-nums font-bold"
                style={{
                  fontSize: "2rem",
                  color: "#991b1b",
                  letterSpacing: "-0.02em",
                }}
              >
                {unmitigatedRunway}
              </span>
              <span style={{ fontSize: "0.8125rem", color: "#7f1d1d", marginLeft: "6px", fontWeight: 500 }}>
                Days of Supply Remaining
              </span>
            </div>

            <p style={{ margin: 0, fontSize: "0.75rem", color: "#475569", lineHeight: 1.5 }}>
              At daily consumption of <strong style={{ color: "#0f172a" }}>{dailyDemand} units/day</strong>, the
              facility breaches its Dynamic Contingency Buffer within 48 hours without intervention.
            </p>
          </div>

          <div
            style={{
              marginTop: "14px",
              paddingTop: "10px",
              borderTop: "1px solid #fee2e2",
              fontSize: "0.6875rem",
              fontWeight: 600,
              color: "#b91c1c",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#dc2626" }} />
            Status: Critical Deficit Vulnerability Detected
          </div>
        </div>

        {/* Autonomous Resolution Staged */}
        <div
          style={{
            background: isMitigated ? "#f0fdf4" : "#f0fdfa",
            border: isMitigated ? "1px solid #bbf7d0" : "1px solid #99f6e4",
            borderRadius: "8px",
            padding: "18px 20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
              <ShieldCheck size={16} style={{ color: "#0f766e" }} />
              <span
                style={{
                  fontSize: "0.8125rem",
                  fontWeight: 700,
                  color: "#115e59",
                }}
              >
                {isMitigated ? "Autonomous Coordination Active" : "Recommended Orchestration Action"}
              </span>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <span
                className="font-mono tabular-nums font-bold"
                style={{
                  fontSize: "2rem",
                  color: "#0f766e",
                  letterSpacing: "-0.02em",
                }}
              >
                {isMitigated ? mitigatedRunway : "6.8"}
              </span>
              <span
                style={{
                  fontSize: "0.8125rem",
                  color: "#134e4a",
                  marginLeft: "6px",
                  fontWeight: 500,
                }}
              >
                Days of Supply (Restored)
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.75rem", color: "#334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Truck size={13} style={{ color: "#0f766e", flexShrink: 0 }} />
                <span>
                  Reallocate <strong>800 units</strong> from {selectedScenario.donorFacility} ({selectedScenario.donorDistanceKm} km).
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <FileCheck2 size={13} style={{ color: "#0f766e", flexShrink: 0 }} />
                <span>
                  Draft EDI 850 PO for <strong>{selectedScenario.supplierPoUnits} units</strong> with {selectedScenario.supplierName}.
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: "14px" }}>
            {!isMitigated ? (
              <button
                type="button"
                onClick={handleSimulateMitigation}
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "10px 14px",
                  borderRadius: "6px",
                  background: "#0f766e",
                  color: "#ffffff",
                  border: "1px solid #0d9488",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "background 120ms ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "#115e59";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "#0f766e";
                }}
              >
                Apply Autonomous Redistribution &amp; Restore Buffer
                <ArrowRight size={13} />
              </button>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  color: "#15803d",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  padding: "8px 0",
                }}
              >
                <CheckCircle2 size={15} />
                Buffer restored to safe clinical operating runway.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Active Transfer Corridor Vector (Interactive Visual Dispatch Preview) ── */}
      {isMitigated && (
        <div
          style={{
            background: "#f0fdfa",
            border: "1px solid #99f6e4",
            borderRadius: "8px",
            padding: "12px 16px",
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: "#0d9488",
                animation: "pulse 1.8s infinite ease-in-out",
              }}
            />
            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e" }}>
              Active Autonomous Transfer Corridor #TX-REALLOC-01:
            </span>
            <span style={{ fontSize: "0.75rem", color: "#334155" }}>
              {selectedScenario.donorFacility} &rarr; Target Clinical Ward ({selectedScenario.donorDistanceKm} km)
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px", fontSize: "0.6875rem", color: "#0f766e", fontWeight: 600 }}>
            <span>Cold-Chain SLA: 2.0&deg;C - 8.0&deg;C Lock</span>
            <span>Est. Transit: 38 mins</span>
            <span style={{ padding: "2px 6px", background: "#ccfbf1", borderRadius: "4px" }}>
              GS1 EPCIS 2.0 Despatch Ready
            </span>
          </div>
        </div>
      )}

      {/* ── Compliance Footer Note ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
          paddingTop: "12px",
          borderTop: "1px solid #e2e8f0",
          fontSize: "0.6875rem",
          color: "#64748b",
        }}
      >
        <span>
          Governance Standard: 21 CFR Part 11 Dual-Signatory Electronic Approval Required for Mutating Transfers.
        </span>
        <span style={{ fontFamily: "var(--font-mono, monospace)" }}>
          Orchestration Algorithm: Pareto Multi-Objective Optimization
        </span>
      </div>
    </div>
  );
}
