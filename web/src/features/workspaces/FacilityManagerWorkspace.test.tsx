import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { FacilityManagerWorkspace } from "./FacilityManagerWorkspace";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("FacilityManagerWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "manager@hospital.org", roles: ["FacilityManager"] },
      hasAnyRole: (roles: string[]) => roles.includes("FacilityManager"),
    });
  });

  it("renders workspace header and metric tiles with donor protection indicators", () => {
    render(<FacilityManagerWorkspace />);

    expect(screen.getByText("Facility Manager Operations Center")).toBeInTheDocument();
    expect(screen.getByText("Buffer Breach Watch")).toBeInTheDocument();
    expect(screen.getByText("Donor Buffer Retention")).toBeInTheDocument();
    expect(screen.getByText("Transfer Requests Queue")).toBeInTheDocument();
  });

  it("renders inventory storage positions across zones with cover days", () => {
    render(<FacilityManagerWorkspace />);

    expect(screen.getByText("Cold Chain Storage (2°C to 8°C)")).toBeInTheDocument();
    expect(screen.getByText("Ambient Warehouse (15°C to 25°C)")).toBeInTheDocument();
    expect(screen.getByText("Insulin Regular 100 IU/mL")).toBeInTheDocument();
    expect(screen.getByText("Amoxicillin 250mg/5mL Suspension")).toBeInTheDocument();
  });

  it("switches to Stockout Risks & Epidemic Surge tab and integrates EpidemicSurgeEnvelope", async () => {
    render(<FacilityManagerWorkspace />);

    const surgeTab = screen.getByRole("tab", { name: /stockout risks & epidemic surge/i });
    fireEvent.click(surgeTab);

    expect(screen.getByText("Dynamic Buffer Breach Forecasts")).toBeInTheDocument();
    expect(screen.getByText(/SEIR Outbreak Projection vs\. Observed Clinical Consumption/i)).toBeInTheDocument();

    const simulateBtn = screen.getByRole("button", { name: /simulate surge prepositioning/i });
    fireEvent.click(simulateBtn);

    await waitFor(() => {
      expect(screen.getByText(/Preposition Plan Formulated:/i)).toBeInTheDocument();
    });
  });

  it("switches to Deliveries & Transfers tab and approves a pending transfer", () => {
    render(<FacilityManagerWorkspace />);

    const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
    fireEvent.click(transfersTab);

    expect(screen.getByText("Inter-Hospital Transfer Approvals Queue")).toBeInTheDocument();
    expect(screen.getByText("TX-2026-0042")).toBeInTheDocument();
    expect(screen.getByText(/Donor Breach/i)).toBeInTheDocument();

    const approveButtons = screen.getAllByRole("button", { name: /^approve$/i });
    fireEvent.click(approveButtons[0]);

    expect(screen.getByText("APPROVED")).toBeInTheDocument();
  });

  it("switches to Cold-Chain Governance tab and renders ArrheniusStabilityGauge with disposition control", () => {
    render(<FacilityManagerWorkspace />);

    const coldChainTab = screen.getByRole("tab", { name: /cold-chain & excursion governance/i });
    fireEvent.click(coldChainTab);

    expect(screen.getByText(/Mean Kinetic Temperature \(MKT\) Excursion Disposition/i)).toBeInTheDocument();
    expect(screen.getByText("Managerial Batch Disposition Sign-Off")).toBeInTheDocument();

    const releaseBtns = screen.getAllByRole("button", { name: /release batch/i });
    fireEvent.click(releaseBtns[0]);

    expect(screen.getAllByText("RELEASED").length).toBeGreaterThanOrEqual(1);
  });

  it("renders disabled transfer actions and managerial disposition buttons with tooltips when unauthorized", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "logistics@hospital.org", roles: ["LogisticsCoordinator"] },
      hasAnyRole: () => false,
    });

    render(<FacilityManagerWorkspace />);

    // Transfers tab
    const transfersTab = screen.getByRole("tab", { name: /deliveries & inter-hospital transfers/i });
    fireEvent.click(transfersTab);

    const approveBtns = screen.getAllByRole("button", { name: /^approve$/i });
    expect(approveBtns[0]).toBeDisabled();
    expect(approveBtns[0]).toHaveAttribute(
      "title",
      "Requires FacilityManager or Administrator authorization"
    );

    // Cold-Chain tab
    const coldChainTab = screen.getByRole("tab", { name: /cold-chain & excursion governance/i });
    fireEvent.click(coldChainTab);

    expect(screen.getByText("Managerial Batch Disposition Sign-Off")).toBeInTheDocument();
    const dispositionPanel = screen.getByTestId("managerial-disposition-control");
    const releaseBtn = within(dispositionPanel).getByRole("button", { name: /release batch/i });
    expect(releaseBtn).toBeDisabled();
    expect(releaseBtn).toHaveAttribute(
      "title",
      "Requires FacilityManager or Administrator authorization"
    );
  });
});
