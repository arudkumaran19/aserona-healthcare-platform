import React from "react";
import { motion } from "framer-motion";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  breadcrumbs?: React.ReactNode;
  actions?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  description,
  breadcrumbs,
  actions,
  primaryAction,
  secondaryAction,
}: PageHeaderProps) {
  const effectiveSubtitle = subtitle ?? description;
  const hasActions = Boolean(actions || primaryAction || secondaryAction);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "6px",
        marginBottom: "20px",
      }}
    >
      {breadcrumbs && <div style={{ marginBottom: "2px" }}>{breadcrumbs}</div>}

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div>
          {eyebrow && (
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "var(--text-xs, 0.75rem)",
                fontWeight: 600,
                color: "var(--brand-teal, #0f766e)",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                margin: "0 0 3px 0",
              }}
            >
              {eyebrow}
            </p>
          )}
          <h1
            style={{
              fontFamily: "var(--font-sans, -apple-system, BlinkMacSystemFont, sans-serif)",
              fontSize: "1.375rem",
              fontWeight: 700,
              color: "var(--text-primary, #0f172a)",
              margin: 0,
              lineHeight: 1.25,
              letterSpacing: "-0.01em",
            }}
          >
            {title}
          </h1>
          {effectiveSubtitle && (
            <p
              style={{
                fontSize: "var(--text-base, 0.875rem)",
                color: "var(--text-secondary, #475569)",
                margin: "4px 0 0 0",
                lineHeight: 1.4,
              }}
            >
              {effectiveSubtitle}
            </p>
          )}
        </div>

        {hasActions && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            {secondaryAction}
            {primaryAction}
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── KPI card ──────────────────────────────────────────────────────────────

interface KPICardProps {
  label: string;
  value: string | number;
  context?: string;
  icon: React.ReactNode;
  accent?: string;
  variant?: "default" | "warning" | "danger" | "success";
  trend?: { value: number; label?: string }; // positive = up, negative = down
  compact?: boolean;
}

export function KPICard({ label, value, context, icon, accent = "var(--color-primary-700)", variant = "default", trend, compact }: KPICardProps) {
  const bgMap = {
    default: "#ffffff",
    warning: "var(--color-warning-50)",
    danger:  "var(--color-danger-50)",
    success: "#f0fdf9",
  };
  const borderMap = {
    default: "#e2e8f0",
    warning: "var(--color-warning-200)",
    danger:  "var(--color-danger-200)",
    success: "#a7f3d0",
  };

  const trendColor = trend
    ? trend.value > 0
      ? "#16a34a"
      : trend.value < 0
      ? "#dc2626"
      : "#64748b"
    : null;
  const trendArrow = trend
    ? trend.value > 0
      ? "▲"
      : trend.value < 0
      ? "▼"
      : "-"
    : null;

  return (
    <motion.div
      whileHover={{ y: -2, boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }}
      style={{
        background: bgMap[variant],
        borderTop: `1px solid ${borderMap[variant]}`,
        borderRight: `1px solid ${borderMap[variant]}`,
        borderBottom: `1px solid ${borderMap[variant]}`,
        borderLeft: `3px solid ${accent}`,
        borderRadius: "var(--radius-xl)",
        padding: compact ? "14px 16px" : "18px 20px",
        display: "flex",
        alignItems: "center",
        gap: compact ? 12 : 16,
        boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
        transition: "all 0.18s cubic-bezier(0.16,1,0.3,1)",
        width: "100%",
        boxSizing: "border-box",
        cursor: "default",
      }}
    >
      <div
        aria-hidden="true"
        style={{
          width: compact ? 36 : 44,
          height: compact ? 36 : 44,
          borderRadius: "var(--radius-lg)",
          background: `${accent}16`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          color: accent,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p
          style={{
            fontSize: "0.6875rem",
            fontWeight: 700,
            color: "#64748b",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            margin: 0,
            lineHeight: 1.25,
            whiteSpace: "normal",
          }}
          title={label}
        >
          {label}
        </p>
        <p
          className="tabular-nums"
          style={{
            fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)",
            fontVariantNumeric: "tabular-nums",
            fontSize: compact ? "var(--text-xl, 1.25rem)" : "var(--text-2xl, 1.5rem)",
            fontWeight: 700,
            color: "#0f172a",
            margin: "2px 0 0",
            lineHeight: 1.15,
            letterSpacing: "-0.01em",
          }}
        >
          {value}
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
          {context && (
            <p
              style={{
                fontSize: "0.6875rem",
                color: "#94a3b8",
                margin: 0,
                lineHeight: 1.25,
                whiteSpace: "normal",
              }}
              title={context}
            >
              {context}
            </p>
          )}
          {trend && trendColor && (
            <span
              style={{
                fontSize: "0.6875rem",
                fontWeight: 700,
                color: trendColor,
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
                flexShrink: 0,
              }}
            >
              {trendArrow} {trend.label ?? `${Math.abs(trend.value)}%`}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Skeleton loader ────────────────────────────────────────────────────────

export function SkeletonRow({ cols = 5 }: { cols?: number }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} style={{ padding: "14px 16px" }}>
          <div
            style={{
              height: 14,
              borderRadius: 4,
              background: "#e2e8f0",
              animation: "pulse 1.5s ease-in-out infinite",
              width: i === 0 ? "70%" : i === cols - 1 ? "50%" : "85%",
            }}
          />
        </td>
      ))}
    </tr>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} cols={cols} />
      ))}
    </>
  );
}

