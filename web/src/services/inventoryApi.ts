import { apiRequest } from "./apiClient";
import type { Batch, Facility, Inventory, Medicine, StockTransaction } from "../types/inventory";

export type ReceivePayload = {
  medicineId: string;
  facilityId: string;
  batchNumber: string;
  quantity: number;
  expiryDateUtc: string;
  manufacturingDateUtc: string;
};

export type AdjustPayload = {
  medicineId: string;
  facilityId: string;
  quantityDelta: number;
  reason: string;
};

export type ReservePayload = {
  medicineId: string;
  facilityId: string;
  quantity: number;
  reason: string;
};

export interface ScannedAsnItemPayload {
  medicineId: string;
  medicineCode?: string | null;
  batchNumber: string;
  expiryDateUtc: string;
  manufacturingDateUtc: string;
  scannedQuantity: number;
}

export interface AsnDiscrepancyDto {
  medicineId: string;
  medicineName: string;
  discrepancyType: string;
  expected: string;
  actual: string;
  severity: "CRITICAL" | "WARNING" | "INFO" | string;
  description: string;
}

export interface AsnVerifiedItemDto {
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  batchNumber: string;
  expiryDateUtc: string;
  manufacturingDateUtc: string;
  expectedQuantity: number;
  scannedQuantity: number;
  hasDiscrepancy: boolean;
}

export interface AsnVerificationResultDto {
  deliveryId: string;
  purchaseOrderId: string;
  trackingNumber: string;
  supplierId: string;
  supplierName: string;
  facilityId: string;
  facilityName: string;
  deliveryStatus: string;
  isMatching: boolean;
  canReceive: boolean;
  discrepancies: AsnDiscrepancyDto[];
  items: AsnVerifiedItemDto[];
  verifiedAtUtc: string;
}

export interface ConfirmAsnReceiptPayload {
  deliveryId: string;
  receivedItems: ScannedAsnItemPayload[];
  inspectionNotes?: string;
}

export interface ConfirmAsnReceiptResponse {
  deliveryId: string;
  purchaseOrderId: string;
  status: string;
  receivedBatchesCount: number;
  totalUnitsReceived: number;
  message: string;
  receivedAtUtc: string;
}

export interface ExpiryRescueRecommendationDto {
  medicineId: string;
  medicineName: string;
  medicineCode: string;
  batchId: string;
  batchNumber: string;
  expiryDateUtc: string;
  daysUntilExpiry: number;
  urgency: "CRITICAL" | "HIGH" | "MODERATE" | string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  quantityAtRisk: number;
  donorMinRetentionThreshold: number;
  safeTransferableQuantity: number;
  candidateRecipientFacilityId: string;
  candidateRecipientFacilityName: string;
  recipientDailyBurnRate: number;
  recipientDaysOfSupply: number;
  distanceKm: number;
  estimatedTransitMinutes: number;
  recommendedTransferQuantity: number;
  rationale: string;
}

export interface ProposeExpiryRescuePayload {
  medicineId: string;
  batchId: string;
  sourceFacilityId: string;
  recipientFacilityId: string;
  quantity: number;
  notes?: string;
}

export interface ExpiryRescueTransferResponse {
  transferId: string;
  transferNumber: string;
  status: string;
  quantityProposed: number;
  message: string;
}

export interface ProductVerificationResultDto {
  isAuthentic: boolean;
  gtin: string;
  medicineName?: string | null;
  batchNumber?: string | null;
  serialNumber?: string | null;
  status?: string | null;
  message: string;
}

