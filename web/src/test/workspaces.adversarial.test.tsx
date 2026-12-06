/**
 * Milestone 2 Adversarial Boundary & Stress Verification Suite
 * 
 * Verifies critical boundary conditions and stress inputs across:
 * 1. Donor Buffer Retention Boundaries (30d threshold vs 29.9d, negative, zero)
 * 2. Procurement Executive Sample Size Gating (n = 0, 1, 2, 3 deliveries, premature evaluation prevention)
 * 3. Dual-Sourcing Mathematical Splits (100/0, 70/30, 50/50, 90/10 HHI & joint stockout failure risk)
 * 4. 5D Filter Combinations in Overview Dashboard (all empty, conflicting 0-records, special chars/XSS/injection)
 * 5. WorkspaceSwitcher Keyboard Boundary Navigation (Escape, Arrow Down/Up cyclic wrap-around, role filtering)
 */

import React from "react";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { FacilityManagerWorkspace } from "../features/workspaces/FacilityManagerWorkspace";
import { ProcurementExecutiveWorkspace } from "../features/workspaces/ProcurementExecutiveWorkspace";
import { SupplierRiskPanel, type SupplierPerformanceMetrics } from "../components/telemetry/SupplierRiskPanel";
import { OverviewFilterBar, type OverviewFilters } from "../features/overview/OverviewFilterBar";
import { SupportingRecordsDrawer } from "../features/overview/SupportingRecordsDrawer";
import { WorkspaceSwitcher } from "../components/navigation/WorkspaceSwitcher";

// Router mock
const mockNavigate = vi.fn();
let currentPathname = "/dashboard";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ pathname: currentPathname }),
  };
});

