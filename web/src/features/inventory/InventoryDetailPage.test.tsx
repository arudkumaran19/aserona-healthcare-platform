import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { InventoryDetailPage } from "./InventoryDetailPage";

const {
  mockGet,
  mockMedicine,
  mockTransactions,
  mockBatches,
  mockQuarantines,
  mockAdjust,
  mockReserve,
  mockUpdate,
  mockArchive,
} = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockMedicine: vi.fn(),
  mockTransactions: vi.fn(),
  mockBatches: vi.fn(),
  mockQuarantines: vi.fn(),
  mockAdjust: vi.fn(),
  mockReserve: vi.fn(),
  mockUpdate: vi.fn(),
  mockArchive: vi.fn(),
}));

vi.mock("../../services/inventoryApi", () => ({
  inventoryApi: {
    get: mockGet,
    medicine: mockMedicine,
    transactions: mockTransactions,
    batches: mockBatches,
    adjust: mockAdjust,
    reserve: mockReserve,
    archiveMedicine: mockArchive,
  },
  medicineApi: { update: mockUpdate },
}));

vi.mock("../../services/coldChainApi", () => ({
  coldChainApi: { getActiveQuarantines: mockQuarantines },
  getQuarantineBatchId: (r: { medicineBatchId?: string; batchId?: string }) => r.medicineBatchId ?? r.batchId ?? "",
  isQuarantineActive: (r: { status: string }) =>
    r.status === "ACTIVE" || r.status === "Quarantined" || r.status === "UnderInvestigation",
}));

describe("InventoryDetailPage workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({
      id: "inv-1",
      medicineId: "med-1",
      medicineName: "Insulin Glargine",
      facilityId: "fac-1",
      facilityName: "Central Hospital",
      quantityOnHand: 300,
      quantityReserved: 40,
      availableQuantity: 260,
      minimumStockLevel: 50,
      isBelowMinimum: false,
      isMedicineActive: true,
    });
    mockMedicine.mockResolvedValue({
      id: "med-1",
      code: "INSL-100",
      name: "Insulin Glargine",
      unit: "vial",
      minimumStockLevel: 50,
      isActive: true,
    });
    mockBatches.mockResolvedValue([
      {
        id: "batch-q",
        medicineId: "med-1",
        medicineName: "Insulin Glargine",
        facilityId: "fac-1",
        batchNumber: "BATCH-010",
        quantityOnHand: 100,
        expiryDateUtc: "2028-01-01T00:00:00Z",
        manufacturingDateUtc: "2025-01-01T00:00:00Z",
      },
      {
        id: "batch-ok",
        medicineId: "med-1",
        medicineName: "Insulin Glargine",
        facilityId: "fac-1",
        batchNumber: "BATCH-011",
        quantityOnHand: 200,
        expiryDateUtc: "2028-06-01T00:00:00Z",
        manufacturingDateUtc: "2025-02-01T00:00:00Z",
      },
    ]);
    mockQuarantines.mockResolvedValue([
      {
        id: "q-1",
        medicineBatchId: "batch-q",
        facilityId: "fac-1",
        reason: "Cold-chain excursion",
        status: "Quarantined",
        initiatedAtUtc: "2026-01-10T00:00:00Z",
      },
    ]);
    mockTransactions.mockResolvedValue([
      {
        id: "tx-1",
        createdAtUtc: "2026-01-05T10:00:00Z",
        type: "RECEIPT",
        quantity: 200,
        reason: "Stock received",
        balanceAfter: 300,
        batchNumber: "BATCH-011",
      },
    ]);
    mockAdjust.mockResolvedValue({});
    mockReserve.mockResolvedValue({});
  });

  function renderPage() {
    return render(
      <MemoryRouter initialEntries={["/inventory/inv-1"]}>
        <Routes>
          <Route path="/inventory/:id" element={<InventoryDetailPage />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it("excludes quarantined stock from allocatable available quantity and prevents over-reservation", async () => {
    renderPage();

    expect(await screen.findByText("Insulin Glargine")).toBeInTheDocument();
    // On hand 300 - Reserved 40 - Quarantined 100 = 160 Available
    expect(screen.getAllByText("160").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("BATCH-010")).toBeInTheDocument();
    expect(screen.getAllByText("BATCH-011").length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "180" } });
    fireEvent.change(screen.getByLabelText("Reservation Reason"), { target: { value: "ICU transfer" } });
    fireEvent.click(screen.getByRole("button", { name: "Reserve stock" }));

    expect(
      await screen.findByText(/cannot exceed allocatable available stock \(160\)/i)
    ).toBeInTheDocument();
    expect(mockReserve).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Reserve stock" }));
    await waitFor(() =>
      expect(mockReserve).toHaveBeenCalledWith({
        medicineId: "med-1",
        facilityId: "fac-1",
        quantity: 25,
        reason: "ICU transfer",
      })
    );
  });

  it("records audited stock adjustment and blocks adjustment below reserved quantity", async () => {
    renderPage();
    expect(await screen.findByText("Insulin Glargine")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Quantity delta (+/-)"), { target: { value: "-280" } });
    fireEvent.change(screen.getByLabelText("Audit Reason"), { target: { value: "Audit" } });
    fireEvent.click(screen.getByRole("button", { name: "Record adjustment" }));

    expect(
      await screen.findByText(/would reduce on-hand stock below reserved allocations/i)
    ).toBeInTheDocument();
    expect(mockAdjust).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Quantity delta (+/-)"), { target: { value: "-10" } });
    fireEvent.change(screen.getByLabelText("Audit Reason"), { target: { value: "Damaged vials" } });
    fireEvent.click(screen.getByRole("button", { name: "Record adjustment" }));

    await waitFor(() =>
      expect(mockAdjust).toHaveBeenCalledWith({
        medicineId: "med-1",
        facilityId: "fac-1",
        quantityDelta: -10,
        reason: "Damaged vials",
      })
    );
  });
});