export const inventoryApi = {
  list: (includeArchived = false) =>
    apiRequest<Inventory[]>(`/api/inventory${includeArchived ? "?includeArchived=true" : ""}`),
  get: (id: string) => apiRequest<Inventory>(`/api/inventory/${id}`),
  receive: (payload: ReceivePayload) =>
    apiRequest<Inventory>("/api/inventory/receive", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  adjust: (payload: AdjustPayload) =>
    apiRequest<Inventory>("/api/inventory/adjust", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  reserve: (payload: ReservePayload) =>
    apiRequest<Inventory>("/api/inventory/reserve", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  expiring: (days = 90) => apiRequest<Batch[]>(`/api/inventory/expiring?days=${days}`),
  batches: () => apiRequest<Batch[]>("/api/medicine-batches"),
  transactions: (medicineId: string, facilityId: string) =>
    apiRequest<StockTransaction[]>(
      `/api/inventory/transactions?medicineId=${medicineId}&facilityId=${facilityId}`
    ),
  medicines: (includeArchived = false) =>
    apiRequest<Medicine[]>(`/api/medicines${includeArchived ? "?includeArchived=true" : ""}`),
  medicine: (id: string) => apiRequest<Medicine>(`/api/medicines/${id}`),
  facilities: () => apiRequest<Facility[]>("/api/facilities"),
  archiveMedicine: (id: string, reason: string) =>
    apiRequest<Medicine>(`/api/medicines/${id}/archive`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  createBatch: (payload: ReceivePayload) =>
    apiRequest<Batch>("/api/medicine-batches", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  batch: (id: string) => apiRequest<Batch>(`/api/medicine-batches/${id}`),
  lookupBatch: (batchNumber: string) =>
    apiRequest<Batch>(`/api/medicine-batches/lookup?batchNumber=${encodeURIComponent(batchNumber)}`),
  retireBatch: (id: string, reason: string) =>
    apiRequest<Batch>(`/api/medicine-batches/${id}/retire`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  verifyAsnByTracking: (trackingNumber: string) =>
    apiRequest<AsnVerificationResultDto>(
      `/api/procurement/receiving/verify/${encodeURIComponent(trackingNumber)}`
    ),
  verifyAsnScanned: (trackingNumber: string, scannedItems: ScannedAsnItemPayload[]) =>
    apiRequest<AsnVerificationResultDto>(
      `/api/procurement/receiving/verify?trackingNumber=${encodeURIComponent(trackingNumber)}`,
      {
        method: "POST",
        body: JSON.stringify(scannedItems),
      }
    ),
  confirmAsnReceiving: (payload: ConfirmAsnReceiptPayload) =>
    apiRequest<ConfirmAsnReceiptResponse>("/api/procurement/receiving/confirm", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  expiryRescueRecommendations: (params?: {
    facilityId?: string;
    medicineId?: string;
    criticalDays?: number;
    highDays?: number;
    moderateDays?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.facilityId) q.append("facilityId", params.facilityId);
    if (params?.medicineId) q.append("medicineId", params.medicineId);
    if (params?.criticalDays !== undefined) q.append("criticalDays", String(params.criticalDays));
    if (params?.highDays !== undefined) q.append("highDays", String(params.highDays));
    if (params?.moderateDays !== undefined) q.append("moderateDays", String(params.moderateDays));
    const qs = q.toString() ? `?${q.toString()}` : "";
    return apiRequest<ExpiryRescueRecommendationDto[]>(`/api/inventory/expiry-rescue/recommendations${qs}`);
  },
  proposeExpiryRescue: (payload: ProposeExpiryRescuePayload) =>
    apiRequest<ExpiryRescueTransferResponse>("/api/inventory/expiry-rescue/propose", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  verifyTraceabilityProduct: (payload: {
    gtin: string;
    batchNumber?: string;
    expiryDate?: string;
    serialNumber?: string;
  }) =>
    apiRequest<ProductVerificationResultDto>("/api/traceability/verify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const medicineApi = {
  create: (payload: Omit<Medicine, "id" | "isActive">) =>
    apiRequest<Medicine>("/api/medicines", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Pick<Medicine, "name" | "unit" | "minimumStockLevel">) =>
    apiRequest<Medicine>(`/api/medicines/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};
