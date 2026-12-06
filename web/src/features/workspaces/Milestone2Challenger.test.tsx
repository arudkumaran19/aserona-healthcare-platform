/** @vitest-environment jsdom */
import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";

import { FacilityManagerWorkspace } from "./FacilityManagerWorkspace";
import { PharmacistWorkspace } from "./PharmacistWorkspace";
import { ProcurementExecutiveWorkspace } from "./ProcurementExecutiveWorkspace";
import { OverviewDashboard } from "../overview/OverviewDashboard";
import { RecallContainmentRadar } from "../../components/telemetry/RecallContainmentRadar";
import { SupplierRiskPanel } from "../../components/telemetry/SupplierRiskPanel";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("Milestone 2 Challenger 2: Empirical Anti-Fabrication & Interactive State Transitions", () => {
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

  // ==========================================================================
  // SECTION 1: ANTI-FABRICATION VERIFICATION
  // ==========================================================================
  describe("1. Anti-Fabrication Verification", () => {
    it("1.1 [Supplier Financial/Solvency]: strictly blocks fabricated financial/solvency metrics in SupplierRiskPanel & ProcurementWorkspace", () => {
      // Adversarial attempt: provide a supplier object with normal delivery metrics
      const mockSupplier = {
        supplierId: "sup-novartis-test",
        supplierName: "Novartis International AG",
        statedLeadTimeDays: 7,
        totalOrders: 15,
        completedDeliveries: 15,
        onTimeDeliveries: 14,
        onTimeInFullRatePct: 93.3,
        averageLeadTimeDays: 7.2,
        leadTimeVarianceDays: 0.8,
        fulfillmentRatePct: 98.0,
        cancelledOrders: 0,
        riskTier: "LOW" as const,
        dataQualityCaveats: [],
        calculatedAtUtc: "2026-11-03T12:00:00Z",
      };

      render(
        <SupplierRiskPanel
          supplier={mockSupplier}
          riskIndicators={[]}
        />
      );

      // Verify no fabricated financial/solvency terms exist in rendered output
      expect(screen.queryByText(/Altman Z-Score/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Credit Rating/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/EBITDA/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Solvency Index/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Bankruptcy Risk/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Balance Sheet/i)).not.toBeInTheDocument();

      // Verify supply chain integrity notice is explicitly displayed
      expect(
        screen.getByText(/Financial health and solvency metrics are not estimated or fabricated/i)
      ).toBeInTheDocument();

      // Now verify in ProcurementExecutiveWorkspace table: sample size gating for n < 3
      render(<ProcurementExecutiveWorkspace />);
      expect(screen.getByText("INSUFFICIENT_DATA (n < 3)")).toBeInTheDocument();
    });

    it("1.2 [Cold-Chain Potency & Shelf-Life]: FacilityManager cold-chain displays NO fabricated potency percentage or shelf-life reduction without validated evidence", () => {
      render(<FacilityManagerWorkspace />);

      // Switch to Cold-Chain & Excursion Governance tab
      const coldChainTab = screen.getByRole("tab", { name: /cold-chain & excursion governance/i });
      fireEvent.click(coldChainTab);

      // Verify that NO fabricated potency percentage exists in the workspace
      expect(screen.queryByText(/% viable potency/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/remaining potency/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/shelf-life reduction/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/days shelf-life lost/i)).not.toBeInTheDocument();

      // Verify anti-fabrication guardrail message is rendered because no validated study is attached
      expect(
        screen.getByText(/Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves/i)
      ).toBeInTheDocument();
      expect(screen.getByText("NO_VALIDATED_EVIDENCE")).toBeInTheDocument();
    });

    it("1.3 [Formulary Matrix]: Pharmacist formulary matrix strictly forbids automatic clinical substitution and therapeutic equivalence claims", () => {
      render(<PharmacistWorkspace />);

      // Switch to Formulary Logistics Matrix tab
      const formularyTab = screen.getByRole("tab", { name: /formulary logistics matrix/i });
      fireEvent.click(formularyTab);

      // Verify mandatory clinical boundary banner is prominent
      expect(
        screen.getByText(/Mandatory Clinical Boundary: ATC \/ Chemical Classification ≠ Therapeutic Equivalence/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/No mathematical dosage conversion or automatic patient-specific substitution is permitted without physician\/licensed pharmacist prescription/i)
      ).toBeInTheDocument();

      // Verify warehouse logistics notice is rendered
      expect(
        screen.getByText(/All metrics represent physical inventory levels recorded by warehouse logistics management/i)
      ).toBeInTheDocument();

      // Verify no conversion factors or automatic substitution badges are displayed
      expect(screen.queryByText(/Conversion Factor/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Auto-Substituted/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Therapeutically Equivalent/i)).not.toBeInTheDocument();
    });

    it("1.4 [Recall Containment Radar]: strictly locks containment completion until confirmed by backend ledger (isContainmentComplete: true)", () => {
      // Hostile attempt: claim status is Contained or FULLY_CONTAINED, but isContainmentComplete is false
      render(
        <RecallContainmentRadar
          recallRecord={{
            recallRecordId: "REC-HOSTILE-01",
            recallNoticeId: "NOT-HOSTILE-01",
            gtin: "0768000000001",
            batchNumber: "LOT-UNVERIFIED-CONT",
            recallClass: "CLASS_I",
            reason: "Suspected particulate contamination",
            status: "FULLY_CONTAINED",
            isContainmentComplete: false, // BACKEND LEDGER HAS NOT CONFIRMED
            totalUnitsIdentified: 120,
            totalUnitsQuarantined: 120,
          }}
          isContainmentComplete={false}
        />
      );

      // Must NOT display CONFIRMED CONTAINED (BACKEND VERIFIED)
      expect(screen.queryByText(/CONFIRMED CONTAINED \(BACKEND VERIFIED\)/i)).not.toBeInTheDocument();

      // Must display active exposure warning and pending quarantine status
      expect(screen.getByText("ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE")).toBeInTheDocument();
      expect(screen.getByText(/Containment In Progress — Unverified Physical Isolation/i)).toBeInTheDocument();
      expect(screen.getByText(/Backend ledger confirms active batch exposure across the health network/i)).toBeInTheDocument();

      // When backend ledger confirms (isContainmentComplete: true), then it renders verified containment
      render(
        <RecallContainmentRadar
          recallRecord={{
            recallRecordId: "REC-VERIFIED-01",
            recallNoticeId: "NOT-VERIFIED-01",
            gtin: "0768000000001",
            batchNumber: "LOT-CONFIRMED",
            recallClass: "CLASS_I",
            reason: "Confirmed sealed recall",
            status: "FULLY_CONTAINED",
            isContainmentComplete: true,
            totalUnitsIdentified: 120,
            totalUnitsQuarantined: 120,
          }}
          isContainmentComplete={true}
        />
      );

      expect(screen.getByText("CONFIRMED CONTAINED (BACKEND VERIFIED)")).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // SECTION 2: WORKFLOW INTERACTIVE STATE TRANSITIONS
  // ==========================================================================
  describe("2. Workflow Interactive State Transitions", () => {
    it("2.1 [FacilityManager Transfers]: approve and reject actions cleanly update transfer request state and enforce authorization", () => {
      render(<FacilityManagerWorkspace />);

      // Switch to Deliveries & Inter-Hospital Transfers tab
      const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
      fireEvent.click(transfersTab);

      expect(screen.getByText("Inter-Hospital Transfer Approvals Queue")).toBeInTheDocument();

      // Verify initial pending transfer requests TX-2026-0042 and TX-2026-0043
      expect(screen.getByText("TX-2026-0042")).toBeInTheDocument();
      expect(screen.getByText("TX-2026-0043")).toBeInTheDocument();

      const approveButtons = screen.getAllByRole("button", { name: /^approve$/i });
      const rejectButtons = screen.getAllByRole("button", { name: /^reject$/i });

      expect(approveButtons.length).toBeGreaterThanOrEqual(1);
      expect(rejectButtons.length).toBeGreaterThanOrEqual(1);

      // Approve TX-2026-0042
      fireEvent.click(approveButtons[0]);

      // Row status must update to APPROVED
      expect(screen.getByText("APPROVED")).toBeInTheDocument();

      // Reject TX-2026-0043
      const remainingRejectButtons = screen.getAllByRole("button", { name: /^reject$/i });
      fireEvent.click(remainingRejectButtons[0]);

      // Row status must update to REJECTED
      expect(screen.getByText("REJECTED")).toBeInTheDocument();

      // Verify resolved actions show "Resolved" text
      const resolvedLabels = screen.getAllByText("Resolved");
      expect(resolvedLabels.length).toBe(2);
    });

    it("2.1b [FacilityManager Authorization Boundary]: non-manager cannot approve or reject transfers", () => {
      // Mock unprivileged role (e.g., StoreOfficer / Viewer)
      mockUseAuth.mockReturnValue({
        user: { userId: "user-store-01", email: "store@hospital.org", roles: ["StoreOfficer"] },
        hasAnyRole: () => false,
        canManageMedicineAndExpiry: () => false,
      });

      render(<FacilityManagerWorkspace />);

      const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
      fireEvent.click(transfersTab);

      // Action buttons MUST be rendered as disabled with informative authorization title
      const approveButtons = screen.getAllByRole("button", { name: /^approve$/i });
      expect(approveButtons[0]).toBeDisabled();
      expect(approveButtons[0]).toHaveAttribute("aria-disabled", "true");
      expect(approveButtons[0]).toHaveAttribute(
        "title",
        "Requires FacilityManager or Administrator authorization"
      );

      const rejectButtons = screen.getAllByRole("button", { name: /^reject$/i });
      expect(rejectButtons[0]).toBeDisabled();
      expect(rejectButtons[0]).toHaveAttribute("aria-disabled", "true");
      expect(rejectButtons[0]).toHaveAttribute(
        "title",
        "Requires FacilityManager or Administrator authorization"
      );
    });

    it("2.2 [Pharmacist Quarantine]: manual batch quarantine updates batch status to QUARANTINED and increments Active Lot Quarantines tile", () => {
      render(<PharmacistWorkspace />);

      // Initially Active Lot Quarantines tile is 1 (only 1 active in mock)
      const quarantineTile = screen.getByRole("region", { name: "Active Lot Quarantines" });
      expect(quarantineTile).toHaveTextContent("1");

      // Filter for active batch LOT-OX-2024A
      const searchInput = screen.getByPlaceholderText(/scan gs1 barcode \/ lot #\.\.\./i);
      fireEvent.change(searchInput, { target: { value: "LOT-OX-2024A" } });

      expect(screen.getByText("LOT-OX-2024A")).toBeInTheDocument();
      expect(screen.getByText("ACTIVE")).toBeInTheDocument();

      // Click "Quarantine Lot"
      const quarantineBtn = screen.getByRole("button", { name: /quarantine lot/i });
      fireEvent.click(quarantineBtn);

      // Status must update to QUARANTINED
      expect(screen.getByText("QUARANTINED")).toBeInTheDocument();

      // Action button must change to "Quarantined" label
      expect(screen.getByText("Quarantined")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /quarantine lot/i })).not.toBeInTheDocument();

      // Active Lot Quarantines tile must increment from 1 to 2!
      expect(quarantineTile).toHaveTextContent("2");
    });

    it("2.3 [Procurement PO Pipeline]: PO approval pipeline updates PO status cleanly to Approved and Rejected", () => {
      render(<ProcurementExecutiveWorkspace />);

      // Switch to Procurement Pipeline & Approvals tab
      const pipelineTab = screen.getByRole("tab", { name: /procurement pipeline & approvals/i });
      fireEvent.click(pipelineTab);

      expect(screen.getByText("Purchase Order Pipeline & Governance Queue")).toBeInTheDocument();
      expect(screen.getByText("PO-2026-0089")).toBeInTheDocument();
      expect(screen.getByText("PO-2026-0090")).toBeInTheDocument();

      // Approve PO-2026-0089
      const approveButtons = screen.getAllByRole("button", { name: /approve po/i });
      expect(approveButtons.length).toBe(2);

      fireEvent.click(approveButtons[0]);
      expect(screen.getAllByText("Approved").length).toBeGreaterThanOrEqual(2);

      // Reject PO-2026-0090
      const remainingRejectButtons = screen.getAllByRole("button", { name: /reject/i });
      fireEvent.click(remainingRejectButtons[0]);
      expect(screen.getByText("Rejected")).toBeInTheDocument();

      // All 3 POs (the 2 newly acted on + 1 already approved) are now resolved
      const resolvedLabels = screen.getAllByText("Resolved");
      expect(resolvedLabels.length).toBe(3);
    });

    it("2.3b [Procurement Authorization Boundary]: non-manager cannot approve purchase orders", () => {
      mockUseAuth.mockReturnValue({
        user: { userId: "user-proc-viewer", email: "viewer@aserona.com", roles: ["Viewer"] },
        hasAnyRole: () => false,
      });

      render(<ProcurementExecutiveWorkspace />);

      const pipelineTab = screen.getByRole("tab", { name: /procurement pipeline & approvals/i });
      fireEvent.click(pipelineTab);

      // Action buttons MUST be rendered as disabled with informative authorization title
      const approveButtons = screen.getAllByRole("button", { name: /approve po/i });
      expect(approveButtons[0]).toBeDisabled();
      expect(approveButtons[0]).toHaveAttribute("aria-disabled", "true");
      expect(approveButtons[0]).toHaveAttribute(
        "title",
        "Requires ProcurementApprovalAccess or Manager authorization"
      );

      const rejectButtons = screen.getAllByRole("button", { name: /reject po/i });
      expect(rejectButtons[0]).toBeDisabled();
      expect(rejectButtons[0]).toHaveAttribute("aria-disabled", "true");
      expect(rejectButtons[0]).toHaveAttribute(
        "title",
        "Requires ProcurementApprovalAccess or Manager authorization"
      );
    });

    it("2.4 [Overview SupportingRecordsDrawer]: opens on summary card click, closes on close button, backdrop click, and Escape key", () => {
      render(
        <MemoryRouter>
          <OverviewDashboard />
        </MemoryRouter>
      );

      // Initially drawer is closed
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // 1. Click "Critical Stockout Risks" tile -> Drawer opens
      const stockoutCard = screen.getByText("Critical Stockout Risks");
      fireEvent.click(stockoutCard);

      const drawer = screen.getByRole("dialog");
      expect(drawer).toBeInTheDocument();
      expect(within(drawer).getByText(/Contextual supporting evidence and transaction ledger/i)).toBeInTheDocument();
      expect(within(drawer).getByText(/Insulin Regular 100 IU\/mL buffer breach in 12 days/i)).toBeInTheDocument();

      // Close using close button (X)
      const closeBtn = screen.getByLabelText(/close supporting records drawer/i);
      fireEvent.click(closeBtn);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // 2. Click "Pending Approvals" tile -> Drawer opens
      const approvalsCard = screen.getByText("Pending Approvals");
      fireEvent.click(approvalsCard);

      const approvalsDrawer = screen.getByRole("dialog");
      expect(approvalsDrawer).toBeInTheDocument();
      expect(within(approvalsDrawer).getByText("Pending Approvals")).toBeInTheDocument();

      // Close using Backdrop click
      const backdrop = document.querySelector('div[aria-hidden="true"]');
      expect(backdrop).not.toBeNull();
      fireEvent.click(backdrop!);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // 3. Click "Delivery Exceptions" tile -> Drawer opens
      const deliveriesCard = screen.getByText("Delivery Exceptions");
      fireEvent.click(deliveriesCard);
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      // Close using Escape key press
      fireEvent.keyDown(document, { key: "Escape" });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
