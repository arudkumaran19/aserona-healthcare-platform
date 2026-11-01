import React from "react";
import { Check, Clock, Truck, ShieldCheck, CheckCircle2 } from "lucide-react";

export type TransferLifecycleStage =
  | "Draft"
  | "Requested"
  | "Approved"
  | "Reserved"
  | "InTransit"
  | "Delivered"
  | "Stocked";

const STAGES: { key: TransferLifecycleStage; label: string }[] = [
  { key: "Draft", label: "Protocol Drafted" },
  { key: "Requested", label: "Transfer Requested" },
  { key: "Approved", label: "Dual-Signed" },
  { key: "Reserved", label: "Buffer Reserved" },
  { key: "InTransit", label: "In Active Transit" },
  { key: "Delivered", label: "Dock Received" },
  { key: "Stocked", label: "Verified & Stocked" },
];

interface LifecycleStepperProps {
  currentStatus: string;
}

export function LifecycleStepper({ currentStatus }: LifecycleStepperProps) {
  // Normalize status string to match stages
  const statusLower = currentStatus.toLowerCase();
  let currentIndex = 0;

  if (statusLower.includes("stock") || statusLower.includes("complete")) {
    currentIndex = 6;
  } else if (statusLower.includes("deliver") || statusLower.includes("arrive")) {
    currentIndex = 5;
  } else if (statusLower.includes("transit")) {
    currentIndex = 4;
  } else if (statusLower.includes("reserve")) {
    currentIndex = 3;
  } else if (statusLower.includes("approve")) {
    currentIndex = 2;
  } else if (statusLower.includes("request")) {
    currentIndex = 1;
  } else {
    currentIndex = 0;
  }

  return (
    <div
      role="region"
      aria-label="GS1 Inter-Facility Lifecycle Stepper"
      style={{
        background: "var(--color-slate-50, #f8fafc)",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderRadius: "12px",
        padding: "16px 20px",
        marginBottom: "20px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "14px",
        }}
      >
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "var(--color-slate-500, #64748b)",
          }}
        >
          GS1 EPCIS 2.0 Chain-of-Custody Lifecycle
        </span>
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            color: "var(--brand, #0f766e)",
          }}
        >
          Stage {currentIndex + 1} of {STAGES.length}: {STAGES[currentIndex].label}
        </span>
      </div>

      {/* Stepper Visual Nodes */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          position: "relative",
          width: "100%",
        }}
      >
        {STAGES.map((s, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const isUpcoming = idx > currentIndex;

          return (
            <React.Fragment key={s.key}>
              {/* Step Node */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  position: "relative",
                  zIndex: 2,
                  flex: "0 0 auto",
                }}
              >
                <div
                  style={{
                    width: isCurrent ? "28px" : "22px",
                    height: isCurrent ? "28px" : "22px",
                    borderRadius: "50%",
                    background: isCompleted
                      ? "var(--color-success-600, #16a34a)"
                      : isCurrent
                      ? "var(--brand, #0f766e)"
                      : "#ffffff",
                    border: isCompleted
                      ? "2px solid var(--color-success-600, #16a34a)"
                      : isCurrent
                      ? "3px solid #99f6e4"
                      : "2px solid var(--border-default, #cbd5e1)",
                    color: isCompleted || isCurrent ? "#ffffff" : "#94a3b8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.6875rem",
                    fontWeight: 700,
                    boxShadow: isCurrent ? "0 0 0 4px rgba(15, 118, 110, 0.15)" : "none",
                    transition: "all 200ms ease",
                  }}
                  title={s.label}
                >
                  {isCompleted ? <Check size={12} strokeWidth={3} /> : idx + 1}
                </div>

                <span
                  style={{
                    fontSize: "0.6875rem",
                    fontWeight: isCurrent ? 600 : 500,
                    color: isCurrent
                      ? "var(--color-slate-900, #0f172a)"
                      : isCompleted
                      ? "var(--color-slate-700, #334155)"
                      : "#94a3b8",
                    marginTop: "6px",
                    textAlign: "center",
                    whiteSpace: "nowrap",
                  }}
                >
                  {s.label}
                </span>
              </div>

              {/* Connecting Bar */}
              {idx < STAGES.length - 1 && (
                <div
                  style={{
                    flex: 1,
                    height: "3px",
                    background: idx < currentIndex ? "var(--color-success-500, #22c55e)" : "var(--border-default, #e2e8f0)",
                    margin: "-18px 4px 0 4px",
                    zIndex: 1,
                    borderRadius: "2px",
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

