import React from "react";
import { Activity, ShieldCheck, Thermometer, Building2, CheckCircle2 } from "lucide-react";

export function OperationalTelemetryRibbon() {
  const metrics = [
    {
      icon: Activity,
      label: "Vials Monitored Across Networks",
      value: "45,820",
      change: "+3.2% vs last cycle",
      renderSparkline: () => (
        <svg width="48" height="20" viewBox="0 0 48 20" fill="none" aria-hidden="true">
          <path
            d="M2 14 L10 12 L18 15 L26 8 L34 10 L42 4 L46 6"
            stroke="#14b8a6"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="46" cy="6" r="2" fill="#2dd4bf" />
        </svg>
      ),
    },
    {
      icon: Thermometer,
      label: "Cold-Chain Integrity (2°C - 8°C)",
      value: "99.98%",
      change: "±0.04°C drift tolerance",
      renderSparkline: () => (
        <svg width="48" height="20" viewBox="0 0 48 20" fill="none" aria-hidden="true">
          {/* Safe corridor band */}
          <rect x="0" y="4" width="48" height="12" fill="rgba(20, 184, 166, 0.12)" rx="2" />
          <path
            d="M2 10 Q12 7, 24 10 T46 10"
            stroke="#10b981"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="46" cy="10" r="2" fill="#10b981" />
        </svg>
      ),
    },
    {
      icon: Building2,
      label: "Regional Hospital Facilities Synchronized",
      value: "12 Nodes",
      change: "All provincial hubs online",
      renderSparkline: () => (
        <svg width="48" height="20" viewBox="0 0 48 20" fill="none" aria-hidden="true">
          <rect x="4" y="8" width="4" height="10" rx="1" fill="#0d9488" />
          <rect x="12" y="5" width="4" height="13" rx="1" fill="#0d9488" />
          <rect x="20" y="7" width="4" height="11" rx="1" fill="#0d9488" />
          <rect x="28" y="4" width="4" height="14" rx="1" fill="#0d9488" />
          <rect x="36" y="6" width="4" height="12" rx="1" fill="#14b8a6" />
          <rect x="44" y="3" width="3" height="15" rx="1" fill="#2dd4bf" />
        </svg>
      ),
    },
    {
      icon: CheckCircle2,
      label: "Preventable Stockouts in 90 Days",
      value: "0 Deficits",
      change: "100% service continuity",
      renderSparkline: () => (
        <svg width="48" height="20" viewBox="0 0 48 20" fill="none" aria-hidden="true">
          <line x1="2" y1="10" x2="42" y2="10" stroke="#10b981" strokeWidth="2" strokeDasharray="3 2" />
          <circle cx="44" cy="10" r="3" fill="#10b981" />
        </svg>
      ),
    },
    {
      icon: ShieldCheck,
      label: "DSCSA Track & Trace Serialization",
      value: "100% Verified",
      change: "GS1 EPCIS 2.0 cryptographic",
      renderSparkline: () => (
        <svg width="48" height="20" viewBox="0 0 48 20" fill="none" aria-hidden="true">
          <path
            d="M4 10 L10 5 L18 15 L26 5 L34 15 L40 8 L46 10"
            stroke="#0ea5e9"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="46" cy="10" r="2" fill="#38bdf8" />
        </svg>
      ),
    },
  ];

  return (
    <div
      role="region"
      aria-label="Platform Real-Time Operational Telemetry"
      style={{
        background: "#0c1524",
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
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "#10b981",
              boxShadow: "0 0 8px #10b981",
              animation: "pulse 2s infinite ease-in-out",
            }}
          />
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#34d399",
            }}
          >
            Authoritative Ledger: Live
          </span>
          <span
            style={{
              fontSize: "0.6875rem",
              color: "#64748b",
              background: "rgba(255, 255, 255, 0.06)",
              padding: "2px 6px",
              borderRadius: "4px",
            }}
          >
            Stream Ingesting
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
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "32px",
                    height: "32px",
                    borderRadius: "6px",
                    background: "rgba(255, 255, 255, 0.05)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    color: "#2dd4bf",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} />
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                    <span
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "1.0625rem",
                        fontWeight: 700,
                        color: "#ffffff",
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {m.value}
                    </span>
                    {m.renderSparkline()}
                  </div>
                  <div
                    style={{
                      fontSize: "0.6875rem",
                      color: "#94a3b8",
                      lineHeight: 1.2,
                      marginTop: "2px",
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
