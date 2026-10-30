import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { SupplierPortalPage } from "./SupplierPortalPage";
import { supplierPortalApi } from "../../services/supplierPortalApi";

vi.mock("../../services/supplierPortalApi", () => ({
  supplierPortalApi: {
    getProfile: vi.fn(),
    getPurchaseOrders: vi.fn(),
    getPurchaseOrderById: vi.fn(),
    updateDeliveryDate: vi.fn(),
    submitAsn: vi.fn(),
    getDeliveries: vi.fn(),
  },
}));

const mockProfile = {
  id: "d1000001-0000-4000-8000-000000000001",
  name: "MedPharma Supplies Ltd",
  contactPerson: "Rajesh Kumar",
  email: "supplier@aserona.com",
  phone: "+91-9876543210",
  address: "142 Industrial Estate, Mumbai",
  leadTimeDays: 7,
  isActive: true,
};

const mockOrders = [
  {
    id: "d2000001-0000-4000-8000-000000000001",
    facilityId: "11111111-1111-1111-1111-111111111111",
    facilityName: "Central Facility",
    facilityAddress: "Demo address",
    status: "Approved",
    requestedAt: "2026-10-15T00:00:00Z",
    approvedAt: "2026-10-17T00:00:00Z",
    expectedAt: undefined,
    itemsCount: 2,
    totalAmount: 1300.0,
    deliveries: [],
  },
  {
    id: "d2000005-0000-4000-8000-000000000005",
    facilityId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    facilityName: "Westgate Public Dispensary",
    facilityAddress: "41 Market Street",
    status: "Rejected",
    requestedAt: "2026-10-10T00:00:00Z",
    approvedAt: undefined,
    expectedAt: undefined,
    itemsCount: 1,
    totalAmount: 1150.0,
    deliveries: [],
  },
];

const mockDeliveries = [
  {
    id: "deliv-101",
    trackingNumber: "TRK-2026-001",
    carrierName: "DHL Express",
    status: "Dispatched",
    dispatchedAt: "2026-10-20T08:00:00Z",
    expectedAt: "2026-10-25T14:00:00Z",
    deliveredAt: undefined,
    notes: "Temperature controlled",
  },
];

describe("SupplierPortalPage - Stage E B2B Collaboration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(supplierPortalApi.getProfile).mockResolvedValue(mockProfile);
    vi.mocked(supplierPortalApi.getPurchaseOrders).mockResolvedValue(mockOrders);
    vi.mocked(supplierPortalApi.getDeliveries).mockResolvedValue(mockDeliveries);
  });

  it("renders supplier profile banner and KPI metrics", async () => {
    render(
      <BrowserRouter>
        <SupplierPortalPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText("MedPharma Supplies Ltd").length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getByText("Verified Commercial Supplier")).toBeInTheDocument();
    expect(screen.getByText("Awarded Orders")).toBeInTheDocument();
    expect(screen.getByText("Awaiting Dispatch")).toBeInTheDocument();
    expect(screen.getByText("In-Transit ASNs")).toBeInTheDocument();
  });

  it("renders awarded purchase orders and action buttons", async () => {
    render(
      <BrowserRouter>
        <SupplierPortalPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("#d2000001")).toBeInTheDocument();
    });

    expect(screen.getByText("Central Facility")).toBeInTheDocument();
    expect(screen.getByText("Westgate Public Dispensary")).toBeInTheDocument();
    expect(screen.getByText("Submit ASN")).toBeInTheDocument();
    expect(screen.getByText("Set ETA")).toBeInTheDocument();
  });

  it("opens Advance Shipping Notice modal when Submit ASN is clicked", async () => {
    render(
      <BrowserRouter>
        <SupplierPortalPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Submit ASN")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Submit ASN"));

    await waitFor(() => {
      expect(screen.getByText("Advance Shipping Notice (ASN)")).toBeInTheDocument();
    });

    expect(screen.getByPlaceholderText("e.g. DHL Express, Central Fleet")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("e.g. TRK-2026-98124")).toBeInTheDocument();
    expect(screen.getByText("Quality Assurance Notice:")).toBeInTheDocument();
  });

  it("switches to Shipments tab and renders ASN tracking history", async () => {
    render(
      <BrowserRouter>
        <SupplierPortalPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Advance Shipping Notices & Shipments/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Advance Shipping Notices & Shipments/));

    await waitFor(() => {
      expect(screen.getByText("TRK-2026-001")).toBeInTheDocument();
      expect(screen.getByText("DHL Express")).toBeInTheDocument();
    });
  });
});
