import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ProcurementExecutiveWorkspace } from "./ProcurementExecutiveWorkspace";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("ProcurementExecutiveWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "procurement@health.gov", roles: ["ProcurementExecutive", "FacilityManager"] },
      hasAnyRole: (roles: string[]) => roles.includes("ProcurementExecutive") || roles.includes("FacilityManager"),
    });
  });

  it("renders workspace header and metric tiles with empirical OTIF", () => {
    render(<ProcurementExecutiveWorkspace />);

    expect(screen.getByText("Procurement Executive Workspace")).toBeInTheDocument();
    expect(screen.getByText("Network Empirical OTIF")).toBeInTheDocument();
    expect(screen.getByText("Pending PO Approvals")).toBeInTheDocument();
    expect(screen.getByText("Single-Source Vulnerabilities")).toBeInTheDocument();
  });

  it("enforces sample-size gating n < 3 with INSUFFICIENT_DATA badge", () => {
    render(<ProcurementExecutiveWorkspace />);

    expect(screen.getByText("Apex Pharma Logistics")).toBeInTheDocument();
    expect(screen.getByText(/INSUFFICIENT_DATA \(n < 3\)/i)).toBeInTheDocument();
  });

  it("switches to Pipeline tab and approves a purchase order with step-up verification", () => {
    render(<ProcurementExecutiveWorkspace />);

    const pipelineTab = screen.getByRole("tab", { name: /procurement pipeline & approvals/i });
    fireEvent.click(pipelineTab);

    expect(screen.getByText("Purchase Order Pipeline & Governance Queue")).toBeInTheDocument();
    expect(screen.getByText("PO-2026-0089")).toBeInTheDocument();
    expect(screen.getByText(/Step-Up Required/i)).toBeInTheDocument();

    const approveButtons = screen.getAllByRole("button", { name: /approve po/i });
    fireEvent.click(approveButtons[0]);

    expect(screen.getAllByText("Approved").length).toBeGreaterThanOrEqual(2);
  });

  it("switches to Concentration tab and displays HHI metrics", () => {
    render(<ProcurementExecutiveWorkspace />);

    const concTab = screen.getByRole("tab", { name: /supplier concentration \(hhi\)/i });
    fireEvent.click(concTab);

    expect(screen.getByText("HHI = 2,150")).toBeInTheDocument();
    expect(screen.getByText("HHI = 10,000")).toBeInTheDocument();
    expect(screen.getByText("Critical Single-Source Exposure")).toBeInTheDocument();
  });

  it("switches to Dual-Sourcing 70/30 Studio, updates volume split, and executes allocation", () => {
    render(<ProcurementExecutiveWorkspace />);

    const dualTab = screen.getByRole("tab", { name: /dual-sourcing 70\/30 studio/i });
    fireEvent.click(dualTab);

    expect(screen.getByText("70/30 Dual-Sourcing Allocation Simulator")).toBeInTheDocument();
    expect(screen.getByText("5800")).toBeInTheDocument(); // 70^2 + 30^2 = 4900 + 900 = 5800
    expect(screen.getByText("0.96%")).toBeInTheDocument(); // P(Stockout) = 8% * 12% = 0.0096 = 0.96%

    const execBtn = screen.getByRole("button", { name: /execute 70\/30 dual-sourcing split/i });
    fireEvent.click(execBtn);

    expect(screen.getByText(/Dual-sourcing contract split recorded/i)).toBeInTheDocument();
  });

  it("renders disabled Approve/Reject PO and Dual-Sourcing buttons with descriptive tooltips for unauthorized users", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "viewer@health.gov", roles: ["ProcurementViewer"] },
      hasAnyRole: () => false,
    });

    render(<ProcurementExecutiveWorkspace />);

    // Check Pipeline tab actions
    const pipelineTab = screen.getByRole("tab", { name: /procurement pipeline & approvals/i });
    fireEvent.click(pipelineTab);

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

    // Check Dual-Sourcing tab action
    const dualTab = screen.getByRole("tab", { name: /dual-sourcing 70\/30 studio/i });
    fireEvent.click(dualTab);

    const execBtn = screen.getByRole("button", { name: /execute 70\/30 dual-sourcing split/i });
    expect(execBtn).toBeDisabled();
    expect(execBtn).toHaveAttribute("aria-disabled", "true");
    expect(execBtn).toHaveAttribute(
      "title",
      "Requires ProcurementApprovalAccess or Manager authorization"
    );
  });
});
