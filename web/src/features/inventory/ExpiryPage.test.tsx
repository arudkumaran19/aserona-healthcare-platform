import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ExpiryPage } from "./ExpiryPage";

const { mockExpiring, mockFacilities, mockQuarantines, mockRescueRecs, mockProposeRescue } = vi.hoisted(() => ({
  mockExpiring: vi.fn(),
  mockFacilities: vi.fn(),
  mockQuarantines: vi.fn(),
  mockRescueRecs: vi.fn(),
  mockProposeRescue: vi.fn(),
}));

vi.mock("../../services/inventoryApi", () => ({
  inventoryApi: {
    expiring: mockExpiring,
    facilities: mockFacilities,
    expiryRescueRecommendations: mockRescueRecs,
    proposeExpiryRescue: mockProposeRescue,
  },
}));

vi.mock("../../services/coldChainApi", () => ({
  coldChainApi: { getActiveQuarantines: mockQuarantines },
  getQuarantineBatchId: (r: { medicineBatchId?: string; batchId?: string }) => r.medicineBatchId ?? r.batchId ?? "",
  isQuarantineActive: (r: { status: string }) =>
    r.status === "ACTIVE" || r.status === "Quarantined" || r.status === "UnderInvestigation",
}));

describe("ExpiryPage FEFO and Expiry Rescue workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFacilities.mockResolvedValue([
      { id: "fac-1", code: "NHC", name: "National Hospital", address: "Colombo", isActive: true },
      { id: "fac-2", code: "KGH", name: "Kandy General", address: "Kandy", isActive: true },
    ]);
    mockExpiring.mockResolvedValue([
      {
        id: "batch-q",
        medicineId: "med-1",
        medicineName: "Heparin Sodium",
        facilityId: "fac-1",
        batchNumber: "BATCH-050",
        quantityOnHand: 80,
        expiryDateUtc: new Date(Date.now() + 12 * 86400000).toISOString(),
        manufacturingDateUtc: "2024-06-01T00:00:00Z",
      },
      {
        id: "batch-ok",
        medicineId: "med-2",
        medicineName: "Ceftriaxone 1g",
        facilityId: "fac-1",
        batchNumber: "BATCH-051",
        quantityOnHand: 150,
        expiryDateUtc: new Date(Date.now() + 20 * 86400000).toISOString(),
        manufacturingDateUtc: "2024-07-01T00:00:00Z",
      },
    ]);
    mockQuarantines.mockResolvedValue([
      {
        id: "q-50",
        medicineBatchId: "batch-q",
        facilityId: "fac-1",
        reason: "Cold-chain hold",
        status: "Quarantined",
      },
    ]);
    mockRescueRecs.mockResolvedValue([
      {
        medicineId: "med-2",
        medicineName: "Ceftriaxone 1g",
        medicineCode: "CEFT-100",
        batchId: "batch-ok",
        batchNumber: "BATCH-051",
        expiryDateUtc: new Date(Date.now() + 20 * 86400000).toISOString(),
        daysUntilExpiry: 20,
        urgency: "CRITICAL",
        sourceFacilityId: "fac-1",
        sourceFacilityName: "National Hospital",
        quantityAtRisk: 150,
        donorMinRetentionThreshold: 50,
        safeTransferableQuantity: 100,
        candidateRecipientFacilityId: "fac-2",
        candidateRecipientFacilityName: "Kandy General",
        recipientDailyBurnRate: 10,
        recipientDaysOfSupply: 2,
        distanceKm: 115.4,
        estimatedTransitMinutes: 150,
        recommendedTransferQuantity: 100,
        rationale: "Recipient critical need",
      },
    ]);
    mockProposeRescue.mockResolvedValue({
      transferId: "tr-1",
      transferNumber: "TR-2026-0901",
      status: "Proposed",
      quantityProposed: 100,
      message: "Proposed",
    });
  });

  it("marks quarantined expiring batches as Blocked and proposes FEFO rescue transfer with confirmation", async () => {
    render(
      <MemoryRouter>
        <ExpiryPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Expiry Watch & Rescue")).toBeInTheDocument();
    expect(screen.getByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText("Quarantined")).toBeInTheDocument();
    expect(screen.getByText(/Expiry Rescue Recommendations/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Propose rescue transfer" }));
    fireEvent.click(await screen.findByRole("button", { name: "Submit transfer proposal" }));

    await waitFor(() =>
      expect(mockProposeRescue).toHaveBeenCalledWith(
        expect.objectContaining({
          medicineId: "med-2",
          batchId: "batch-ok",
          sourceFacilityId: "fac-1",
          recipientFacilityId: "fac-2",
          quantity: 100,
        })
      )
    );
    expect(await screen.findByText(/TR-2026-0901/i)).toBeInTheDocument();
  });
});
