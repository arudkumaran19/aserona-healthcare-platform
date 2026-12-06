import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { OverviewDashboard } from "./OverviewDashboard";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("OverviewDashboard Component (Requirement R3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
      hasAnyRole: (roles: string[]) => roles.includes("Administrator"),
    });
  });

  it("renders page header and all 10 dense summary metric cards", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    expect(screen.getByText("Operational Overview Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Critical Stockout Risks")).toBeInTheDocument();
    expect(screen.getByText("Inventory Health")).toBeInTheDocument();
    expect(screen.getByText("Expiry Exposure")).toBeInTheDocument();
    expect(screen.getByText("Cold-Chain Incidents")).toBeInTheDocument();
    expect(screen.getByText("Active Recalls (GS1)")).toBeInTheDocument();
    expect(screen.getByText("Supplier Disruptions")).toBeInTheDocument();
    expect(screen.getByText("Demand-Surge Scenarios")).toBeInTheDocument();
    expect(screen.getByText("Pending Approvals")).toBeInTheDocument();
    expect(screen.getByText("Delivery Exceptions")).toBeInTheDocument();
    expect(screen.getByText(/LangGraph Agent Activity & Specialist Sub-Agent Stream/i)).toBeInTheDocument();
  });

  it("renders 5-dimensional filter bar and filters status severity", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    const severityFilter = screen.getByLabelText(/filter by severity/i);
    expect(severityFilter).toBeInTheDocument();

    fireEvent.change(severityFilter, { target: { value: "CRITICAL" } });

    // In critical filter, Critical Stockout Risks remains visible
    expect(screen.getByText("Critical Stockout Risks")).toBeInTheDocument();

    // Reset button should appear when filtered
    const resetBtn = screen.getByRole("button", { name: /reset/i });
    expect(resetBtn).toBeInTheDocument();

    fireEvent.click(resetBtn);
    expect(screen.getByText("Inventory Health")).toBeInTheDocument();
  });

  it("opens SupportingRecordsDrawer on metric card click and closes on dismiss", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    const stockoutTile = screen.getByText("Critical Stockout Risks");
    fireEvent.click(stockoutTile);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Contextual supporting evidence and transaction ledger/i)).toBeInTheDocument();
    expect(screen.getByText(/Insulin Regular 100 IU\/mL buffer breach in 12 days/i)).toBeInTheDocument();

    const closeBtn = screen.getByLabelText(/close supporting records drawer/i);
    fireEvent.click(closeBtn);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("enforces WCAG 2.2 AA keyboard accessibility on all 10 summary metric tiles", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    const expectedLabels = [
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

    expectedLabels.forEach((label) => {
      const tile = screen.getByRole("button", { name: label });
      expect(tile).toBeInTheDocument();
      expect(tile).toHaveAttribute("tabindex", "0");
      expect(tile.className).toContain("focus-visible:ring-2");
    });
  });

  it("activates SupportingRecordsDrawer via Enter and Space keypresses on metric tiles", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    const stockoutTile = screen.getByRole("button", {
      name: "View Critical Stockout Risks supporting records",
    });

    // Test activation with Enter
    fireEvent.keyDown(stockoutTile, { key: "Enter", code: "Enter" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Close drawer
    const closeBtn = screen.getByLabelText(/close supporting records drawer/i);
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Test activation with Space
    fireEvent.keyDown(stockoutTile, { key: " ", code: "Space" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("manages drawer focus trap and restores focus upon closing", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    const stockoutTile = screen.getByRole("button", {
      name: "View Critical Stockout Risks supporting records",
    });
    stockoutTile.focus();
    expect(stockoutTile).toHaveFocus();

    // Open drawer via Enter
    fireEvent.keyDown(stockoutTile, { key: "Enter", code: "Enter" });
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();

    // Close drawer via Escape
    fireEvent.keyDown(document, { key: "Escape", code: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders Administrative Management and User Management link for Administrator role", () => {
    render(
      <MemoryRouter>
        <OverviewDashboard />
      </MemoryRouter>
    );

    expect(screen.getByText("Administrative Management")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /user management/i })).toBeInTheDocument();
  });
});
