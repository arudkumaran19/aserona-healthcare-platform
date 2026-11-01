/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import {
  SkeletonBlock,
  TableSkeleton,
  BentoMetricSkeleton,
  ChartSkeleton,
} from "./SkeletonPrimitive";
import { EmptyStatePrimitive } from "./EmptyStatePrimitive";
import { ErrorBoundaryPrimitive } from "./ErrorBoundaryPrimitive";
import {
  GuidedTooltip,
  InfoBadgeTooltip,
  DaysOfSupplyTooltip,
  ContingencyBufferTooltip,
} from "./GuidedTooltip";
import { ToastProvider, useToast } from "../Toast";

describe("Sprint 1 UI/UX In-Between State & Accessibility Primitives", () => {
  describe("SkeletonPrimitive (Zero CLS)", () => {
    it("renders TableSkeleton with accessible role and shimmering rows", () => {
      render(<TableSkeleton rows={4} columns={4} />);
      const tableStatus = screen.getByRole("status", { name: /Loading authoritative dataset/i });
      expect(tableStatus).toBeInTheDocument();
      expect(screen.getByText(/Loading records\.\.\./i)).toBeInTheDocument();
    });

    it("renders BentoMetricSkeleton with accessible status", () => {
      render(<BentoMetricSkeleton />);
      const metricStatus = screen.getByRole("status", { name: /Loading operational metric/i });
      expect(metricStatus).toBeInTheDocument();
    });

    it("renders ChartSkeleton with accessible status", () => {
      render(<ChartSkeleton height={200} />);
      const chartStatus = screen.getByRole("status", { name: /Loading analytical visualization/i });
      expect(chartStatus).toBeInTheDocument();
    });
  });

  describe("EmptyStatePrimitive (Stripe Call-and-Response Formula)", () => {
    it("renders factual title ending with period, active explanation, and direct-match button", () => {
      const handleAction = vi.fn();
      render(
        <EmptyStatePrimitive
          title="No active stockout vulnerabilities."
          description="All hospital inventory balances are currently above contingency buffer thresholds."
          actionLabel="Run predictive audit"
          onAction={handleAction}
          archetype="clean-compliance"
        />
      );

      expect(screen.getByText("No active stockout vulnerabilities.")).toBeInTheDocument();
      expect(
        screen.getByText(
          "All hospital inventory balances are currently above contingency buffer thresholds."
        )
      ).toBeInTheDocument();

      const btn = screen.getByRole("button", { name: /Run predictive audit/i });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });

    it("supports filtered-zero archetype with secondary action button", () => {
      const handleReset = vi.fn();
      render(
        <EmptyStatePrimitive
          title="No medicines matching search filters."
          description="Try adjusting your therapeutic category or search query."
          actionLabel="Reset filters"
          onAction={handleReset}
          archetype="filtered-zero"
        />
      );

      expect(screen.getByText("No medicines matching search filters.")).toBeInTheDocument();
      const resetBtn = screen.getByRole("button", { name: /Reset filters/i });
      fireEvent.click(resetBtn);
      expect(handleReset).toHaveBeenCalledTimes(1);
    });
  });

  describe("ErrorBoundaryPrimitive (Non-Destructive Recovery)", () => {
    it("renders three-part error anatomy and handles retry", () => {
      const handleRetry = vi.fn();
      render(
        <ErrorBoundaryPrimitive
          title="Unable to transmit EDI 850 requisition."
          cause="Supplier gateway timed out after 30 seconds."
          resolution="Retry transmission or contact supplier liaison."
          onRetry={handleRetry}
          correlationId="corr-test-123"
        />
      );

      expect(screen.getByText("Unable to transmit EDI 850 requisition.")).toBeInTheDocument();
      expect(screen.getByText(/Supplier gateway timed out/i)).toBeInTheDocument();
      expect(screen.getByText(/Retry transmission or contact/i)).toBeInTheDocument();

      const retryBtn = screen.getByRole("button", { name: /Retry Operation/i });
      fireEvent.click(retryBtn);
      expect(handleRetry).toHaveBeenCalledTimes(1);
    });

    it("toggles expandable diagnostic drawer and displays correlation reference", () => {
      render(
        <ErrorBoundaryPrimitive
          correlationId="corr-xyz-999"
          diagnosticDetails={{ statusCode: 504, gateway: "spmc-edi" }}
        />
      );

      expect(screen.getByText(/Copy Ref \(corr-xyz-999\)/i)).toBeInTheDocument();

      const toggleBtn = screen.getByRole("button", { name: /View Diagnostics/i });
      fireEvent.click(toggleBtn);
      expect(screen.getByText(/spmc-edi/i)).toBeInTheDocument();
    });
  });

  describe("GuidedTooltip (Accessibility & Micro-Delays)", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    it("reveals tooltip content on mouse enter and hides on mouse leave", () => {
      render(
        <DaysOfSupplyTooltip>
          <button type="button">14.2 DoS</button>
        </DaysOfSupplyTooltip>
      );

      const trigger = screen.getByRole("button", { name: "14.2 DoS" });
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

      // Mouse enter with delay
      fireEvent.mouseEnter(trigger.parentElement?.parentElement ?? trigger);
      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      expect(screen.getByText(/Clinical Runway: Days of Supply/i)).toBeInTheDocument();

      // Mouse leave
      fireEvent.mouseLeave(trigger.parentElement?.parentElement ?? trigger);
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    it("renders InfoBadgeTooltip with help text", () => {
      render(
        <InfoBadgeTooltip
          title="Buffer Reserve"
          content="Calculated contingency threshold."
        />
      );

      const helpBtn = screen.getByRole("button", { name: /Buffer Reserve/i });
      expect(helpBtn).toBeInTheDocument();
    });
  });

  describe("Toast Notification System (Actionable Sonner-Grade)", () => {
    function TestConsumer() {
      const { success, error, toast } = useToast();
      return (
        <div>
          <button
            type="button"
            onClick={() =>
              success("Batch B-2024-91 received successfully.", {
                title: "Stock Ingestion Verified",
                action: { label: "View Dossier", onClick: vi.fn() },
              })
            }
          >
            Trigger Success Toast
          </button>
          <button
            type="button"
            onClick={() => error("Cold-chain temperature excursion detected.")}
          >
            Trigger Error Toast
          </button>
        </div>
      );
    }

    it("renders actionable success toast with title and action button", () => {
      render(
        <ToastProvider>
          <TestConsumer />
        </ToastProvider>
      );

      fireEvent.click(screen.getByText("Trigger Success Toast"));
      expect(screen.getByText("Stock Ingestion Verified")).toBeInTheDocument();
      expect(screen.getByText("Batch B-2024-91 received successfully.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "View Dossier" })).toBeInTheDocument();
    });

    it("renders error toast with assertive accessibility role", () => {
      render(
        <ToastProvider>
          <TestConsumer />
        </ToastProvider>
      );

      fireEvent.click(screen.getByText("Trigger Error Toast"));
      const alert = screen.getByRole("alert");
      expect(alert).toBeInTheDocument();
      expect(screen.getByText("Cold-chain temperature excursion detected.")).toBeInTheDocument();
    });
  });
});
