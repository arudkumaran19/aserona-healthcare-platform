import React from "react";
import { Thermometer, ShieldCheck, AlertTriangle } from "lucide-react";

export interface ThermalCorridorWidgetProps {
  currentTemp?: number;
  minSafeTemp?: number;
  maxSafeTemp?: number;
  mktTemp?: number;
  isExcursion?: boolean;
  className?: string;
}

export function ThermalCorridorWidget({
  currentTemp = 3.8,
  minSafeTemp = 2.0,
  maxSafeTemp = 8.0,
  mktTemp = 4.1,
  isExcursion = false,
  className = "",
}: ThermalCorridorWidgetProps) {
  const isOptimal = currentTemp >= minSafeTemp && currentTemp <= maxSafeTemp && !isExcursion;

  return (
    <div
      role="region"
      aria-label="Thermal Storage Corridor Telemetry"
      className={`rounded-xl border p-4 bg-white shadow-sm ${className}`}
      style={{
        border: `1px solid ${isOptimal ? "rgba(167, 243, 208, 0.8)" : "rgba(254, 205, 211, 0.8)"}`,
        background: isOptimal ? "linear-gradient(145deg, #ffffff 0%, #f0fdfa 100%)" : "linear-gradient(145deg, #ffffff 0%, #fff1f2 100%)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              background: isOptimal ? "rgba(13, 148, 136, 0.15)" : "rgba(225, 29, 72, 0.15)",
              color: isOptimal ? "#0d9488" : "#e11d48",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Thermometer size={18} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: "0.875rem", fontWeight: 700, color: "#0f172a" }}>
              Cold-Chain Thermal Corridor
            </h4>
            <span style={{ fontSize: "0.6875rem", color: "#64748b" }}>
              Safe Band: {minSafeTemp.toFixed(1)}°C to {maxSafeTemp.toFixed(1)}°C
            </span>
          </div>
        </div>

        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 10px",
            borderRadius: "9999px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: isOptimal ? "#ecfdf5" : "#fff1f2",
            border: `1px solid ${isOptimal ? "#a7f3d0" : "#fecdd3"}`,
            color: isOptimal ? "#059669" : "#e11d48",
          }}
        >
          {isOptimal ? <ShieldCheck size={13} /> : <AlertTriangle size={13} />}
          {isOptimal ? "Compliant Corridor" : "Thermal Excursion Alert"}
        </span>
      </div>

      {/* Metrics Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", margin: "14px 0" }}>
        <div style={{ padding: "10px 12px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
          <span style={{ fontSize: "0.6875rem", color: "#64748b", display: "block", marginBottom: "2px" }}>
            Current Core Sensor
          </span>
          <span
            className="tabular-nums font-tabular"
            style={{ fontSize: "1.25rem", fontWeight: 800, color: isOptimal ? "#0f766e" : "#e11d48" }}
          >
            {currentTemp.toFixed(1)}°C
          </span>
        </div>

        <div style={{ padding: "10px 12px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
          <span style={{ fontSize: "0.6875rem", color: "#64748b", display: "block", marginBottom: "2px" }}>
            Mean Kinetic (MKT)
          </span>
          <span
            className="tabular-nums font-tabular"
            style={{ fontSize: "1.25rem", fontWeight: 800, color: "#334155" }}
          >
            {mktTemp.toFixed(1)}°C
          </span>
        </div>

        <div style={{ padding: "10px 12px", background: "#ffffff", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
          <span style={{ fontSize: "0.6875rem", color: "#64748b", display: "block", marginBottom: "2px" }}>
            Corridor Range
          </span>
          <span
            className="tabular-nums font-tabular"
            style={{ fontSize: "1.25rem", fontWeight: 800, color: "#0284c7" }}
          >
            2 - 8°C
          </span>
        </div>
      </div>

      {/* Corridor Visual Indicator Bar */}
      <div style={{ position: "relative", height: "12px", background: "#f1f5f9", borderRadius: "6px", overflow: "hidden" }}>
        {/* Safe Corridor Zone (20% to 80%) */}
        <div
          style={{
            position: "absolute",
            left: "20%",
            width: "60%",
            height: "100%",
            background: "linear-gradient(90deg, #a7f3d0 0%, #2dd4bf 50%, #a7f3d0 100%)",
            opacity: 0.8,
          }}
          title="Safe Temperature Corridor (2°C to 8°C)"
        />
        {/* Current Reading Marker */}
        <div
          style={{
            position: "absolute",
            left: `${Math.min(95, Math.max(5, (currentTemp / 10) * 100))}%`,
            top: "-2px",
            width: "16px",
            height: "16px",
            borderRadius: "50%",
            background: isOptimal ? "#0d9488" : "#e11d48",
            border: "2px solid #ffffff",
            boxShadow: "0 1px 4px rgba(0, 0, 0, 0.3)",
            transform: "translateX(-50%)",
          }}
          title={`Active Sensor: ${currentTemp.toFixed(1)}°C`}
        />
      </div>
    </div>
  );
}

export default ThermalCorridorWidget;

