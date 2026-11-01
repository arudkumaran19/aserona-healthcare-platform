import React from "react";

interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

/** Base geometry-matching shimmer block with 1.8s gradient sweep */
export function SkeletonBlock({
  className = "",
  style,
  width,
  height,
  borderRadius = "6px",
}: SkeletonProps & { width?: string | number; height?: string | number; borderRadius?: string }) {
  return (
    <div
      className={`skeleton-shimmer ${className}`}
      style={{
        width: width ?? "100%",
        height: height ?? "16px",
        borderRadius,
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

/** Table skeleton matching data table layout: eliminates Cumulative Layout Shift */
export function TableSkeleton({
  rows = 5,
  columns = 5,
  hasCheckbox = true,
}: {
  rows?: number;
  columns?: number;
  hasCheckbox?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading authoritative dataset"
      style={{
        width: "100%",
        background: "var(--bg-surface, #ffffff)",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderRadius: "8px",
        overflow: "hidden",
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "12px 16px",
          background: "var(--color-slate-50, #f8fafc)",
          borderBottom: "1px solid var(--border-default, #e2e8f0)",
        }}
      >
        {hasCheckbox && <SkeletonBlock width={16} height={16} borderRadius="4px" />}
        {Array.from({ length: columns }).map((_, i) => (
          <SkeletonBlock
            key={`th-${i}`}
            width={i === 0 ? "28%" : `${Math.floor(65 / columns)}%`}
            height={14}
          />
        ))}
      </div>

      {/* Content Rows */}
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div
          key={`tr-${rIdx}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "14px 16px",
            borderBottom: rIdx < rows - 1 ? "1px solid var(--border-subtle, #f1f5f9)" : "none",
          }}
        >
          {hasCheckbox && <SkeletonBlock width={16} height={16} borderRadius="4px" />}
          {Array.from({ length: columns }).map((_, cIdx) => (
            <SkeletonBlock
              key={`td-${rIdx}-${cIdx}`}
              width={cIdx === 0 ? "30%" : `${Math.floor(62 / columns)}%`}
              height={14}
            />
          ))}
        </div>
      ))}
      <span className="sr-only">Loading records...</span>
    </div>
  );
}

/** Bento card skeleton matching executive KPI metric tiles */
export function BentoMetricSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading operational metric"
      className={className}
      style={{
        background: "var(--bg-surface, #ffffff)",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderRadius: "12px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        boxShadow: "var(--shadow-micro, 0 1px 2px rgba(15,23,42,0.04))",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <SkeletonBlock width="45%" height={13} />
        <SkeletonBlock width={28} height={28} borderRadius="8px" />
      </div>

      <SkeletonBlock width="65%" height={32} borderRadius="6px" />

      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "4px" }}>
        <SkeletonBlock width="30%" height={12} />
        <SkeletonBlock width="40%" height={12} />
      </div>
      <span className="sr-only">Loading metric...</span>
    </div>
  );
}

/** Chart skeleton matching time-series burn rate & demand curves */
export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading analytical visualization"
      style={{
        background: "var(--bg-surface, #ffffff)",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderRadius: "12px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <SkeletonBlock width="35%" height={16} />
        <div style={{ display: "flex", gap: "8px" }}>
          <SkeletonBlock width={60} height={24} borderRadius="6px" />
          <SkeletonBlock width={60} height={24} borderRadius="6px" />
        </div>
      </div>

      <div
        style={{
          height: `${height}px`,
          display: "flex",
          alignItems: "flex-end",
          gap: "12px",
          padding: "16px 8px 0 8px",
          borderBottom: "1px solid var(--border-default, #e2e8f0)",
        }}
      >
        {[40, 65, 30, 85, 55, 90, 70, 45, 80, 60].map((h, i) => (
          <div
            key={i}
            className="skeleton-shimmer"
            style={{
              flex: 1,
              height: `${h}%`,
              borderRadius: "4px 4px 0 0",
            }}
          />
        ))}
      </div>
      <span className="sr-only">Loading chart visualization...</span>
    </div>
  );
}

