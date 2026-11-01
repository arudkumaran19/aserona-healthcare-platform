import React, { type ReactNode } from "react";
import { FolderOpen } from "lucide-react";

export interface EmptyStateProps {
  label?: string;
  title?: string;
  hint?: string;
  description?: string;
  message?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({
  label,
  title,
  hint,
  description,
  message,
  icon,
  action,
}: EmptyStateProps) {
  const displayTitle = title ?? label ?? "Nothing to show.";
  const displayHint = description ?? hint ?? message;
  return (
    <div
      className="state state--empty"
      role="status"
      style={{
        padding: "36px 20px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        background: "var(--bg-surface, #ffffff)",
        borderRadius: "10px",
        border: "1px dashed var(--border-default, #cbd5e1)",
        minHeight: "200px",
      }}
    >
      <div
        className="state__icon"
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "10px",
          background: "var(--color-slate-100, #f1f5f9)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "12px",
          color: "var(--color-slate-500, #64748b)",
        }}
      >
        {icon ?? <FolderOpen size={22} />}
      </div>
      <p
        className="state__title"
        style={{
          margin: "0 0 6px 0",
          fontSize: "0.9375rem",
          fontWeight: 600,
          color: "var(--color-slate-900, #0f172a)",
        }}
      >
        {displayTitle}
      </p>
      {displayHint && (
        <p
          className="state__message"
          style={{
            margin: "0 0 16px 0",
            fontSize: "0.8125rem",
            color: "var(--color-slate-600, #475569)",
            maxWidth: "420px",
            lineHeight: 1.45,
          }}
        >
          {displayHint}
        </p>
      )}
      {action}
    </div>
  );
}

export default EmptyState;
