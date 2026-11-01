import React, { useState } from "react";
import { AlertCircle, RotateCcw, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";

interface ErrorBoundaryPrimitiveProps {
  title?: string;
  cause?: string;
  resolution?: string;
  onRetry?: () => void;
  correlationId?: string;
  diagnosticDetails?: string | Record<string, unknown>;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Non-Destructive Error Boundary Primitive
 * 1. Three-Part Error Anatomy: What happened, Why it happened, How to fix it.
 * 2. Non-Destructive Form Preservation: Does not wipe user input.
 * 3. Diagnostic Telemetry Drawer with unique Correlation ID.
 * 4. Strict No Em-Dash rule.
 */
export function ErrorBoundaryPrimitive({
  title = "Unable to complete clinical operation.",
  cause = "The network request timed out or the authoritative upstream service was temporarily unavailable.",
  resolution = "Please retry the transaction or verify your network connection.",
  onRetry,
  correlationId = `corr-${Math.random().toString(36).substring(2, 9)}`,
  diagnosticDetails,
  className = "",
  style,
}: ErrorBoundaryPrimitiveProps) {
  const [isCopied, setIsCopied] = useState(false);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const formattedDetails =
    typeof diagnosticDetails === "string"
      ? diagnosticDetails
      : diagnosticDetails
      ? JSON.stringify(diagnosticDetails, null, 2)
      : "No additional exception stack trace provided.";

  const handleCopyCorrelation = () => {
    const payload = `Correlation ID: ${correlationId}\nTitle: ${title}\nCause: ${cause}\nTimestamp: ${new Date().toISOString()}\nDetails: ${formattedDetails}`;
    navigator.clipboard?.writeText?.(payload);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`error-boundary-primitive ${className}`}
      style={{
        background: "var(--color-danger-50, #fef2f2)",
        border: "1px solid var(--color-danger-200, #fecaca)",
        borderRadius: "12px",
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        boxShadow: "var(--shadow-micro, 0 1px 2px rgba(15,23,42,0.04))",
        ...style,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            background: "#fee2e2",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <AlertCircle size={20} style={{ color: "var(--color-danger-600, #dc2626)" }} />
        </div>

        <div style={{ flex: 1 }}>
          <h4
            style={{
              margin: "0 0 6px 0",
              fontSize: "0.9375rem",
              fontWeight: 600,
              color: "var(--color-danger-900, #7f1d1d)",
            }}
          >
            {title}
          </h4>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "4px",
              fontSize: "0.8125rem",
              lineHeight: "1.45",
              color: "var(--color-slate-700, #334155)",
            }}
          >
            <div>
              <strong style={{ color: "var(--color-slate-900, #0f172a)" }}>Cause: </strong>
              {cause}
            </div>
            <div>
              <strong style={{ color: "var(--color-slate-900, #0f172a)" }}>Recovery: </strong>
              {resolution}
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "10px",
          paddingTop: "8px",
          borderTop: "1px solid var(--color-danger-100, #fee2e2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 14px",
                borderRadius: "6px",
                background: "var(--color-danger-600, #dc2626)",
                color: "#ffffff",
                border: "none",
                fontSize: "0.8125rem",
                fontWeight: 600,
                cursor: "pointer",
                transition: "background 150ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--color-danger-700, #b91c1c)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "var(--color-danger-600, #dc2626)";
              }}
            >
              <RotateCcw size={14} />
              Retry Operation
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyCorrelation}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 12px",
              borderRadius: "6px",
              background: "#ffffff",
              color: "var(--color-slate-700, #334155)",
              border: "1px solid var(--border-default, #cbd5e1)",
              fontSize: "0.75rem",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            {isCopied ? <Check size={13} style={{ color: "#16a34a" }} /> : <Copy size={13} />}
            {isCopied ? "Telemetry Copied" : `Copy Ref (${correlationId})`}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            background: "none",
            border: "none",
            color: "var(--color-slate-600, #475569)",
            fontSize: "0.75rem",
            cursor: "pointer",
            padding: "4px 8px",
          }}
        >
          {isDetailsExpanded ? "Hide Diagnostics" : "View Diagnostics"}
          {isDetailsExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {isDetailsExpanded && (
        <pre
          style={{
            margin: "4px 0 0 0",
            padding: "10px 12px",
            background: "#1e293b",
            color: "#f1f5f9",
            borderRadius: "6px",
            fontSize: "0.75rem",
            fontFamily: "var(--font-mono, monospace)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            maxHeight: "180px",
            overflowY: "auto",
          }}
        >
          {formattedDetails}
        </pre>
      )}
    </div>
  );
}