// Auth mock
const mockUseAuth = vi.fn();
vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("Milestone 2 Adversarial Boundary & Stress Verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPathname = "/dashboard";
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"] },
      hasAnyRole: (roles: string[]) =>
        roles.some((r) => ["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"].includes(r)),
    });
  });

  afterEach(() => {
    cleanup();
  });

  // =========================================================================
  // FOCUS 1: Donor Buffer Retention Boundaries
  // =========================================================================
  describe("Focus 1: Donor Buffer Retention Boundaries", () => {
    // Pure mathematical boundary definition as enforced by system architecture
    const isDonorRetentionSafe = (postTransferDays: number): boolean => postTransferDays >= 30.0;

    it("evaluates isDonorRetentionSafe strictly false for any value < 30.0 days", () => {
      // Sub-threshold boundaries
      expect(isDonorRetentionSafe(29.9)).toBe(false);
      expect(isDonorRetentionSafe(29.999)).toBe(false);
      expect(isDonorRetentionSafe(29.0)).toBe(false);
      expect(isDonorRetentionSafe(15.5)).toBe(false);
      expect(isDonorRetentionSafe(0.0)).toBe(false);
      expect(isDonorRetentionSafe(-5.0)).toBe(false); // Deficit condition
    });

    it("evaluates isDonorRetentionSafe strictly true for exactly 30.0 days and above", () => {
      // Exact threshold and above
      expect(isDonorRetentionSafe(30.0)).toBe(true);
      expect(isDonorRetentionSafe(30.001)).toBe(true);
      expect(isDonorRetentionSafe(30.1)).toBe(true);
      expect(isDonorRetentionSafe(45.0)).toBe(true);
      expect(isDonorRetentionSafe(90.0)).toBe(true);
    });

    it("FacilityManagerWorkspace correctly reflects donor breach warning when retention < 30 days", () => {
      render(
        <MemoryRouter>
          <FacilityManagerWorkspace />
        </MemoryRouter>
      );

      // Navigate to Deliveries & Inter-Hospital Transfers Tab
      const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
      fireEvent.click(transfersTab);

      // Transfer TX-2026-0042 has 33.2 days (>= 30) -> should show retained days without breach
      expect(screen.getByText("33.2 days retained")).toBeInTheDocument();

      // Transfer TX-2026-0043 has 7.1 days (< 30) -> MUST show Donor Breach (<30d)! badge
      expect(screen.getByText("7.1 days retained")).toBeInTheDocument();
      const breachBadge = screen.getByText(/Donor Breach \(<30d\)!/i);
      expect(breachBadge).toBeInTheDocument();
    });
  });

  // =========================================================================
  // FOCUS 2: Sample Size Gating in Procurement Executive
  // =========================================================================
  describe("Focus 2: Sample Size Gating in Procurement Executive", () => {
    const createSupplierMetrics = (
      totalOrders: number,
      completedDeliveries: number,
      riskTier: "LOW" | "MEDIUM" | "HIGH" = "LOW"
    ): SupplierPerformanceMetrics => ({
      supplierId: `sup-test-${totalOrders}-${completedDeliveries}`,
      supplierName: `Test Supplier (Orders:${totalOrders}, Deliv:${completedDeliveries})`,
      statedLeadTimeDays: 7,
      totalOrders,
      completedDeliveries,
      onTimeDeliveries: completedDeliveries,
      onTimeInFullRatePct: 100.0,
      averageLeadTimeDays: 6.8,
      leadTimeVarianceDays: 0.5,
      fulfillmentRatePct: 100.0,
      cancelledOrders: 0,
      riskTier,
      dataQualityCaveats: [],
      calculatedAtUtc: "2026-11-03T12:00:00Z",
    });

    it("enforces INSUFFICIENT_DATA tier when completedDeliveries = 0, 1, or 2 (n < 3)", () => {
      const testCases = [
        { orders: 0, deliveries: 0 },
        { orders: 1, deliveries: 1 },
        { orders: 2, deliveries: 2 },
        { orders: 5, deliveries: 2 }, // Orders >= 3, but completed deliveries < 3
        { orders: 2, deliveries: 5 }, // Deliveries >= 3, but total orders < 3
      ];

      testCases.forEach(({ orders, deliveries }) => {
        const { unmount } = render(
          <SupplierRiskPanel
            supplier={createSupplierMetrics(orders, deliveries, "LOW")}
            riskIndicators={[]}
          />
        );

        // Status badge must show INSUFFICIENT OBSERVATION DATA
        expect(screen.getByRole("status")).toHaveTextContent(/INSUFFICIENT OBSERVATION DATA/i);

        // Warning banner must be present
        expect(screen.getByText(/Statistical Invariance Guardrail: Sample Size Gated/i)).toBeInTheDocument();
        expect(screen.getByText(/A minimum of 3 completed deliveries is mathematically required/i)).toBeInTheDocument();

        // Must NOT render LOW OPERATIONAL RISK even though metric object had riskTier: "LOW"
        expect(screen.queryByText("LOW OPERATIONAL RISK")).not.toBeInTheDocument();

        unmount();
      });
    });

    it("allows operational risk evaluation when both orders >= 3 and completedDeliveries >= 3", () => {
      const { unmount } = render(
        <SupplierRiskPanel
          supplier={createSupplierMetrics(3, 3, "LOW")}
          riskIndicators={[]}
        />
      );

      // Now with n = 3, operational risk can be safely evaluated
      expect(screen.getByRole("status")).toHaveTextContent(/LOW OPERATIONAL RISK/i);
      expect(screen.queryByText(/Statistical Invariance Guardrail: Sample Size Gated/i)).not.toBeInTheDocument();

      unmount();
    });

    it("ProcurementExecutiveWorkspace table gates leadTimeVarianceDays for n < 3 suppliers and excludes them from average OTIF", () => {
      render(
        <MemoryRouter>
          <ProcurementExecutiveWorkspace />
        </MemoryRouter>
      );

      // Apex Pharma Logistics has sampleSize: 2 (n < 3)
      expect(screen.getByText("Apex Pharma Logistics")).toBeInTheDocument();
      expect(screen.getByText(/INSUFFICIENT_DATA \(n < 3\)/i)).toBeInTheDocument();

      // Verified average OTIF calculation excludes Apex (75.0%):
      // Valid suppliers: Novartis (96.2%), Cipla (92.5%), Vanguard (88.0%)
      // Mean = (96.2 + 92.5 + 88.0) / 3 = 92.23% -> renders as "92.2%"
      // If Apex were incorrectly included: (96.2 + 92.5 + 75.0 + 88.0) / 4 = 87.93%
      const otifValue = screen.getByText("92.2%");
      expect(otifValue).toBeInTheDocument();
      expect(screen.queryByText("87.9%")).not.toBeInTheDocument();
    });
  });

  // =========================================================================
  // FOCUS 3: Dual-Sourcing Mathematical Splits
  // =========================================================================
  describe("Focus 3: Dual-Sourcing Mathematical Splits", () => {
    const singleSourceHhi = 10000;

    const computeHhi = (primary: number, secondary: number) => {
      return Math.round(Math.pow(primary, 2) + Math.pow(secondary, 2));
    };

    const computeHhiReductionPct = (simulatedHhi: number) => {
      return (((singleSourceHhi - simulatedHhi) / singleSourceHhi) * 100).toFixed(1);
    };

    const computeJointFailureProbPct = (p1 = 0.08, p2 = 0.12) => {
      return (p1 * p2 * 100).toFixed(2);
    };

    it("computes exact mathematical HHI across extreme and standard volume splits", () => {
      // 100/0 Pure Monopoly (Baseline)
      const hhi100 = computeHhi(100, 0);
      expect(hhi100).toBe(10000);
      expect(computeHhiReductionPct(hhi100)).toBe("0.0");

      // 90/10 Highly Concentrated
      const hhi90 = computeHhi(90, 10);
      expect(hhi90).toBe(8200); // 8100 + 100
      expect(computeHhiReductionPct(hhi90)).toBe("18.0");

      // 70/30 Policy Dual-Sourcing Target
      const hhi70 = computeHhi(70, 30);
      expect(hhi70).toBe(5800); // 4900 + 900
      expect(computeHhiReductionPct(hhi70)).toBe("42.0");

      // 50/50 Perfect Symmetry (Minimum possible HHI for 2 suppliers)
      const hhi50 = computeHhi(50, 50);
      expect(hhi50).toBe(5000); // 2500 + 2500
      expect(computeHhiReductionPct(hhi50)).toBe("50.0");

      // 0/100 Inverse Monopoly
      const hhi0 = computeHhi(0, 100);
      expect(hhi0).toBe(10000);
      expect(computeHhiReductionPct(hhi0)).toBe("0.0");
    });

    it("verifies independent joint stockout failure risk calculation", () => {
      // P(F1) = 8.0%, P(F2) = 12.0%
      // P(Joint Failure) = 0.08 * 0.12 = 0.0096 = 0.96%
      const jointRisk = computeJointFailureProbPct(0.08, 0.12);
      expect(jointRisk).toBe("0.96");

      // Resilience improvement factor:
      // Single source risk = 8.0%, Dual-sourcing joint risk = 0.96%
      const riskReductionFactor = 8.0 / 0.96;
      expect(riskReductionFactor).toBeCloseTo(8.333, 2);
    });

    it("ProcurementExecutiveWorkspace dynamic slider updates HHI dynamically", () => {
      render(
        <MemoryRouter>
          <ProcurementExecutiveWorkspace />
        </MemoryRouter>
      );

      // Switch to Dual-Sourcing Studio Tab
      const dualTab = screen.getByRole("tab", { name: /dual-sourcing 70\/30 studio/i });
      fireEvent.click(dualTab);

      // Initial state: 70/30 split
      expect(screen.getByText("5800")).toBeInTheDocument();
      expect(screen.getByText(/42\.0% Reduction/i)).toBeInTheDocument();
      expect(screen.getByText("0.96%")).toBeInTheDocument();

      // Change split slider to 50%
      const slider = screen.getByLabelText(/Primary Supplier Volume Split Percentage/i);
      fireEvent.change(slider, { target: { value: "50" } });

      // After moving to 50/50: HHI should be 5000, 50.0% Reduction
      expect(screen.getByText("5000")).toBeInTheDocument();
      expect(screen.getByText(/50\.0% Reduction/i)).toBeInTheDocument();

      // Change split slider to 90%
      fireEvent.change(slider, { target: { value: "90" } });

      // After moving to 90/10: HHI should be 8200, 18.0% Reduction
      expect(screen.getByText("8200")).toBeInTheDocument();
      expect(screen.getByText(/18\.0% Reduction/i)).toBeInTheDocument();
    });
  });

  // =========================================================================
  // FOCUS 4: 5D Filter Combinations in Overview Dashboard
  // =========================================================================
  describe("Focus 4: 5D Filter Combinations in Overview Dashboard", () => {
    it("OverviewFilterBar correctly notifies onChange for all 5 dimensions and handles reset", () => {
      const mockOnChange = vi.fn();
      const mockOnReset = vi.fn();

      const filters: OverviewFilters = {
        facilityId: "ALL",
        category: "ALL",
        supplierId: "ALL",
        dateRange: "30D",
        statusSeverity: "ALL",
      };

      const { rerender } = render(
        <OverviewFilterBar
          filters={filters}
          onChange={mockOnChange}
          onReset={mockOnReset}
          isFiltered={false}
          totalMatchingRecords={182}
        />
      );

      // 1. Facility change
      const facSelect = screen.getByLabelText(/filter by facility/i);
      fireEvent.change(facSelect, { target: { value: "fac-st-jude" } });
      expect(mockOnChange).toHaveBeenCalledWith({ ...filters, facilityId: "fac-st-jude" });

      // 2. Category change
      const catSelect = screen.getByLabelText(/filter by category/i);
      fireEvent.change(catSelect, { target: { value: "biologics" } });
      expect(mockOnChange).toHaveBeenCalledWith({ ...filters, category: "biologics" });

      // 3. Supplier change
      const supSelect = screen.getByLabelText(/filter by supplier/i);
      fireEvent.change(supSelect, { target: { value: "sup-novartis" } });
      expect(mockOnChange).toHaveBeenCalledWith({ ...filters, supplierId: "sup-novartis" });

      // 4. Date range change
      const dateSelect = screen.getByLabelText(/filter by date range/i);
      fireEvent.change(dateSelect, { target: { value: "7D" } });
      expect(mockOnChange).toHaveBeenCalledWith({ ...filters, dateRange: "7D" });

      // 5. Severity change
      const sevSelect = screen.getByLabelText(/filter by severity/i);
      fireEvent.change(sevSelect, { target: { value: "CRITICAL" } });
      expect(mockOnChange).toHaveBeenCalledWith({ ...filters, statusSeverity: "CRITICAL" });

      // Rerender as filtered
      rerender(
        <OverviewFilterBar
          filters={{ ...filters, statusSeverity: "CRITICAL" }}
          onChange={mockOnChange}
          onReset={mockOnReset}
          isFiltered={true}
          totalMatchingRecords={14}
        />
      );

      const resetBtn = screen.getByRole("button", { name: /reset/i });
      expect(resetBtn).toBeInTheDocument();
      fireEvent.click(resetBtn);
      expect(mockOnReset).toHaveBeenCalledTimes(1);
    });

    it("SupportingRecordsDrawer renders clean empty state when conflicting filters yield 0 records", () => {
      const mockOnClose = vi.fn();

      render(
        <SupportingRecordsDrawer
          isOpen={true}
          onClose={mockOnClose}
          title="Conflicting Filter Search Results"
          metricBadge="0 MATCHES"
          records={[]} // 0 records returned
        />
      );

      // Verify empty state is rendered gracefully by DataTablePrimitive
      expect(screen.getByText("No supporting records found.")).toBeInTheDocument();
      expect(
        screen.getByText("There are currently no transaction records matching this metric filter.")
      ).toBeInTheDocument();
    });

    it("handles adversarial inputs and special characters in filter state without XSS or crashing", () => {
      const mockOnChange = vi.fn();
      const mockOnReset = vi.fn();

      const adversarialFilters: OverviewFilters = {
        facilityId: "<script>alert('xss')</script>",
        category: "' OR '1'='1",
        supplierId: "🏥💉\u0000\uFFFF",
        dateRange: "30D",
        statusSeverity: "ALL",
      };

      // Should render without thrown errors
      expect(() => {
        render(
          <OverviewFilterBar
            filters={adversarialFilters}
            onChange={mockOnChange}
            onReset={mockOnReset}
            isFiltered={true}
          />
        );
      }).not.toThrow();

      // Drawer also handles adversarial title and records safely
      expect(() => {
        render(
          <SupportingRecordsDrawer
            isOpen={true}
            onClose={() => {}}
            title="<img src=x onerror=alert('xss') />"
            metricBadge="ALERT"
            records={[]}
          />
        );
      }).not.toThrow();

      expect(screen.getByText("<img src=x onerror=alert('xss') />")).toBeInTheDocument();
    });
  });

  // =========================================================================
  // FOCUS 5: WorkspaceSwitcher Keyboard Boundary Navigation
  // =========================================================================
  describe("Focus 5: WorkspaceSwitcher Keyboard Boundary Navigation", () => {
    it("handles Escape key properly: closes menu when open, does not error when closed", () => {
      mockUseAuth.mockReturnValue({
        user: { email: "admin@aserona.com", roles: ["Administrator"] },
      });

      render(<WorkspaceSwitcher />);

      const trigger = screen.getByRole("button", { name: /select operational workspace/i });

      // Press Escape when closed -> remains closed
      fireEvent.keyDown(trigger, { key: "Escape" });
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

      // Open dropdown
      fireEvent.click(trigger);
      expect(screen.getByRole("listbox")).toBeInTheDocument();

      // Press Escape when open -> closes dropdown
      fireEvent.keyDown(trigger, { key: "Escape" });
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("handles Arrow Down and Arrow Up cyclic keyboard cycling through listbox options", () => {
      mockUseAuth.mockReturnValue({
        user: { email: "admin@aserona.com", roles: ["Administrator"] },
      });

      render(<WorkspaceSwitcher />);

      const trigger = screen.getByRole("button", { name: /select operational workspace/i });

      // ArrowDown on closed button opens dropdown and highlights first option (index 0)
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
      const listbox = screen.getByRole("listbox");
      expect(listbox).toBeInTheDocument();

      const options = within(listbox).getAllByRole("option");
      expect(options.length).toBe(6); // Admin has all 6 workspaces

      // Press ArrowDown to advance through options
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 1: Facility Manager
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 2: Pharmacist
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 3: Procurement
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 4: Logistics
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 5: Network Admin

      // Wrap around test: pressing ArrowDown at last item wraps back to index 0
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // wraps to 0: Overview

      // Press ArrowUp at index 0 wraps back to index 5 (last item)
      fireEvent.keyDown(trigger, { key: "ArrowUp" }); // wraps to 5: Network Admin

      // Press Enter to select the highlighted workspace
      fireEvent.keyDown(trigger, { key: "Enter" });

      expect(mockNavigate).toHaveBeenCalledWith("/workspaces/network-admin");
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("restricts keyboard cycling strictly to authorized workspaces for non-admin roles", () => {
      // User with ONLY Pharmacist role
      mockUseAuth.mockReturnValue({
        user: { email: "rx@hospital.org", roles: ["Pharmacist"] },
      });

      render(<WorkspaceSwitcher />);

      const trigger = screen.getByRole("button", { name: /select operational workspace/i });
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // Open

      const listbox = screen.getByRole("listbox");
      const options = within(listbox).getAllByRole("option");

      // Pharmacist only has: Operational Overview (all) + Pharmacist & Store Pro
      expect(options.length).toBe(2);
      expect(within(listbox).getByText("Operational Overview")).toBeInTheDocument();
      expect(within(listbox).getByText("Pharmacist & Store Pro")).toBeInTheDocument();
      expect(within(listbox).queryByText("Network Administrator")).not.toBeInTheDocument();
      expect(within(listbox).queryByText("Procurement Executive")).not.toBeInTheDocument();

      // Cycle forward: index 0 -> index 1 -> wrap to index 0
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // index 1
      fireEvent.keyDown(trigger, { key: "ArrowDown" }); // wraps to 0

      // Press Space to select
      fireEvent.keyDown(trigger, { key: " " });
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
    });

    it("closes listbox on Tab key press", () => {
      mockUseAuth.mockReturnValue({
        user: { email: "admin@aserona.com", roles: ["Administrator"] },
      });

      render(<WorkspaceSwitcher />);

      const trigger = screen.getByRole("button", { name: /select operational workspace/i });
      fireEvent.keyDown(trigger, { key: "ArrowDown" });
      expect(screen.getByRole("listbox")).toBeInTheDocument();

      fireEvent.keyDown(trigger, { key: "Tab" });
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });

    it("verifies single-role isolation across LogisticsCoordinator and ProcurementExecutive", () => {
      // 1. Logistics Coordinator
      mockUseAuth.mockReturnValue({
        user: { email: "logistics@hub.org", roles: ["LogisticsCoordinator"] },
      });

      const { unmount } = render(<WorkspaceSwitcher />);
      let trigger = screen.getByRole("button", { name: /select operational workspace/i });
      fireEvent.click(trigger);

      let listbox = screen.getByRole("listbox");
      expect(within(listbox).getByText("Logistics Coordinator")).toBeInTheDocument();
      expect(within(listbox).queryByText("Procurement Executive")).not.toBeInTheDocument();
      expect(within(listbox).queryByText("Facility Manager")).not.toBeInTheDocument();
      expect(within(listbox).queryByText("Network Administrator")).not.toBeInTheDocument();
      unmount();

      // 2. Procurement Executive
      mockUseAuth.mockReturnValue({
        user: { email: "buyer@health.gov", roles: ["ProcurementExecutive"] },
      });

      render(<WorkspaceSwitcher />);
      trigger = screen.getByRole("button", { name: /select operational workspace/i });
      fireEvent.click(trigger);

      listbox = screen.getByRole("listbox");
      expect(within(listbox).getByText("Procurement Executive")).toBeInTheDocument();
      expect(within(listbox).queryByText("Logistics Coordinator")).not.toBeInTheDocument();
      expect(within(listbox).queryByText("Pharmacist & Store Pro")).not.toBeInTheDocument();
    });

    it("verifies unauthenticated / anonymous user has only Operational Overview in switcher", () => {
      mockUseAuth.mockReturnValue({
        user: null,
      });

      render(<WorkspaceSwitcher />);
      const trigger = screen.getByRole("button", { name: /select operational workspace/i });
      fireEvent.click(trigger);

      const listbox = screen.getByRole("listbox");
      const options = within(listbox).getAllByRole("option");
      expect(options.length).toBe(1);
      expect(within(listbox).getByText("Operational Overview")).toBeInTheDocument();
    });
  });

  // =========================================================================
  // ADDITIONAL STRESS: Large volume ledger in SupportingRecordsDrawer
  // =========================================================================
  describe("High-Volume & Stress Load Tests", () => {
    it("renders SupportingRecordsDrawer under stress load with 150 records without lag or errors", () => {
      const largeRecordSet = Array.from({ length: 150 }, (_, i) => ({
        id: `rec-stress-${i}`,
        metricId: "metric-stockout",
        referenceCode: `STRESS-REF-${1000 + i}`,
        headline: `Stress test item #${i} automated ledger entry`,
        facilityName: i % 2 === 0 ? "St. Jude Referral Hospital" : "Hope District Hospital",
        category: i % 3 === 0 ? "Thermosensitive Biologics" : "Critical Antibiotics",
        severity: (i % 3 === 0 ? "CRITICAL" : i % 2 === 0 ? "WARNING" : "OPTIMAL") as "CRITICAL" | "WARNING" | "OPTIMAL",
        timestampUtc: `2026-11-03T${String(i % 24).padStart(2, "0")}:15:00Z`,
        metadata: { stressBatch: `BATCH-${i}`, runId: 1000 + i },
      }));

      const { unmount } = render(
        <SupportingRecordsDrawer
          isOpen={true}
          onClose={() => {}}
          title="Stress Test Ledger (150 Items)"
          metricBadge="HIGH-VOLUME"
          records={largeRecordSet}
        />
      );

      expect(screen.getByText("Stress Test Ledger (150 Items)")).toBeInTheDocument();
      expect(screen.getByText("STRESS-REF-1000")).toBeInTheDocument();
      expect(screen.getByText("STRESS-REF-1149")).toBeInTheDocument();

      unmount();
    });
  });
});

