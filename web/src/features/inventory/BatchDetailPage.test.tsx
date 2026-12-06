import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { BatchDetailPage } from "./BatchDetailPage";

const {
  mockBatch,
  mockFacilities,
  mockList,
  mockMedicine,
  mockBatches,
  mockTransactions,
  mockActiveQuarantines,
  mockObservations,
  mockQuarantineBatch,
  mockResolveQuarantine,
  mockRetireBatch,
  mockTransferList,
} = vi.hoisted(() => ({
  mockBatch: vi.fn(),
  mockFacilities: vi.fn(),
  mockList: vi.fn(),
  mockMedicine: vi.fn(),
  mockBatches: vi.fn(),
  mockTransactions: vi.fn(),
  mockActiveQuarantines: vi.fn(),
  mockObservations: vi.fn(),
  mockQuarantineBatch: vi.fn(),
  mockResolveQuarantine: vi.fn(),
  mockRetireBatch: vi.fn(),
  mockTransferList: vi.fn(),
}));

vi.mock("../../services/inventoryApi", () => ({
  inventoryApi: {
    batch: mockBatch,
    facilities: mockFacilities,
    list: mockList,
    medicine: mockMedicine,
    batches: mockBatches,
    transactions: mockTransactions,
    retireBatch: mockRetireBatch,
    adjust: vi.fn(),
    verifyTraceabilityProduct: vi.fn(),
  },
}));

vi.mock("../../services/coldChainApi", () => ({
  coldChainApi: {
    getActiveQuarantines: mockActiveQuarantines,
    getObservations: mockObservations,
    quarantineBatch: mockQuarantineBatch,
    resolveQuarantine: mockResolveQuarantine,
  },
  getQuarantineBatchId: (r: { medicineBatchId?: string; batchId?: string }) => r.medicineBatchId ?? r.batchId ?? "",
  getQuarantineReason: (r: { reason?: string; quarantineReason?: string }) => r.reason ?? r.quarantineReason ?? "",
  getQuarantineInitiatedAt: (r: { initiatedAtUtc?: string; quarantinedAtUtc?: string }) =>
    r.initiatedAtUtc ?? r.quarantinedAtUtc ?? "",
  isQuarantineActive: (r: { status: string }) =>
    r.status === "ACTIVE" || r.status === "Quarantined" || r.status === "UnderInvestigation",
  getObservationTimestamp: (o: { observationTimeUtc?: string; recordedAtUtc?: string }) =>
    o.observationTimeUtc ?? o.recordedAtUtc ?? "",
}));

vi.mock("../../services/redistributionApi", () => ({
  redistributionApi: {
    getTransfers: mockTransferList,
  },
}));

describe("BatchDetailPage traceability and quarantine workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBatch.mockResolvedValue({
      id: "batch-1",
      medicineId: "med-1",
      medicineName: "Pneumococcal Vaccine",
      facilityId: "fac-1",
      batchNumber: "BATCH-301",
      quantityOnHand: 120,
      expiryDateUtc: "2028-04-10T00:00:00Z",
      manufacturingDateUtc: "2025-04-10T00:00:00Z",
    });
    mockMedicine.mockResolvedValue({
      id: "med-1",
      code: "PNEU-010",
      name: "Pneumococcal Vaccine",
      unit: "dose",
      minimumStockLevel: 40,
      isActive: true,
    });
    mockFacilities.mockResolvedValue([
      { id: "fac-1", code: "NHC", name: "Central Acute Store", address: "Ward 4", isActive: true },
    ]);
    mockList.mockResolvedValue([
      {
        id: "inv-1",
        medicineId: "med-1",
        medicineName: "Pneumococcal Vaccine",
        facilityId: "fac-1",
        facilityName: "Central Acute Store",
        quantityOnHand: 220,
        quantityReserved: 20,
        availableQuantity: 200,
        minimumStockLevel: 40,
        isBelowMinimum: false,
        isMedicineActive: true,
      },
    ]);
    mockBatches.mockResolvedValue([
      {
        id: "batch-1",
        medicineId: "med-1",
        medicineName: "Pneumococcal Vaccine",
        facilityId: "fac-1",
        batchNumber: "BATCH-301",
        quantityOnHand: 120,
        expiryDateUtc: "2028-04-10T00:00:00Z",
        manufacturingDateUtc: "2025-04-10T00:00:00Z",
      },
    ]);
    mockActiveQuarantines.mockResolvedValue([]);
    mockObservations.mockResolvedValue([
      {
        id: "obs-1",
        facilityId: "fac-1",
        medicineId: "med-1",
        medicineBatchId: "batch-1",
        batchNumber: "BATCH-301",
        storageZone: "Fridge B-2",
        recordedTemperature: 4.4,
        minThreshold: 2.0,
        maxThreshold: 8.0,
        isExcursion: false,
        observationTimeUtc: "2026-06-01T10:00:00Z",
      },
    ]);
    mockTransactions.mockResolvedValue([]);
    mockTransferList.mockResolvedValue([]);
    mockQuarantineBatch.mockResolvedValue({ id: "q-1" });
    mockResolveQuarantine.mockResolvedValue({ id: "q-1" });
  });

  function renderPage() {
    return render(
      <MemoryRouter initialEntries={["/batches/batch-1"]}>
        <Routes>
          <Route path="/batches/:id" element={<BatchDetailPage />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it("renders real cold-chain sensor data and supports initiating batch quarantine", async () => {
    renderPage();

    expect(await screen.findByText("Pneumococcal Vaccine")).toBeInTheDocument();
    expect(screen.getAllByText(/Fridge B-2/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText("4.4°C").length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Quarantine Reason"), {
      target: { value: "Door seal alarm check" },
    });
    fireEvent.change(screen.getByLabelText("Storage Hold Zone (Optional)"), {
      target: { value: "Hold Bay Q-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Place batch in quarantine" }));

    await waitFor(() =>
      expect(mockQuarantineBatch).toHaveBeenCalledWith(
        "batch-1",
        "Door seal alarm check",
        "Hold Bay Q-1"
      )
    );
  });

  it("executes authorized quarantine release with ConfirmDialog", async () => {
    mockActiveQuarantines.mockResolvedValue([
      {
        id: "q-99",
        medicineBatchId: "batch-1",
        facilityId: "fac-1",
        reason: "Pending excursion check",
        status: "Quarantined",
        initiatedAtUtc: "2026-06-01T08:00:00Z",
      },
    ]);

    renderPage();

    expect(
      await screen.findByText(/Batch Segregated Under Active Quarantine/i)
    ).toBeInTheDocument();
    // 220 OnHand - 20 Reserved - 120 Quarantined = 80 allocatable
    expect(screen.getByText("80")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Quality Assurance & Disposition Rationale/i), {
      target: { value: "Manufacturer stability confirmed within MKT tolerance" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Release from quarantine" }));
    fireEvent.click(await screen.findByRole("button", { name: "Authorize release" }));

    await waitFor(() =>
      expect(mockResolveQuarantine).toHaveBeenCalledWith("q-99", {
        dispositionAction: "RELEASED",
        resolutionNotes: "Manufacturer stability confirmed within MKT tolerance",
      })
    );
  });
});
