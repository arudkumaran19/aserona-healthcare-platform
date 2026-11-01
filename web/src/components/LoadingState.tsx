import React from "react";
import { SkeletonBlock } from "./ui/SkeletonPrimitive";

export function LoadingState({ label, message }: { label?: string; message?: string }) {
  const text = label ?? message ?? "Loading authoritative records...";
  return (
    <div
      className="state state--loading"
      role="status"
      aria-live="polite"
      style={{
        padding: "24px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        background: "var(--bg-surface, #ffffff)",
        borderRadius: "10px",
        border: "1px solid var(--border-default, #e2e8f0)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <SkeletonBlock width={18} height={18} borderRadius="50%" />
        <span style={{ fontSize: "0.8125rem", color: "var(--color-slate-600, #475569)", fontWeight: 500 }}>
          {text}
        </span>
      </div>
      <SkeletonBlock width="80%" height={12} />
      <SkeletonBlock width="60%" height={12} />
    </div>
  );
}

export default LoadingState;
