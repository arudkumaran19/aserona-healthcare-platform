import React, { useState, useRef, useId } from "react";
import { HelpCircle, Info } from "lucide-react";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";

interface GuidedTooltipProps {
  content: React.ReactNode;
  title?: string;
  placement?: TooltipPlacement;
  delayMs?: number;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Accessible Guided Tooltip Primitive
 * Standards:
 * 1. 150ms hover micro-delay.
 * 2. Keyboard focus-visible activation with aria-describedby.
 * 3. Directional placement with arrow pointer.
 * 4. Strict No Em-Dash rule in all explanatory text.
 */
export function GuidedTooltip({
  content,
  title,
  placement = "top",
  delayMs = 150,
  children,
  className = "",
  style,
}: GuidedTooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const tooltipId = useId();

  const handleMouseEnter = () => {
    timeoutRef.current = window.setTimeout(() => {
      setIsVisible(true);
    }, delayMs);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsVisible(false);
  };

  const handleFocus = () => {
    setIsVisible(true);
  };

  const handleBlur = () => {
    setIsVisible(false);
  };

  // Directional positioning styles
  const getPlacementStyles = (): React.CSSProperties => {
    switch (placement) {
      case "bottom":
        return {
          top: "calc(100% + 8px)",
          left: "50%",
          transform: "translateX(-50%)",
        };
      case "left":
        return {
          right: "calc(100% + 8px)",
          top: "50%",
          transform: "translateY(-50%)",
        };
      case "right":
        return {
          left: "calc(100% + 8px)",
          top: "50%",
          transform: "translateY(-50%)",
        };
      case "top":
      default:
        return {
          bottom: "calc(100% + 8px)",
          left: "50%",
          transform: "translateX(-50%)",
        };
    }
  };

  return (
    <span
      className={`guided-tooltip-anchor ${className}`}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        ...style,
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <span aria-describedby={isVisible ? tooltipId : undefined}>{children}</span>

      {isVisible && (
        <span
          id={tooltipId}
          role="tooltip"
          style={{
            position: "absolute",
            zIndex: 9999,
            ...getPlacementStyles(),
            width: "max-content",
            maxWidth: "280px",
            background: "#0f172a",
            color: "#f8fafc",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "0.75rem",
            lineHeight: "1.4",
            boxShadow: "0 10px 25px -5px rgba(0,0,0,0.35)",
            border: "1px solid rgba(255,255,255,0.12)",
            pointerEvents: "none",
            animation: "fadeIn 120ms ease",
          }}
        >
          {title && (
            <span
              style={{
                display: "block",
                fontWeight: 600,
                color: "#38bdf8",
                marginBottom: "3px",
                fontSize: "0.8125rem",
              }}
            >
              {title}
            </span>
          )}
          <span style={{ display: "block", color: "#cbd5e1" }}>{content}</span>
        </span>
      )}
    </span>
  );
}

/** Pre-built clinical indicator helper icon with tooltip */
export function InfoBadgeTooltip({
  title,
  content,
  placement = "top",
}: {
  title?: string;
  content: React.ReactNode;
  placement?: TooltipPlacement;
}) {
  return (
    <GuidedTooltip title={title} content={content} placement={placement}>
      <button
        type="button"
        tabIndex={0}
        aria-label={title ?? "Helpful metric information"}
        style={{
          background: "none",
          border: "none",
          padding: 0,
          margin: "0 0 0 4px",
          display: "inline-flex",
          alignItems: "center",
          color: "var(--color-slate-400, #94a3b8)",
          cursor: "help",
          borderRadius: "50%",
        }}
      >
        <HelpCircle size={14} />
      </button>
    </GuidedTooltip>
  );
}

// --- Standard Predefined Clinical Glossary Tooltips -------------------------

export function DaysOfSupplyTooltip({ children }: { children: React.ReactNode }) {
  return (
    <GuidedTooltip
      title="Clinical Runway: Days of Supply (DoS)"
      content="Estimated operational coverage in days before complete stockout: Usable Stock divided by 30-day moving daily consumption rate."
    >
      {children}
    </GuidedTooltip>
  );
}

export function ContingencyBufferTooltip({ children }: { children: React.ReactNode }) {
  return (
    <GuidedTooltip
      title="Dynamic Contingency Buffer (SS)"
      content="Statistical safety reserve protecting against supplier lead-time variance and consumption spikes: SS = Z * sigma_LT."
    >
      {children}
    </GuidedTooltip>
  );
}

export function FefoPriorityTooltip({ children }: { children: React.ReactNode }) {
  return (
    <GuidedTooltip
      title="Accelerated FEFO Rescue Protocol"
      content="First-Expired, First-Out rule: Prioritizes batches with nearest expiry to prevent medicine expiration waste."
    >
      {children}
    </GuidedTooltip>
  );
}

export function ColdChainCorridorTooltip({ children }: { children: React.ReactNode }) {
  return (
    <GuidedTooltip
      title="GATT 0x2A6E Thermal Corridor"
      content="Bluetooth Low Energy temperature characteristic. Regulated safe clinical envelope: 2.0°C to 8.0°C."
    >
      {children}
    </GuidedTooltip>
  );
}

export function ParetoScoreTooltip({ children }: { children: React.ReactNode }) {
  return (
    <GuidedTooltip
      title="Multi-Objective Pareto Frontier"
      content="Mathematical balance evaluating clinical urgency, travel duration, donor buffer retention, and transport cost."
    >
      {children}
    </GuidedTooltip>
  );
}

