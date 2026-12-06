import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PharmacistWorkspace } from "./PharmacistWorkspace";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("PharmacistWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { id: "user-pharm-01", email: "pharm@hospital.org", roles: ["StoreOfficer"] },
      hasAnyRole: (roles: string[]) => roles.includes("StoreOfficer"),
      canManageMedicineAndExpiry: () => true,
    });
  });

  it("renders workspace header, barcode search input, and metric tiles", () => {
    render(<PharmacistWorkspace />);

    expect(screen.getByText("Pharmacist & Store Professional Workspace")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/scan gs1 barcode \/ lot #\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText("Expiry Exposure <30d")).toBeInTheDocument();
    expect(screen.getByText("Active Lot Quarantines")).toBeInTheDocument();
  });

  it("filters batches by barcode search and allows immediate quarantine of lot", () => {
    render(<PharmacistWorkspace />);

    const searchInput = screen.getByPlaceholderText(/scan gs1 barcode \/ lot #\.\.\./i);
    fireEvent.change(searchInput, { target: { value: "LOT-OX" } });

    expect(screen.getByText("LOT-OX-2024A")).toBeInTheDocument();
    expect(screen.queryByText("LOT-CEF-8821C")).not.toBeInTheDocument();

    const quarantineBtn = screen.getByRole("button", { name: /quarantine lot/i });
    fireEvent.click(quarantineBtn);

    expect(screen.getByText("Quarantined")).toBeInTheDocument();
  });

  it("switches to Expiry Exposure & FEFO Timeline tab and proposes rescue transfer", () => {
    render(<PharmacistWorkspace />);

    const expiryTab = screen.getByRole("tab", { name: /expiry exposure & fefo timeline/i });
    fireEvent.click(expiryTab);

    expect(screen.getByText("FEFO Picking Prioritization Queue")).toBeInTheDocument();
    expect(screen.getByText(/Critical FEFO/i)).toBeInTheDocument();

    const rescueButtons = screen.getAllByRole("button", { name: /propose rescue transfer/i });
    fireEvent.click(rescueButtons[0]);

    expect(screen.getByText(/Expiry Rescue Transfer drafted to Central Depot/i)).toBeInTheDocument();
  });

  it("switches to Recall Alerts & Containment Radar tab and submits facility acknowledgment", async () => {
    render(<PharmacistWorkspace />);

    const recallTab = screen.getByRole("tab", { name: /recall alerts & containment radar/i });
    fireEvent.click(recallTab);

    expect(screen.getByText("GS1 Recall Containment Radar")).toBeInTheDocument();

    const ackBtn = screen.getByRole("button", { name: /submit facility acknowledgment/i });
    fireEvent.click(ackBtn);

    expect(screen.getByText("Facility Recall Containment Acknowledgment")).toBeInTheDocument();

    const sigInput = screen.getByPlaceholderText(/e\.g\. Dr\. Jane Doe/i);
    fireEvent.change(sigInput, { target: { value: "Dr. Jane Doe, PharmD #PH-98124" } });

    const submitBtn = screen.getByRole("button", { name: /sign & lock containment/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Facility Acknowledged & Locked")).toBeInTheDocument();
    });
  });

  it("switches to Formulary Logistics Matrix tab and renders anti-conflation guardrails", () => {
    render(<PharmacistWorkspace />);

    const formularyTab = screen.getByRole("tab", { name: /formulary logistics matrix/i });
    fireEvent.click(formularyTab);

    expect(screen.getByText(/Formulary Logistics & Verified Product Comparison/i)).toBeInTheDocument();
    expect(screen.getByText(/Anti-conflation guardrail: Zero therapeutic substitution claims/i)).toBeInTheDocument();
  });

  it("renders disabled Quarantine Lot button with tooltip when user lacks lot modification authority", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "user-viewer", email: "viewer@hospital.org", roles: ["Viewer"] },
      hasAnyRole: () => false,
      canManageMedicineAndExpiry: () => false,
    });

    render(<PharmacistWorkspace />);

    const searchInput = screen.getByPlaceholderText(/scan gs1 barcode \/ lot #\.\.\./i);
    fireEvent.change(searchInput, { target: { value: "LOT-OX" } });

    const quarantineBtn = screen.getByRole("button", { name: /quarantine lot/i });
    expect(quarantineBtn).toBeDisabled();
    expect(quarantineBtn).toHaveAttribute("aria-disabled", "true");
    expect(quarantineBtn).toHaveAttribute(
      "title",
      "Requires Pharmacist, StoreOfficer, or AddMedicineAndExpiryAccess authorization"
    );
  });
});

