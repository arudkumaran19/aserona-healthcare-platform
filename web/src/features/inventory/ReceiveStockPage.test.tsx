import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ReceiveStockPage } from "./ReceiveStockPage";

const { mockMedicines, mockFacilities, mockReceive, mockVerifyAsn, mockVerifyAsnScanned, mockConfirmAsn } =
  vi.hoisted(() => ({
    mockMedicines: vi.fn(),
    mockFacilities: vi.fn(),
    mockReceive: vi.fn(),
    mockVerifyAsn: vi.fn(),
    mockVerifyAsnScanned: vi.fn(),
    mockConfirmAsn: vi.fn(),
  }));

vi.mock("../../services/inventoryApi", () => ({
  inventoryApi: {
    medicines: mockMedicines,
    facilities: mockFacilities,
    receive: mockReceive,
    verifyAsnByTracking: mockVerifyAsn,
    verifyAsnScanned: mockVerifyAsnScanned,
    confirmAsnReceiving: mockConfirmAsn,
  },
}));

function renderReceivePage() {
  return render(
    <MemoryRouter>
      <ReceiveStockPage />
    </MemoryRouter>
  );
}

describe("ReceiveStockPage batch validation and receiving workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMedicines.mockResolvedValue([
      { id: "medicine-1", name: "Vitamin C", code: "VITC-DEMO", unit: "tablet", minimumStockLevel: 10, isActive: true },
    ]);
    mockFacilities.mockResolvedValue([
      { id: "facility-1", name: "Central Facility", code: "CENTRAL", isActive: true },
    ]);
    mockReceive.mockResolvedValue({
      id: "inv-1",
      medicineId: "medicine-1",
      medicineName: "Vitamin C",
      facilityId: "facility-1",
      facilityName: "Central Facility",
      quantityOnHand: 50,
      quantityReserved: 0,
      availableQuantity: 50,
      minimumStockLevel: 10,
      isBelowMinimum: false,
      isMedicineActive: true,
    });
    mockVerifyAsn.mockResolvedValue({
      deliveryId: "del-1",
      purchaseOrderId: "po-1",
      trackingNumber: "TRK-2026-01",
      supplierId: "sup-1",
      supplierName: "MedSupply Corp",
      facilityId: "facility-1",
      facilityName: "Central Facility",
      deliveryStatus: "InTransit",
      isMatching: true,
      canReceive: true,
      discrepancies: [],
      items: [
        {
          medicineId: "medicine-1",
          medicineCode: "VITC-DEMO",
          medicineName: "Vitamin C",
          batchNumber: "BATCH-009",
          expiryDateUtc: "2027-06-30T00:00:00Z",
          manufacturingDateUtc: "2025-06-30T00:00:00Z",
          expectedQuantity: 100,
          scannedQuantity: 100,
          hasDiscrepancy: false,
        },
      ],
      verifiedAtUtc: "2026-06-01T10:00:00Z",
    });
    mockConfirmAsn.mockResolvedValue({
      deliveryId: "del-1",
      purchaseOrderId: "po-1",
      status: "Delivered",
      receivedBatchesCount: 1,
      totalUnitsReceived: 95,
      message: "Confirmed",
      receivedAtUtc: "2026-06-01T10:05:00Z",
    });
  });

  it.each([
    "ABC345",
    "ABC 123",
    "--ABC 124",
    "-ABC123",
    "@@@",
    "",
    " ",
    "-1",
    "BATCH-1",
    "BATCH-1234",
    "BATCH-ABC",
    "batch-001",
    "A".repeat(51),
  ])("shows an error and blocks the API for invalid batch %j", async (batchNumber) => {
    renderReceivePage();
    const input = await screen.findByLabelText("Batch number");
    fireEvent.change(input, { target: { value: batchNumber } });
    fireEvent.blur(input);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Batch number must follow the format BATCH-###, for example BATCH-001."
    );
    fireEvent.click(screen.getByRole("button", { name: "Record receipt" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Batch number/);
    expect(mockReceive).not.toHaveBeenCalled();
  });

  it.each(["BATCH-001", "BATCH-002", "BATCH-123"])("submits valid batch %s", async (batchNumber) => {
    renderReceivePage();
    fireEvent.change(await screen.findByLabelText("Batch number"), { target: { value: batchNumber } });
    fireEvent.change(screen.getByLabelText("manufacturingDate"), { target: { value: "2025-01-01" } });
    fireEvent.change(screen.getByLabelText("expiryDate"), { target: { value: "2026-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Record receipt" }));
    await waitFor(() => expect(mockReceive).toHaveBeenCalledTimes(1));
    expect(mockReceive.mock.calls[0][0].batchNumber).toBe(batchNumber);
  });

  it("parses GS1 DataMatrix input to populate batch and expiry fields", async () => {
    renderReceivePage();
    const scanInput = await screen.findByLabelText("GS1 DataMatrix scan input");
    fireEvent.change(scanInput, { target: { value: "(01)00300012345671(17)270630(10)BATCH-888" } });
    fireEvent.click(screen.getByRole("button", { name: /Parse Lot & Expiry/i }));

    expect(screen.getByLabelText("Batch number")).toHaveValue("BATCH-888");
    expect(screen.getByLabelText("expiryDate")).toHaveValue("2027-06-30");
  });

  it("supports Supplier ASN Dispatch Verification distinguishing expected vs physically verified quantity", async () => {
    renderReceivePage();
    fireEvent.click(await screen.findByRole("tab", { name: /Supplier ASN Dispatch Verification/i }));

    fireEvent.change(screen.getByLabelText("ASN Tracking Number"), { target: { value: "TRK-2026-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify Dispatch Manifest" }));

    expect(await screen.findByText("MedSupply Corp")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Verified quantity for Vitamin C"), { target: { value: "95" } });
    fireEvent.change(screen.getByLabelText(/Dock Inspection Notes/i), { target: { value: "5 vials damaged on pallet" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Physical Receipt" }));

    await waitFor(() =>
      expect(mockConfirmAsn).toHaveBeenCalledWith(
        expect.objectContaining({
          deliveryId: "del-1",
          inspectionNotes: "5 vials damaged on pallet",
          receivedItems: [
            expect.objectContaining({
              medicineId: "medicine-1",
              batchNumber: "BATCH-009",
              scannedQuantity: 95,
            }),
          ],
        })
      )
    );
    expect(await screen.findByText(/95 units across 1 batch\(es\)/i)).toBeInTheDocument();
  });
});
