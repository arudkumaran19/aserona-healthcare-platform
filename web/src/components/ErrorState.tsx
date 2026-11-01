import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

export function ErrorState({
  message,
  title = "Something went wrong",
  onRetry,
}: {
  message: string;
  title?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="state state--error"
      role="alert"
      style={{
        padding: "20px 24px",
        borderRadius: "10px",
        background: "var(--color-danger-50, #fef2f2)",
        border: "1px solid var(--color-danger-200, #fecaca)",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
        <span
          className="state__icon"
          aria-hidden="true"
          style={{ color: "var(--color-danger-600, #dc2626)", marginTop: "2px" }}
        >
          <AlertCircle size={20} />
        </span>
        <div>
          <p
            className="state__title"
            style={{
              margin: "0 0 4px 0",
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "var(--color-danger-900, #7f1d1d)",
            }}
          >
            {title}
          </p>
          <p
            className="state__message"
            style={{
              margin: 0,
              fontSize: "0.8125rem",
              color: "var(--color-slate-700, #334155)",
              lineHeight: 1.4,
            }}
          >
            {message}
          </p>
        </div>
      </div>
      {onRetry && (
        <div style={{ marginTop: "6px" }}>
          <button
            type="button"
            onClick={onRetry}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              borderRadius: "6px",
              background: "var(--color-danger-600, #dc2626)",
              color: "#ffffff",
              border: "none",
              fontSize: "0.75rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

export default ErrorState;
