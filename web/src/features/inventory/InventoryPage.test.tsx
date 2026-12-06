import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { InventoryPage } from "./InventoryPage";

const { mockList, mockMedicines, mockFacilities, mockBatches, mockCreate, mockQuarantines, mockLookupBatch } =
  vi.hoisted(() => ({
    mockList: vi.fn(),
    mockMedicines: vi.fn(),
    mockFacilities: vi.fn(),
    mockBatches: vi.fn(),
    mockCreate: vi.fn(),
    mockQuarantines: vi.fn(),
    mockLookupBatch: vi.fn(),
  }));

vi.mock("../../services/inventoryApi", () => ({
  inventoryApi: {
    list: mockList,
    medicines: mockMedicines,
    facilities: mockFacilities,
    batches: mockBatches,
    lookupBatch: mockLookupBatch,
  },
  medicineApi: { create: mockCreate },
}));

vi.mock("../../services/coldChainApi", () => ({
  coldChainApi: { getActiveQuarantines: mockQuarantines },
  getQuarantineBatchId: (r: { medicineBatchId?: string; batchId?: string }) => r.medicineBatchId ?? r.batchId ?? "",
  isQuarantineActive: (r: { status: string }) =>
    r.status === "ACTIVE" || r.status === "Quarantined" || r.status === "UnderInvestigation",
}));

vi.mock("./InventoryAgentPanel", () => ({ InventoryAgentPanel: () => null }));

describe("InventoryPage component & workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue([]);
    mockMedicines.mockResolvedValue([]);
    mockFacilities.mockResolvedValue([]);
    mockBatches.mockResolvedValue([]);
    mockCreate.mockResolvedValue({});
    mockQuarantines.mockResolvedValue([]);
  });

  it("shows field errors and does not call the API for an invalid code on submit", async () => {
    render(<MemoryRouter><InventoryPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /add medicine/i }));
    fireEvent.change(screen.getByLabelText("Medicine code"), { target: { value: "PARA500" } });
    fireEvent.change(screen.getByLabelText("Medicine name"), { target: { value: "Paracetamol" } });
    fireEvent.click(screen.getByRole("button", { name: "Create medicine" }));

    expect(await screen.findByText("Medicine code must follow the format MEDICINE-###, for example PARA-500.")).toBeInTheDocument();
    await waitFor(() => expect(mockCreate).not.toHaveBeenCalled());
  });

  it("renders 6 KPI cards and excludes backend-quarantined batches from Available Units", async () => {
    mockMedicines.mockResolvedValue([
      { id: "med-1", name: "Amoxicillin", code: "AMOX-500", unit: "capsule", minimumStockLevel: 100, isActive: true },
    ]);
    mockFacilities.mockResolvedValue([
      { id: "fac-1", name: "National Hospital", code: "NHC", address: "Colombo", isActive: true },
    ]);
    mockList.mockResolvedValue([
      {
        id: "inv-1",
        medicineId: "med-1",
        medicineName: "Amoxicillin 500mg",
        facilityId: "fac-1",
        facilityName: "National Hospital",
        quantityOnHand: 500,
        quantityReserved: 50,
        availableQuantity: 450,
        minimumStockLevel: 100,
        isBelowMinimum: false,
        isMedicineActive: true,
      },
    ]);
    mockBatches.mockResolvedValue([
      {
        id: "batch-1",
        medicineId: "med-1",
        medicineName: "Amoxicillin 500mg",
        facilityId: "fac-1",
        batchNumber: "BATCH-001",
        quantityOnHand: 200,
        expiryDateUtc: "2027-12-31T00:00:00Z",
        manufacturingDateUtc: "2025-01-01T00:00:00Z",
      },
    ]);
    mockQuarantines.mockResolvedValue([
      {
        id: "q-1",
        medicineBatchId: "batch-1",
        facilityId: "fac-1",
        reason: "Temperature excursion above 8C",
        status: "Quarantined",
        initiatedAtUtc: "2026-02-01T00:00:00Z",
      },
    ]);

    render(<MemoryRouter><InventoryPage /></MemoryRouter>);

    expect(await screen.findByText("Facility Inventory Management")).toBeInTheDocument();
    const kpiRegion = screen.getByRole("region", { name: "Inventory overview" });
    expect(within(kpiRegion).getByText("Active Medicines")).toBeInTheDocument();
    expect(within(kpiRegion).getByText("Facilities")).toBeInTheDocument();
    expect(within(kpiRegion).getByText("Units on Hand")).toBeInTheDocument();
    expect(within(kpiRegion).getByText("Available Units")).toBeInTheDocument();
    expect(within(kpiRegion).getByText("Low Stock")).toBeInTheDocument();
    expect(within(kpiRegion).getByText("Quarantined Lots")).toBeInTheDocument();

    // Available units must exclude the 200 quarantined units:
    // 500 OnHand - 50 Reserved - 200 Quarantined = 250 Available!
    expect(within(kpiRegion).getByText("250")).toBeInTheDocument();
    expect(screen.getAllByText("250").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Quarantine \(200\)/i)).toBeInTheDocument();
  });

  it("filters inventory balances by associated batch number and supports pagination toolbar", async () => {
    mockMedicines.mockResolvedValue([
      { id: "med-1", name: "Amoxicillin", code: "AMOX-500", unit: "capsule", minimumStockLevel: 100, isActive: true },
      { id: "med-2", name: "Ceftriaxone", code: "CEFT-100", unit: "vial", minimumStockLevel: 50, isActive: true },
    ]);
    mockFacilities.mockResolvedValue([
      { id: "fac-1", name: "National Hospital", code: "NHC", address: "Colombo", isActive: true },
    ]);
    mockList.mockResolvedValue([
      {
        id: "inv-1",
        medicineId: "med-1",
        medicineName: "Amoxicillin 500mg",
        facilityId: "fac-1",
        facilityName: "National Hospital",
        quantityOnHand: 500,
        quantityReserved: 0,
        availableQuantity: 500,
        minimumStockLevel: 100,
        isBelowMinimum: false,
        isMedicineActive: true,
      },
      {
        id: "inv-2",
        medicineId: "med-2",
        medicineName: "Ceftriaxone 1g",
        facilityId: "fac-1",
        facilityName: "National Hospital",
        quantityOnHand: 200,
        quantityReserved: 0,
        availableQuantity: 200,
        minimumStockLevel: 50,
        isBelowMinimum: false,
        isMedicineActive: true,
      },
    ]);
    mockBatches.mockResolvedValue([
      {
        id: "batch-1",
        medicineId: "med-1",
        medicineName: "Amoxicillin 500mg",
        facilityId: "fac-1",
        batchNumber: "BATCH-777",
        quantityOnHand: 500,
        expiryDateUtc: "2027-12-31T00:00:00Z",
        manufacturingDateUtc: "2025-01-01T00:00:00Z",
      },
    ]);

    render(<MemoryRouter><InventoryPage /></MemoryRouter>);

    expect(await screen.findByText("Ceftriaxone 1g")).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 1/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Search medicine name, code, facility, or batch/i), {
      target: { value: "BATCH-777" },
    });

    expect(screen.getByText("Amoxicillin 500mg")).toBeInTheDocument();
    expect(screen.queryByText("Ceftriaxone 1g")).not.toBeInTheDocument();
  });
});
