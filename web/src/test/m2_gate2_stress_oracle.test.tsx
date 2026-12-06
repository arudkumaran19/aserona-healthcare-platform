/** @vitest-environment jsdom */
import React from "react";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";

import { OverviewDashboard } from "../features/overview/OverviewDashboard";
import { SupportingRecordsDrawer } from "../features/overview/SupportingRecordsDrawer";
import { ProcurementExecutiveWorkspace } from "../features/workspaces/ProcurementExecutiveWorkspace";
import { PharmacistWorkspace } from "../features/workspaces/PharmacistWorkspace";
import { FacilityManagerWorkspace } from "../features/workspaces/FacilityManagerWorkspace";
import { LogisticsCoordinatorWorkspace } from "../features/workspaces/LogisticsCoordinatorWorkspace";
import type { SupportingRecordItem } from "../features/overview/fixtures/overviewFixtures";

// Mock Auth
const mockUseAuth = vi.fn();
vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("Gate 2 Challenger 1: Boundary Conditions, Keyboard Stress & Focus Trap Oracles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: {
        userId: "user-admin-01",
        email: "admin@aserona.com",
        roles: ["Administrator", "FACILITY_MANAGER"],
      },
      hasAnyRole: (roles: string[]) =>
        roles.some((r) =>
          ["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"].includes(r)
        ),
      canManageMedicineAndExpiry: () => true,
    });
  });

  afterEach(() => {
    cleanup();
    document.body.style.overflow = "";
  });

  // =========================================================================
  // SUITE 1: Overview Dashboard & Drawer Keyboard / Focus Restoration Oracle
  // =========================================================================
  describe("Suite 1: Overview Dashboard & Drawer Keyboard / Focus Restoration Oracle", () => {
    const tileAriaLabels = [
      "View Critical Stockout Risks supporting records",
      "View Inventory Health supporting records",
      "View Expiry Exposure supporting records",
      "View Cold-Chain Incidents supporting records",
      "View Active Recalls supporting records",
      "View Supplier Disruptions supporting records",
      "View Demand-Surge Scenarios supporting records",
      "View Pending Approvals supporting records",
      "View Delivery Exceptions supporting records",
      "Inspect LangGraph Agent Activity stream supporting records",
    ];

    it("verifies all 10 summary metric tiles open drawer via Enter and restore focus to exact invoking tile on Escape", () => {
      const { unmount } = render(
        <MemoryRouter>
          <OverviewDashboard />
        </MemoryRouter>
      );

      for (const label of tileAriaLabels) {
        const tile = screen.getByRole("button", { name: label });
        expect(tile).toBeInTheDocument();

        // 1. Give focus to invoking tile
        tile.focus();
        expect(tile).toHaveFocus();

        // 2. Open drawer via Enter key
        fireEvent.keyDown(tile, { key: "Enter", code: "Enter" });
        const drawer = screen.getByRole("dialog");
        expect(drawer).toBeInTheDocument();

        // 3. Dismiss drawer via Escape key
        fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        // 4. Focus must strictly return to the exact invoking tile
        expect(tile).toHaveFocus();
      }

      unmount();
    });

    it("verifies all 10 summary metric tiles open drawer via Space and restore focus to invoking tile on Close Button click", () => {
      const { unmount } = render(
        <MemoryRouter>
          <OverviewDashboard />
        </MemoryRouter>
      );

      for (const label of tileAriaLabels) {
        const tile = screen.getByRole("button", { name: label });

        // 1. Focus invoking tile
        tile.focus();
        expect(tile).toHaveFocus();

        // 2. Open drawer via Space key
        fireEvent.keyDown(tile, { key: " ", code: "Space" });
        const drawer = screen.getByRole("dialog");
        expect(drawer).toBeInTheDocument();

        // 3. Click Close Button (X)
        const closeBtn = screen.getByLabelText(/close supporting records drawer/i);
        fireEvent.click(closeBtn);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        // 4. Focus must return to invoking tile
        expect(tile).toHaveFocus();
      }

      unmount();
    });

    it("verifies drawer closes on Backdrop click and Done button click, restoring focus to invoking tile", () => {
      const { unmount } = render(
        <MemoryRouter>
          <OverviewDashboard />
        </MemoryRouter>
      );

      const tile = screen.getByRole("button", { name: tileAriaLabels[0] });

      // Test 1: Backdrop click
      tile.focus();
      fireEvent.keyDown(tile, { key: "Enter" });
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      const backdrop = document.querySelector('div[aria-hidden="true"]');
      expect(backdrop).not.toBeNull();
      fireEvent.click(backdrop!);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(tile).toHaveFocus();

      // Test 2: Done button click
      tile.focus();
      fireEvent.keyDown(tile, { key: " " });
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      const doneBtn = screen.getByRole("button", { name: /^done$/i });
      fireEvent.click(doneBtn);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(tile).toHaveFocus();

      unmount();
    });

    it("stress tests rapid open/close cycling (50 cycles) without crashes, memory leaks, or trapped scroll overflow", () => {
      const { unmount } = render(
        <MemoryRouter>
          <OverviewDashboard />
        </MemoryRouter>
      );

      const tile = screen.getByRole("button", { name: tileAriaLabels[0] });

      // Run 50 rapid open-and-close cycles using rotating dismissal mechanisms
      for (let i = 0; i < 50; i++) {
        // Open
        fireEvent.keyDown(tile, { key: i % 2 === 0 ? "Enter" : " " });
        expect(screen.getByRole("dialog")).toBeInTheDocument();
        expect(document.body.style.overflow).toBe("hidden");

        // Close rotating mechanisms
        const mechanism = i % 4;
        if (mechanism === 0) {
          fireEvent.keyDown(document, { key: "Escape" });
        } else if (mechanism === 1) {
          const closeBtn = screen.getByLabelText(/close supporting records drawer/i);
          fireEvent.click(closeBtn);
        } else if (mechanism === 2) {
          const backdrop = document.querySelector('div[aria-hidden="true"]');
          fireEvent.click(backdrop!);
        } else {
          const doneBtn = screen.getByRole("button", { name: /^done$/i });
          fireEvent.click(doneBtn);
        }

        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      }

      // Assert body scroll lock is cleanly restored
      expect(document.body.style.overflow).toBe("");

      unmount();
    });

    it("empirically verifies focus trapping within SupportingRecordsDrawer (Tab and Shift+Tab wrapping)", () => {
      const mockOnClose = vi.fn();
      const mockRecords: SupportingRecordItem[] = [
        {
          id: "rec-test-01",
          metricId: "metric-stockout",
          referenceCode: "TEST-REF-01",
          headline: "Test operational headline",
          facilityName: "St. Jude Referral Hospital",
          category: "Essential Medicines",
          severity: "CRITICAL",
          timestampUtc: "2026-11-03T14:30:00Z",
          metadata: {},
        },
      ];

      const { unmount } = render(
        <SupportingRecordsDrawer
          isOpen={true}
          onClose={mockOnClose}
          title="Focus Trap Verification"
          records={mockRecords}
        />
      );

      const dialog = screen.getByRole("dialog");
      expect(dialog).toBeInTheDocument();

      // Find all focusable elements inside drawer
      const focusableElements = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      expect(focusableElements.length).toBeGreaterThanOrEqual(2);

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      // 1. Shift+Tab on first element should wrap to last element
      firstElement.focus();
      expect(firstElement).toHaveFocus();

      fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
      expect(lastElement).toHaveFocus();

      // 2. Tab on last element should wrap to first element
      lastElement.focus();
      expect(lastElement).toHaveFocus();

      fireEvent.keyDown(document, { key: "Tab", shiftKey: false });
      expect(firstElement).toHaveFocus();

      unmount();
    });
  });

  // =========================================================================
  // SUITE 2: Workspace Dynamic State Transitions & Disabled Button Immunity
  // =========================================================================
  describe("Suite 2: Disabled Buttons Mutation Immunity under Adversarial Triggering", () => {
    it("strictly prevents PO approval, rejection, and 70/30 dual split execution when user lacks authorization", () => {
      mockUseAuth.mockReturnValue({
        user: { userId: "user-unauth-01", email: "viewer@health.org", roles: ["Viewer"] },
        hasAnyRole: () => false,
      });

      const { unmount } = render(<ProcurementExecutiveWorkspace />);

      // Switch to Pipeline tab
      const pipelineTab = screen.getByRole("tab", { name: /procurement pipeline & approvals/i });
      fireEvent.click(pipelineTab);

      // Verify PO-2026-0089 starts in PendingApproval state
      expect(screen.getByText("PO-2026-0089")).toBeInTheDocument();
      expect(screen.getAllByText("PendingApproval").length).toBe(2);

      const approveButtons = screen.getAllByRole("button", { name: /approve po/i });
      const rejectButtons = screen.getAllByRole("button", { name: /reject po/i });

      // Adversarial attempt: Click disabled Approve button
      fireEvent.click(approveButtons[0]);
      // Adversarial attempt: Keyboard Enter on disabled Approve button
      fireEvent.keyDown(approveButtons[0], { key: "Enter" });
      // Adversarial attempt: Keyboard Space on disabled Approve button
      fireEvent.keyDown(approveButtons[0], { key: " " });

      // State MUST NOT mutate: remains PendingApproval, NOT Approved
      expect(screen.getAllByText("PendingApproval").length).toBe(2);

      // Adversarial attempt: Click disabled Reject button
      fireEvent.click(rejectButtons[0]);
      fireEvent.keyDown(rejectButtons[0], { key: "Enter" });
      expect(screen.getAllByText("PendingApproval").length).toBe(2);

      // Switch to Dual-Sourcing Simulation tab
      const dualTab = screen.getByRole("tab", { name: /dual-sourcing 70\/30 studio/i });
      fireEvent.click(dualTab);

      const dualSplitBtn = screen.getByRole("button", { name: /execute 70\/30 dual-sourcing split/i });
      expect(dualSplitBtn).toBeDisabled();

      // Adversarial click / keypress on dual split execution button
      fireEvent.click(dualSplitBtn);
      fireEvent.keyDown(dualSplitBtn, { key: "Enter" });

      // Confirmation banner must NOT appear
      expect(screen.queryByText(/Allocation Plan Executed & Locked/i)).not.toBeInTheDocument();

      unmount();
    });

    it("strictly prevents lot quarantine in PharmacistWorkspace when user lacks authorization", () => {
      mockUseAuth.mockReturnValue({
        user: { userId: "user-unauth-rx", email: "guest@hospital.org", roles: ["Guest"] },
        hasAnyRole: () => false,
        canManageMedicineAndExpiry: () => false,
      });

      const { unmount } = render(<PharmacistWorkspace />);

      // Filter for batch LOT-OX-2024A
      const searchInput = screen.getByPlaceholderText(/scan gs1 barcode \/ lot #\.\.\./i);
      fireEvent.change(searchInput, { target: { value: "LOT-OX-2024A" } });

      const quarantineBtn = screen.getByRole("button", { name: /quarantine lot/i });
      expect(quarantineBtn).toBeDisabled();
      expect(quarantineBtn).toHaveAttribute("aria-disabled", "true");

      // Verify Active Lot Quarantines tile is 1
      const quarantineTile = screen.getByRole("region", { name: "Active Lot Quarantines" });
      expect(quarantineTile).toHaveTextContent("1");

      // Adversarial attempts to trigger quarantine
      fireEvent.click(quarantineBtn);
      fireEvent.keyDown(quarantineBtn, { key: "Enter" });
      fireEvent.keyDown(quarantineBtn, { key: " " });

      // Status must remain ACTIVE, NOT QUARANTINED
      expect(screen.getByText("ACTIVE")).toBeInTheDocument();
      expect(quarantineTile).toHaveTextContent("1");

      unmount();
    });

    it("strictly prevents transfer approvals and managerial batch disposition in FacilityManagerWorkspace when unauthorized", () => {
      mockUseAuth.mockReturnValue({
        user: { userId: "user-unauth-fm", email: "viewer@clinic.org", roles: ["Viewer"] },
        hasAnyRole: () => false,
      });

      const { unmount } = render(<FacilityManagerWorkspace />);

      // Switch to Transfers tab
      const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
      fireEvent.click(transfersTab);

      const approveButtons = screen.getAllByRole("button", { name: /^approve$/i });
      const rejectButtons = screen.getAllByRole("button", { name: /^reject$/i });

      expect(approveButtons[0]).toBeDisabled();
      expect(rejectButtons[0]).toBeDisabled();

      // Adversarial click attempts
      fireEvent.click(approveButtons[0]);
      fireEvent.keyDown(approveButtons[0], { key: "Enter" });

      // Status must remain PENDING_APPROVAL
      expect(screen.getAllByText("PENDING_APPROVAL").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText("APPROVED")).not.toBeInTheDocument();

      // Switch to Cold-Chain tab
      const coldChainTab = screen.getByRole("tab", { name: /cold-chain & excursion governance/i });
      fireEvent.click(coldChainTab);

      const managerialControl = screen.getByTestId("managerial-disposition-control");
      const releaseBtn = within(managerialControl).getByRole("button", { name: /release batch/i });
      const quarantineBatchBtn = within(managerialControl).getByRole("button", { name: /enforce quarantine/i });

      expect(releaseBtn).toBeDisabled();
      expect(quarantineBatchBtn).toBeDisabled();

      // Verify current disposition status starts as MANDATORY_QUARANTINE
      expect(screen.getByText("MANDATORY_QUARANTINE")).toBeInTheDocument();

      // Adversarial click attempts
      fireEvent.click(releaseBtn);
      fireEvent.keyDown(releaseBtn, { key: "Enter" });
      expect(screen.getByText("MANDATORY_QUARANTINE")).toBeInTheDocument();
      expect(screen.queryByText("RELEASED")).not.toBeInTheDocument();

      const destroyBtn = within(managerialControl).getByRole("button", { name: /mark for destruction/i });
      expect(destroyBtn).toBeDisabled();
      fireEvent.click(destroyBtn);
      fireEvent.keyDown(destroyBtn, { key: " " });
      expect(screen.getByText("MANDATORY_QUARANTINE")).toBeInTheDocument();
      expect(screen.queryByText("MARKED_FOR_DESTRUCTION")).not.toBeInTheDocument();

      unmount();
    });

    it("strictly prevents milk-run dispatch in LogisticsCoordinatorWorkspace when unauthorized", () => {
      mockUseAuth.mockReturnValue({
        user: { userId: "user-unauth-log", email: "driver@transport.org", roles: ["Driver"] },
        hasAnyRole: () => false,
      });

      const { unmount } = render(<LogisticsCoordinatorWorkspace />);

      // Switch to Route Optimization tab
      const routesTab = screen.getByRole("tab", { name: /route optimization & ecologistics/i });
      fireEvent.click(routesTab);

      const dispatchBtn = screen.getByRole("button", { name: /dispatch optimized milk-run/i });
      expect(dispatchBtn).toBeDisabled();

      // Adversarial click / keypress
      fireEvent.click(dispatchBtn);
      fireEvent.keyDown(dispatchBtn, { key: "Enter" });

      // Dispatched banner must NOT appear
      expect(screen.queryByText(/Milk-Run Dispatched & Courier Notified/i)).not.toBeInTheDocument();

      unmount();
    });
  });

  // =========================================================================
  // SUITE 3: High-Volume & Extreme Data Stress Oracles
  // =========================================================================
  describe("Suite 3: High-Volume & Extreme Data Stress Oracles", () => {
    it("safely handles 500 records in SupportingRecordsDrawer with extreme timestamps without crashing", () => {
      const extremeRecords: SupportingRecordItem[] = Array.from({ length: 500 }, (_, i) => ({
        id: `rec-extreme-${i}`,
        metricId: "metric-stockout",
        referenceCode: `EXTREME-REF-${i}`,
        headline: `Extreme dataset record index ${i} with long descriptions: ${"A".repeat(100)}`,
        facilityName: i % 2 === 0 ? "St. Jude Referral Hospital" : "Hope District Hospital",
        category: "Essential Medicines",
        severity: i % 3 === 0 ? "CRITICAL" : i % 2 === 0 ? "WARNING" : "OPTIMAL",
        // Test various extreme date boundaries: epoch 1970, future 2099, empty string
        timestampUtc:
          i === 0
            ? "1970-01-01T00:00:00Z"
            : i === 1
            ? "2099-12-31T23:59:59Z"
            : i === 2
            ? ""
            : "2026-11-03T16:20:00Z",
        metadata: { runId: i },
      }));

      const { unmount } = render(
        <SupportingRecordsDrawer
          isOpen={true}
          onClose={() => {}}
          title="Extreme 500-Item Dataset"
          metricBadge="500 ITEMS"
          records={extremeRecords}
        />
      );

      // Should render without error
      expect(screen.getByText("Extreme 500-Item Dataset")).toBeInTheDocument();
      expect(screen.getByText("EXTREME-REF-0")).toBeInTheDocument();
      // Epoch timestamp slice (11, 16) is "00:00"
      expect(screen.getAllByText("00:00 UTC").length).toBeGreaterThanOrEqual(1);

      unmount();
    });

    it("gracefully handles unauthenticated / missing user context across all workspaces without crashing", () => {
      // Missing user context entirely (e.g. unauthenticated)
      mockUseAuth.mockReturnValue({
        user: null,
        hasAnyRole: () => false,
        canManageMedicineAndExpiry: () => false,
      });

      // Test each workspace renders without crashing under null user
      expect(() => {
        const { unmount } = render(<ProcurementExecutiveWorkspace />);
        unmount();
      }).not.toThrow();

      expect(() => {
        const { unmount } = render(<PharmacistWorkspace />);
        unmount();
      }).not.toThrow();

      expect(() => {
        const { unmount } = render(<FacilityManagerWorkspace />);
        unmount();
      }).not.toThrow();

      expect(() => {
        const { unmount } = render(<LogisticsCoordinatorWorkspace />);
        unmount();
      }).not.toThrow();

      expect(() => {
        const { unmount } = render(
          <MemoryRouter>
            <OverviewDashboard />
          </MemoryRouter>
        );
        unmount();
      }).not.toThrow();
    });
  });
});
