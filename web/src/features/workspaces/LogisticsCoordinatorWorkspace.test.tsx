import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { LogisticsCoordinatorWorkspace } from "./LogisticsCoordinatorWorkspace";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("LogisticsCoordinatorWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "logistics@aserona.com", roles: ["LogisticsCoordinator"] },
      hasAnyRole: (roles: string[]) => roles.includes("LogisticsCoordinator"),
    });
  });

  it("renders workspace header and metric tiles with payload and shipment counts", () => {
    render(<LogisticsCoordinatorWorkspace />);

    expect(screen.getByText("Logistics Coordinator Workspace")).toBeInTheDocument();
    expect(screen.getByText("Active In-Transit Shipments")).toBeInTheDocument();
    expect(screen.getByText("Average Fleet Payload")).toBeInTheDocument();
    expect(screen.getByText("BLE Thermal Corridor")).toBeInTheDocument();
  });

  it("renders active shipments with waybill, payload capacity, and BLE temperature", () => {
    render(<LogisticsCoordinatorWorkspace />);

    expect(screen.getByText("SHP-2026-0812")).toBeInTheDocument();
    expect(screen.getAllByText(/Central Pharmaceutical Depot/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/4\.6°C/i)).toBeInTheDocument();
  });

  it("switches to Fleet Payload tab and displays vehicle capacity utilization", () => {
    render(<LogisticsCoordinatorWorkspace />);

    const fleetTab = screen.getByRole("tab", { name: /fleet payload & vehicle capacity/i });
    fireEvent.click(fleetTab);

    expect(screen.getByText(/Fleet #3: Refrigerated Rigid Truck/i)).toBeInTheDocument();
    expect(screen.getByText("81.4% Payload Mass")).toBeInTheDocument();
    expect(screen.getByText(/Under-Utilized Backhaul Warning/i)).toBeInTheDocument();
  });

  it("switches to Route Optimization tab, renders EcoLogisticsPanel, and dispatches milk-run", async () => {
    render(<LogisticsCoordinatorWorkspace />);

    const routesTab = screen.getByRole("tab", { name: /route optimization & ecologistics/i });
    fireEvent.click(routesTab);

    expect(screen.getByText(/Green Freight & GLEC v3\.0 \/ ISO 14083 Accounting/i)).toBeInTheDocument();
    expect(screen.getByText(/Route Optimization & Carbon Reduction Studio/i)).toBeInTheDocument();

    const dispatchBtn = screen.getByRole("button", { name: /dispatch optimized milk-run/i });
    fireEvent.click(dispatchBtn);

    await waitFor(() => {
      expect(screen.getByText("Milk-Run Dispatched & Courier Notified")).toBeInTheDocument();
    });
  });

  it("switches to Reverse Logistics tab and displays quarantined batch manifests", () => {
    render(<LogisticsCoordinatorWorkspace />);

    const reverseTab = screen.getByRole("tab", { name: /reverse logistics & quarantine manifests/i });
    fireEvent.click(reverseTab);

    expect(screen.getByText("Reverse Logistics & Destruction Return Manifests")).toBeInTheDocument();
    expect(screen.getByText("REV-2026-019")).toBeInTheDocument();
    expect(screen.getByText(/Regulatory Recall Class I/i)).toBeInTheDocument();
  });

  it("renders disabled Dispatch Milk-Run button with tooltip and tactile style when unauthorized", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "viewer@aserona.com", roles: ["Viewer"] },
      hasAnyRole: () => false,
    });

    render(<LogisticsCoordinatorWorkspace />);

    const routesTab = screen.getByRole("tab", { name: /route optimization & ecologistics/i });
    fireEvent.click(routesTab);

    const dispatchBtn = screen.getByRole("button", { name: /dispatch optimized milk-run/i });
    expect(dispatchBtn).toBeDisabled();
    expect(dispatchBtn).toHaveAttribute("aria-disabled", "true");
    expect(dispatchBtn).toHaveAttribute(
      "title",
      "Requires LogisticsCoordinator or Administrator authorization"
    );
  });
});
