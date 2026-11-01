import React from "react";
import { LucideIcon, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { GuidedTooltip } from "./GuidedTooltip";

export type TrendDirection = "up" | "down" | "neutral";

interface BentoCardPrimitiveProps {
  title: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  trend?: {
    direction: TrendDirection;
    label: string;
    isPositive?: boolean;
  };
  badge?: {
    label: string;
    variant?: "optimal" | "warning" | "critical" | "staged" | "neutral";
  };
  tooltip?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function BentoCardPrimitive({
  title,
  value,
  subtext,
  icon: IconComponent,
  iconColor = "var(--brand, #0f766e)",
  iconBg = "var(--color-primary-50, #f0fdfa)",
  trend,
  badge,
  tooltip,
  className = "",
  style,
}: BentoCardPrimitiveProps) {
  const badgeVariantStyles: Record<string, { bg: string; border: string; text: string }> = {
    optimal: {
      bg: "var(--status-optimal-bg, #ecfdf5)",
      border: "var(--status-optimal-border, #a7f3d0)",
      text: "var(--status-optimal-text, #059669)",
    },
    warning: {
      bg: "var(--status-warning-bg, #fffbeb)",
      border: "var(--status-warning-border, #fde68a)",
      text: "var(--status-warning-text, #d97706)",
    },
    critical: {
      bg: "var(--status-critical-bg, #fff1f2)",
      border: "var(--status-critical-border, #fecdd3)",
      text: "var(--status-critical-text, #e11d48)",
    },
    staged: {
      bg: "var(--status-staged-bg, #eef2ff)",
      border: "var(--status-staged-border, #c7d2fe)",
      text: "var(--status-staged-text, #4f46e5)",
    },
    neutral: {
      bg: "var(--color-slate-100, #f1f5f9)",
      border: "var(--border-default, #e2e8f0)",
      text: "var(--color-slate-700, #334155)",
    },
  };

  const currentBadgeStyle = badge ? badgeVariantStyles[badge.variant || "neutral"] : null;

  return (
    <div
      role="region"
      aria-label={title}
      className={`bento-card-primitive ${className}`}
      style={{
        background: "var(--bg-surface, #ffffff)",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderRadius: "12px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: "var(--shadow-micro, 0 1px 2px rgba(15,23,42,0.04))",
        position: "relative",
        transition: "transform 150ms ease, box-shadow 150ms ease",
        ...style,
      }}
    >
      <div>
        {/* Header: Title + Icon + Tooltip */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span
              style={{
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: "var(--color-slate-600, #475569)",
              }}
            >
              {title}
            </span>
            {tooltip && (
              <GuidedTooltip title={title} content={tooltip} placement="top">
                <span
                  style={{
                    color: "var(--color-slate-400, #94a3b8)",
                    cursor: "help",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>ⓘ</span>
                </span>
              </GuidedTooltip>
            )}
          </div>

          {IconComponent && (
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: iconBg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <IconComponent size={16} style={{ color: iconColor }} aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Primary Metric Value */}
        <div
          style={{
            fontSize: "1.875rem",
            fontWeight: 700,
            color: "var(--color-slate-900, #0f172a)",
            fontFamily: "var(--font-mono, monospace)",
            fontVariantNumeric: "tabular-nums",
            letterSpacing: "-0.02em",
            lineHeight: 1.15,
            marginBottom: "8px",
          }}
        >
          {value}
        </div>
      </div>

      {/* Footer: Trend + Subtext + Badge */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "8px",
          marginTop: "6px",
          paddingTop: "10px",
          borderTop: "1px solid var(--border-subtle, #f8fafc)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {trend && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "3px",
                fontSize: "0.75rem",
                fontWeight: 600,
                color:
                  trend.isPositive ?? trend.direction === "up"
                    ? "var(--color-success-600, #16a34a)"
                    : trend.direction === "down"
                    ? "var(--color-danger-600, #dc2626)"
                    : "var(--color-slate-500, #64748b)",
              }}
            >
              {trend.direction === "up" ? (
                <TrendingUp size={12} />
              ) : trend.direction === "down" ? (
                <TrendingDown size={12} />
              ) : (
                <Minus size={12} />
              )}
              {trend.label}
            </span>
          )}

          {subtext && (
            <span
              style={{
                fontSize: "0.75rem",
                color: "var(--color-slate-500, #64748b)",
              }}
            >
              {subtext}
            </span>
          )}
        </div>

        {badge && currentBadgeStyle && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "2px 8px",
              borderRadius: "12px",
              background: currentBadgeStyle.bg,
              border: `1px solid ${currentBadgeStyle.border}`,
              fontSize: "0.6875rem",
              fontWeight: 600,
              color: currentBadgeStyle.text,
            }}
          >
            {badge.label}
          </span>
        )}
      </div>
    </div>
  );
}

export interface BentoTileProps {
  children: React.ReactNode;
  colSpan?: number;
  accentColor?: string;
  style?: React.CSSProperties;
  className?: string;
}

export function BentoTile({ children, colSpan = 4, accentColor, style, className = "" }: BentoTileProps) {
  return (
    <div
      className={`bento-tile ${className}`}
      style={{
        gridColumn: `span ${colSpan}`,
        background: "var(--surface-card, rgba(255, 255, 255, 0.95))",
        backdropFilter: "blur(12px)",
        borderRadius: 14,
        border: "var(--border-hairline, 1px solid var(--border-default, #e2e8f0))",
        padding: "20px 22px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: "var(--shadow-micro, 0 1px 3px rgba(15, 23, 42, 0.04))",
        position: "relative",
        overflow: "hidden",
        borderTop: accentColor ? `3px solid ${accentColor}` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function BentoSkeleton({ colSpan = 4, height = 240 }: { colSpan?: number; height?: number }) {
  return (
    <div
      style={{
        gridColumn: `span ${colSpan}`,
        height,
        background: "#ffffff",
        borderRadius: 14,
        border: "1px solid #e2e8f0",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ height: 14, width: "35%", background: "#f1f5f9", borderRadius: 4, animation: "pulse 1.5s infinite" }} />
      <div style={{ height: 32, width: "25%", background: "#e2e8f0", borderRadius: 6, animation: "pulse 1.5s infinite" }} />
      <div style={{ flex: 1, background: "#f8fafc", borderRadius: 8, animation: "pulse 1.5s infinite" }} />
    </div>
  );
}
