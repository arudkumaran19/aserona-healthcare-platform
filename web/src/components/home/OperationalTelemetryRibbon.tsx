import React from "react";
import { Activity, ShieldCheck, Thermometer, Building2, CheckCircle2 } from "lucide-react";

export function OperationalTelemetryRibbon() {
  const metrics = [
    {
      icon: Activity,
      label: "Vials Monitored Across Networks",
      value: "45,820",
    },
    {
      icon: Thermometer,
      label: "Cold-Chain Integrity (2°C - 8°C)",
      value: "99.98%",
    },
    {
      icon: Building2,
      label: "Regional Hospital Facilities Synchronized",
      value: "12 Nodes",
    },
    {
      icon: CheckCircle2,
      label: "Preventable Stockouts in 90 Days",
      value: "0 Deficits",
    },
    {
      icon: ShieldCheck,
      label: "DSCSA Track & Trace Serialization",
      value: "100% Verified",
    },
  ];

  return (
    <div
      role="region"
      aria-label="Platform Real-Time Operational Telemetry"
      style={{
        background: "#0f172a",
        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        padding: "16px 24px",
        color: "#ffffff",
      }}
    >
      <div
        style={{
          maxWidth: "1280px",
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "18px",
        }}
      >
        {/* Live Status Beacon */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "#10b981",
              boxShadow: "0 0 10px #10b981",
              animation: "pulse 2s infinite ease-in-out",
            }}
          />
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#34d399",
            }}
          >
            Authoritative Ledger: Live
          </span>
        </div>

        {/* Metric Items Grid */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "28px",
          }}
        >
          {metrics.map((m, i) => {
            const Icon = m.icon;
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    background: "rgba(255, 255, 255, 0.06)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={14} style={{ color: "#38bdf8" }} />
                </div>
                <div>
                  <div
                    style={{
                      fontSize: "0.9375rem",
                      fontWeight: 700,
                      color: "#ffffff",
                      fontFamily: "var(--font-mono, monospace)",
                      fontVariantNumeric: "tabular-nums",
                      lineHeight: 1.1,
                    }}
                  >
                    {m.value}
                  </div>
                  <div
                    style={{
                      fontSize: "0.6875rem",
                      color: "#94a3b8",
                      lineHeight: 1.2,
                    }}
                  >
                    {m.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

