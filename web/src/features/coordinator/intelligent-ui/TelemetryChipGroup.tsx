import React from "react";
import { Package, Truck, Thermometer, ShieldCheck, CheckCircle2, Lock } from "lucide-react";

export interface TelemetryChipGroupProps {
  units?: number | string;
  distanceKm?: number | string;
  temperatureC?: number | string;
  complianceStandard?: string;
  className?: string;
}

export function TelemetryChipGroup({
  units,
  distanceKm,
  temperatureC,
  complianceStandard = "21 CFR Part 11",
  className = "",
}: TelemetryChipGroupProps) {
  return (
    <div
      role="group"
      aria-label="Clinical Telemetry Micro-Badges"
      className={`flex flex-wrap items-center gap-2 text-xs font-mono my-2 ${className}`}
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", margin: "8px 0" }}
    >
      {units !== undefined && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 9px",
            borderRadius: "6px",
            background: "#f0fdfa",
            border: "1px solid #ccfbf1",
            color: "#0f766e",
            fontWeight: 600,
            fontSize: "0.75rem",
          }}
        >
          <Package size={13} color="#0f766e" />
          <span className="tabular-nums font-tabular">{units} Units</span>
        </span>
      )}

      {distanceKm !== undefined && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 9px",
            borderRadius: "6px",
            background: "#f0f9ff",
            border: "1px solid #bae6fd",
            color: "#0369a1",
            fontWeight: 600,
            fontSize: "0.75rem",
          }}
        >
          <Truck size={13} color="#0284c7" />
          <span className="tabular-nums font-tabular">{distanceKm} km</span>
        </span>
      )}

      {temperatureC !== undefined && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 9px",
            borderRadius: "6px",
            background: "#ecfdf5",
            border: "1px solid #a7f3d0",
            color: "#047857",
            fontWeight: 600,
            fontSize: "0.75rem",
          }}
        >
          <Thermometer size={13} color="#059669" />
          <span className="tabular-nums font-tabular">{temperatureC}°C Nominal</span>
        </span>
      )}

      {complianceStandard && (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 9px",
            borderRadius: "6px",
            background: "#faf5ff",
            border: "1px solid #e9d5ff",
            color: "#7e22ce",
            fontWeight: 600,
            fontSize: "0.75rem",
          }}
        >
          <ShieldCheck size={13} color="#9333ea" />
          <span>{complianceStandard}</span>
        </span>
      )}
    </div>
  );
}

export interface VisualDiffBadgeProps {
  baselineStock: number;
  proposedStock: number;
  label?: string;
}

export function VisualDiffBadge({ baselineStock, proposedStock, label = "Stock Shift" }: VisualDiffBadgeProps) {
  const diff = proposedStock - baselineStock;
  const isPositive = diff >= 0;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "4px 10px",
        borderRadius: "6px",
        background: isPositive ? "#ecfdf5" : "#fff1f2",
        border: `1px solid ${isPositive ? "#a7f3d0" : "#fecdd3"}`,
        fontSize: "0.75rem",
        fontWeight: 600,
        color: isPositive ? "#065f46" : "#9f1239",
      }}
    >
      <span>{label}:</span>
      <span className="tabular-nums font-tabular">
        {baselineStock} → {proposedStock} ({isPositive ? `+${diff}` : `${diff}`})
      </span>
    </div>
  );
}

export interface CryptographicHmacRibbonProps {
  sha256Hash: string;
  isVerified?: boolean;
}

export function CryptographicHmacRibbon({ sha256Hash, isVerified = true }: CryptographicHmacRibbonProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "6px 12px",
        borderRadius: "6px",
        background: "#0f172a",
        border: "1px solid #334155",
        color: "#f8fafc",
        fontSize: "0.7rem",
        fontFamily: "var(--font-mono, monospace)",
        marginTop: "8px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <Lock size={12} color="#2dd4bf" />
        <span style={{ color: "#94a3b8" }}>HMAC SHA-256:</span>
        <span style={{ color: "#5eead4" }}>{sha256Hash.slice(0, 16)}...</span>
      </div>
      {isVerified && (
        <span style={{ display: "flex", alignItems: "center", gap: "4px", color: "#34d399", fontWeight: 700 }}>
          <CheckCircle2 size={12} />
          GxP Seal
        </span>
      )}
    </div>
  );
}

