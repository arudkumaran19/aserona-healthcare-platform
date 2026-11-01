import React from "react";
import { CheckCircle2, SearchX, PlusCircle, LucideIcon } from "lucide-react";

export type EmptyStateArchetype = "zero-data" | "filtered-zero" | "clean-compliance";

interface EmptyStatePrimitiveProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  archetype?: EmptyStateArchetype;
  customIcon?: LucideIcon;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Stripe Call-and-Response Empty State Primitive
 * Standards:
 * 1. Factual title ending with a period.
 * 2. Active explanation under 14 words.
 * 3. Direct-match action button.
 * 4. Strict No Em-Dash rule in all copy.
 */
export function EmptyStatePrimitive({
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  archetype = "zero-data",
  customIcon,
  className = "",
  style,
}: EmptyStatePrimitiveProps) {
  // Select icon based on archetype
  let IconComponent = customIcon;
  let iconColor = "var(--color-primary-600, #0d9488)";
  let iconBg = "var(--color-primary-50, #f0fdfa)";

  if (!IconComponent) {
    if (archetype === "clean-compliance") {
      IconComponent = CheckCircle2;
      iconColor = "var(--color-success-600, #16a34a)";
      iconBg = "var(--color-success-50, #f0fdf4)";
    } else if (archetype === "filtered-zero") {
      IconComponent = SearchX;
      iconColor = "var(--color-slate-500, #64748b)";
      iconBg = "var(--color-slate-100, #f1f5f9)";
    } else {
      IconComponent = PlusCircle;
      iconColor = "var(--color-primary-600, #0d9488)";
      iconBg = "var(--color-primary-50, #f0fdfa)";
    }
  }

  return (
    <div
      role="region"
      aria-label={title}
      className={`empty-state-primitive ${className}`}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "48px 24px",
        background: "var(--bg-surface, #ffffff)",
        border: "1px dashed var(--border-default, #cbd5e1)",
        borderRadius: "12px",
        minHeight: "260px",
        ...style,
      }}
    >
      <div
        style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          background: iconBg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "16px",
        }}
      >
        <IconComponent size={24} style={{ color: iconColor }} aria-hidden="true" />
      </div>

      <h3
        style={{
          margin: "0 0 8px 0",
          fontSize: "1rem",
          fontWeight: 600,
          color: "var(--text-primary, #0f172a)",
          letterSpacing: "-0.01em",
        }}
      >
        {title}
      </h3>

      <p
        style={{
          margin: "0 0 20px 0",
          fontSize: "0.875rem",
          lineHeight: "1.4",
          color: "var(--text-secondary, #475569)",
          maxWidth: "420px",
        }}
      >
        {description}
      </p>

      {(actionLabel || secondaryActionLabel) && (
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 16px",
                borderRadius: "6px",
                background: "var(--brand, #0f766e)",
                color: "#ffffff",
                border: "none",
                fontSize: "0.8125rem",
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "var(--shadow-micro, 0 1px 2px rgba(15,23,42,0.04))",
                transition: "background 150ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--brand-dark, #115e59)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "var(--brand, #0f766e)";
              }}
            >
              {actionLabel}
            </button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 14px",
                borderRadius: "6px",
                background: "transparent",
                color: "var(--color-slate-700, #334155)",
                border: "1px solid var(--border-default, #cbd5e1)",
                fontSize: "0.8125rem",
                fontWeight: 500,
                cursor: "pointer",
                transition: "background 150ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--color-slate-100, #f1f5f9)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

