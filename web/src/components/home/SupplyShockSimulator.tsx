import React, { useState } from "react";
import {
  TrendingUp,
  AlertTriangle,
  Truck,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  FileCheck2,
} from "lucide-react";
import { useToast } from "../Toast";
import { GuidedTooltip } from "../ui/GuidedTooltip";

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
  const poUnits = isMitigated ? selectedScenario.supplierPoUnits : 0;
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

  return (
    <div
      role="region"
      aria-label="Live Supply Shock Simulator"
      style={{
        background: "linear-gradient(145deg, #0f172a 0%, #1e293b 100%)",
        border: "1px solid rgba(255, 255, 255, 0.12)",
        borderRadius: "16px",
        padding: "32px",
        color: "#ffffff",
        boxShadow: "0 20px 40px -15px rgba(0, 0, 0, 0.5)",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "3px 10px",
                borderRadius: "12px",
                background: "rgba(8, 145, 178, 0.2)",
                color: "#38bdf8",
                fontSize: "0.6875rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              <Sparkles size={12} />
              Interactive Clinical Sandbox
            </span>
            <span
              style={{
                fontSize: "0.75rem",
                color: "#94a3b8",
              }}
            >
              No Sign-in Required
            </span>
          </div>

          <h3
            style={{
              margin: 0,
              fontSize: "1.375rem",
              fontWeight: 700,
              letterSpacing: "-0.01em",
              color: "#ffffff",
            }}
          >
            Regional Supply Shock & Autonomous Orchestration Simulator
          </h3>
          <p
            style={{
              margin: "6px 0 0 0",
              fontSize: "0.875rem",
              color: "#94a3b8",
              lineHeight: 1.5,
              maxWidth: "680px",
            }}
          >
            Adjust the regional demand shock slider below. Observe how Aserona's Autonomous Cognitive Orchestrator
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
            padding: "8px 14px",
            borderRadius: "8px",
            background: "rgba(255, 255, 255, 0.08)",
            color: "#e2e8f0",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            fontSize: "0.75rem",
            fontWeight: 500,
            cursor: "pointer",
            transition: "all 150ms ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(255, 255, 255, 0.15)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(255, 255, 255, 0.08)";
          }}
        >
          <RotateCcw size={13} />
          Reset Simulator
        </button>
      </div>

      {/* Preset Scenario Selector Buttons */}
      <div style={{ marginBottom: "24px" }}>
        <span
          style={{
            display: "block",
            fontSize: "0.75rem",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "#94a3b8",
            marginBottom: "8px",
          }}
        >
          Select Epidemic or Supply Disruption Scenario:
        </span>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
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
                  padding: "8px 14px",
                  borderRadius: "8px",
                  background: isSelected ? "rgba(8, 145, 178, 0.3)" : "rgba(255, 255, 255, 0.04)",
                  border: isSelected
                    ? "1px solid #0891b2"
                    : "1px solid rgba(255, 255, 255, 0.1)",
                  color: isSelected ? "#38bdf8" : "#cbd5e1",
                  fontSize: "0.8125rem",
                  fontWeight: isSelected ? 600 : 500,
                  cursor: "pointer",
                  transition: "all 150ms ease",
                }}
              >
                <TrendingUp size={14} />
                {sc.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Slider Section */}
      <div
        style={{
          background: "rgba(15, 23, 42, 0.6)",
          borderRadius: "12px",
          padding: "20px 24px",
          marginBottom: "24px",
          border: "1px solid rgba(255, 255, 255, 0.06)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
          }}
        >
          <div>
            <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "#f8fafc" }}>
              Regional Demand Velocity Surge:
            </span>
            <span
              style={{
                marginLeft: "8px",
                fontSize: "0.875rem",
                fontWeight: 700,
                color: shockMultiplier > 50 ? "#f43f5e" : "#fbbf24",
                fontFamily: "var(--font-mono, monospace)",
              }}
            >
              +{shockMultiplier}% Above Baseline
            </span>
          </div>

          <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
            Target Medicine: <strong style={{ color: "#38bdf8" }}>{selectedScenario.medicine}</strong>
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

      {/* Comparison Grid: Shock Impact vs Autonomous AI Solution */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "18px",
          marginBottom: "24px",
        }}
      >
        {/* Unmitigated Deficit Vulnerability */}
        <div
          style={{
            background: "rgba(225, 29, 72, 0.08)",
            border: "1px solid rgba(225, 29, 72, 0.3)",
            borderRadius: "12px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <AlertTriangle size={18} style={{ color: "#f43f5e" }} />
              <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#fca5a5" }}>
                Unmitigated Stockout Exposure
              </span>
            </div>

            <div style={{ marginBottom: "14px" }}>
              <span
                className="tabular-nums font-tabular"
                style={{
                  fontSize: "2.25rem",
                  fontWeight: 800,
                  color: "#f43f5e",
                  fontFamily: "var(--font-mono)",
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: "-0.02em",
                }}
              >
                {unmitigatedRunway}
              </span>
              <span style={{ fontSize: "0.875rem", color: "#fca5a5", marginLeft: "6px" }}>
                Days of Supply Remaining
              </span>
            </div>

            <p style={{ margin: 0, fontSize: "0.75rem", color: "#cbd5e1", lineHeight: 1.5 }}>
              At daily consumption of <strong style={{ color: "#ffffff" }}>{dailyDemand} units/day</strong>, the
              facility breaches its Dynamic Contingency Buffer within 48 hours without intervention.
            </p>
          </div>

          <div
            style={{
              marginTop: "16px",
              paddingTop: "12px",
              borderTop: "1px solid rgba(225, 29, 72, 0.2)",
              fontSize: "0.6875rem",
              color: "#fda4af",
            }}
          >
            Status: Critical Deficit Vulnerability Detected
          </div>
        </div>

        {/* Autonomous Resolution Staged */}
        <div
          style={{
            background: isMitigated ? "rgba(5, 150, 105, 0.12)" : "rgba(8, 145, 178, 0.08)",
            border: isMitigated
              ? "1px solid rgba(5, 150, 105, 0.4)"
              : "1px solid rgba(8, 145, 178, 0.3)",
            borderRadius: "12px",
            padding: "20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
              <ShieldCheck size={18} style={{ color: isMitigated ? "#34d399" : "#38bdf8" }} />
              <span
                style={{
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  color: isMitigated ? "#6ee7b7" : "#7dd3fc",
                }}
              >
                {isMitigated ? "Autonomous Coordination Active" : "Recommended Orchestration Action"}
              </span>
            </div>

            <div style={{ marginBottom: "14px" }}>
              <span
                className="tabular-nums font-tabular"
                style={{
                  fontSize: "2.25rem",
                  fontWeight: 800,
                  color: "#2dd4bf",
                  fontFamily: "var(--font-mono)",
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: "-0.02em",
                }}
              >
                {isMitigated ? mitigatedRunway : "6.8"}
              </span>
              <span
                style={{
                  fontSize: "0.875rem",
                  color: isMitigated ? "#6ee7b7" : "#7dd3fc",
                  marginLeft: "6px",
                }}
              >
                Days of Supply (Restored)
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.75rem", color: "#cbd5e1" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Truck size={14} style={{ color: "#38bdf8", flexShrink: 0 }} />
                <span>
                  Reallocate <strong>800 units</strong> from {selectedScenario.donorFacility} ({selectedScenario.donorDistanceKm} km).
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <FileCheck2 size={14} style={{ color: "#38bdf8", flexShrink: 0 }} />
                <span>
                  Draft EDI 850 PO for <strong>{selectedScenario.supplierPoUnits} units</strong> with {selectedScenario.supplierName}.
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: "16px" }}>
            {!isMitigated ? (
              <button
                type="button"
                onClick={handleSimulateMitigation}
                style={{
                  width: "100%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  borderRadius: "8px",
                  background: "linear-gradient(135deg, #0d9488 0%, #0891b2 100%)",
                  color: "#ffffff",
                  border: "none",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(8, 145, 178, 0.4)",
                  transition: "all 150ms ease",
                }}
              >
                Apply Autonomous Redistribution & Restore Buffer
                <ArrowRight size={14} />
              </button>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  color: "#34d399",
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={16} />
                Buffer restored to safe clinical operating runway.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compliance Footer Note */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          paddingTop: "16px",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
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

