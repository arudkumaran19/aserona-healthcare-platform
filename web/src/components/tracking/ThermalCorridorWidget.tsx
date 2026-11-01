import React from "react";
import { Thermometer, ShieldCheck, AlertCircle } from "lucide-react";
import { ColdChainCorridorTooltip } from "../ui/GuidedTooltip";

interface ThermalCorridorWidgetProps {
  temperature?: number;
  minTemp?: number;
  maxTemp?: number;
  excursionCount?: number;
}

export function ThermalCorridorWidget({
  temperature = 4.2,
  minTemp = 2.0,
  maxTemp = 8.0,
  excursionCount = 0,
}: ThermalCorridorWidgetProps) {
  const isOptimal = temperature >= minTemp && temperature <= maxTemp;

  return (
    <div
      role="region"
      aria-label="Bluetooth GATT 0x2A6E Cold-Chain Thermal Telemetry"
      style={{
        background: isOptimal ? "var(--status-optimal-bg, #ecfdf5)" : "var(--status-critical-bg, #fff1f2)",
        border: `1px solid ${isOptimal ? "var(--status-optimal-border, #a7f3d0)" : "var(--status-critical-border, #fecdd3)"}`,
        borderRadius: "12px",
        padding: "16px 20px",
        marginBottom: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            background: isOptimal ? "#d1fae5" : "#fee2e2",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Thermometer
            size={20}
            style={{ color: isOptimal ? "var(--status-optimal-text, #059669)" : "var(--status-critical-text, #e11d48)" }}
          />
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span
              style={{
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: isOptimal ? "var(--color-slate-900, #0f172a)" : "var(--color-danger-900, #7f1d1d)",
              }}
            >
              Cold-Chain Thermal Corridor Telemetry
            </span>
            <ColdChainCorridorTooltip>
              <span
                style={{
                  fontSize: "0.6875rem",
                  fontWeight: 600,
                  padding: "1px 6px",
                  borderRadius: "4px",
                  background: isOptimal ? "#a7f3d0" : "#fecdd3",
                  color: isOptimal ? "#065f46" : "#991b1b",
                }}
              >
                GATT 0x2A6E
              </span>
            </ColdChainCorridorTooltip>
          </div>

          <div
            style={{
              fontSize: "0.75rem",
              color: isOptimal ? "var(--color-slate-600, #475569)" : "var(--color-danger-700, #b91c1c)",
              marginTop: "2px",
            }}
          >
            Regulated Envelope: <strong>{minTemp.toFixed(1)}°C - {maxTemp.toFixed(1)}°C</strong> · Excursions:{" "}
            <strong>{excursionCount} events</strong>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: "1.25rem",
              fontWeight: 700,
              fontFamily: "var(--font-mono, monospace)",
              fontVariantNumeric: "tabular-nums",
              color: isOptimal ? "var(--status-optimal-text, #059669)" : "var(--status-critical-text, #e11d48)",
            }}
          >
            {temperature.toFixed(1)}°C
          </div>
          <div
            style={{
              fontSize: "0.6875rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              color: isOptimal ? "var(--color-success-700, #15803d)" : "var(--color-danger-700, #b91c1c)",
            }}
          >
            {isOptimal ? "Optimal Range" : "Thermal Excursion Alert"}
          </div>
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "4px 8px",
            borderRadius: "6px",
            background: "#ffffff",
            border: "1px solid var(--border-default, #e2e8f0)",
            fontSize: "0.6875rem",
            fontWeight: 500,
            color: "var(--color-slate-700, #334155)",
          }}
        >
          <ShieldCheck size={13} style={{ color: "#059669" }} />
          WHO GDP Validated
        </div>
      </div>
    </div>
  );
}

