import { apiRequest } from "./apiClient";

export interface SupplierItem {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  isActive: boolean;
  code?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface SupplierRequest {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
  isActive: boolean;
  code?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface PurchaseOrderItem {
  id?: string;
  medicineId: string;
  requestedQuantity: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  facilityId: string;
  status: string; // "Draft" | "PendingApproval" | "Approved" | "Rejected" | "RevisionRequired" | "Received"
  requestedAt: string;
  approvedAt?: string | null;
  receivedAt?: string | null;
  approvedById?: string | null;
  rejectionReason?: string | null;
  revisionReason?: string | null;
  items: PurchaseOrderItem[];
}

export interface PurchaseOrderRequest {
  supplierId: string;
  facilityId: string;
  items: {
    medicineId: string;
    requestedQuantity: number;
    unitPrice: number;
  }[];
}

export interface PolicyRule {
  ruleName: string;
  description: string;
  ruleType: string;
  threshold?: number | null;
  requiresApproval: boolean;
}

export interface ValidateProcurementItemRequest {
  medicineId: string;
  requestedQuantity: number;
  unitPrice: number;
}

export interface ValidateProcurementRequest {
  supplierId: string;
  facilityId: string;
  items: ValidateProcurementItemRequest[];
  // Compatibility fields if passed:
  totalCost?: number;
  totalQuantity?: number;
}

export interface ValidateProcurementResponse {
  isValid: boolean;
  code: string;
  message: string;
  requiresApproval: boolean;
  totalEstimatedCost: number;
  supplierLeadTimeDays: number;
  approverRole?: string | null;
  warnings?: string[];
}

export interface DeliveryItem {
  medicineId: string;
  quantity: number;
  batchNumber: string;
  expiryDateUtc: string;      // ISO-8601
  manufacturingDateUtc: string; // ISO-8601
}

export interface Delivery {
  id: string;
  purchaseOrderId?: string | null;
  transferRequestId?: string | null;
  sourceType?: string;
  status: string; // "Pending" | "Dispatched" | "InTransit" | "Delivered" | "Cancelled"
  expectedAt?: string | null;
  deliveredAt?: string | null;
  dispatchedAt?: string | null;
  trackingNumber?: string | null;
  notes?: string | null;
  originFacilityId?: string | null;
  originFacilityName?: string | null;
  destinationFacilityId?: string | null;
  destinationFacilityName?: string | null;
  estimatedDistanceKm?: number | null;
  estimatedDurationMinutes?: number | null;
  routingProvider?: string | null;
  routePolyline?: string | null;
  lastLatitude?: number | null;
  lastLongitude?: number | null;
  lastLocationAt?: string | null;
  assignedCourierId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPerformance {
  supplierId: string;
  supplierName: string;
  statedLeadTimeDays: number;
  totalOrders: number;
  completedDeliveries: number;
  onTimeDeliveries: number;
  onTimeDeliveryRate: number;
  averageLeadTimeDays: number;
  leadTimeVarianceDays: number;
  fulfillmentRate: number;
  cancelledOrders: number;
  riskTier: "LOW" | "MEDIUM" | "HIGH" | "INSUFFICIENT_DATA" | string;
  dataQualityCaveats: string[];
  lastOrderDateUtc?: string | null;
  calculatedAtUtc: string;
}

export interface ReplenishmentRequest {
  id: string;
  sourceTransferId?: string | null;
  sourceTransferNumber?: string | null;
  facilityId: string;
  facilityName?: string | null;
  medicineId: string;
  medicineName?: string | null;
  requestedQuantity: number;
  reason: string;
  priority: string;
  createdByUserId: string;
  createdAt: string;
  status: string;
  purchaseOrderId?: string | null;
  purchaseOrderNumber?: string | null;
}

export interface CreatePoFromReplenishmentRequest {
  supplierId?: string;
  expectedDeliveryDate?: string;
  unitPrice?: number;
  notes?: string;
}

export const procurementApi = {
  // ── Suppliers ─────────────────────────────────────────────────────────────
  async getSuppliers(search?: string, isActive?: boolean): Promise<SupplierItem[]> {
    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (isActive !== undefined) params.append("isActive", String(isActive));
    const query = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<SupplierItem[]>(`/api/suppliers${query}`);
  },

  async getSupplierById(id: string): Promise<SupplierItem> {
    return apiRequest<SupplierItem>(`/api/suppliers/${id}`);
  },

  async getSupplierPerformance(id: string): Promise<SupplierPerformance> {
    return apiRequest<SupplierPerformance>(`/api/suppliers/${id}/performance`);
  },

  async createSupplier(request: SupplierRequest): Promise<SupplierItem> {
    const payload = {
      name: request.name?.trim() || "",
      contactPerson: (request.contactPerson || "").trim(),
      email: (request.email || request.contactEmail || "").trim(),
      phone: (request.phone || request.contactPhone || "").trim(),
      address: (request.address || "").trim(),
      leadTimeDays: request.leadTimeDays ?? 5,
      isActive: request.isActive ?? true,
    };
    return apiRequest<SupplierItem>("/api/suppliers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateSupplier(id: string, request: SupplierRequest): Promise<SupplierItem> {
    const payload = {
      name: request.name?.trim() || "",
      contactPerson: (request.contactPerson || "").trim(),
      email: (request.email || request.contactEmail || "").trim(),
      phone: (request.phone || request.contactPhone || "").trim(),
      address: (request.address || "").trim(),
      leadTimeDays: request.leadTimeDays ?? 5,
      isActive: request.isActive ?? true,
    };
    return apiRequest<SupplierItem>(`/api/suppliers/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  // ── Replenishment Requests ────────────────────────────────────────────────
  async getReplenishmentRequests(status?: string): Promise<ReplenishmentRequest[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await apiRequest<ReplenishmentRequest[] | { data?: ReplenishmentRequest[] }>(
      `/api/procurement/replenishment-requests${query}`
    );
    return Array.isArray(res) ? res : res?.data ?? [];
  },

  async createPoFromReplenishment(
    id: string,
    request: CreatePoFromReplenishmentRequest
  ): Promise<{ purchaseOrderId: string; supplierId: string; status: string; replenishmentRequestId: string; replenishmentStatus: string }> {
    const res = await apiRequest<{
      data?: { purchaseOrderId: string; supplierId: string; status: string; replenishmentRequestId: string; replenishmentStatus: string };
      purchaseOrderId?: string;
      supplierId?: string;
      status?: string;
      replenishmentRequestId?: string;
      replenishmentStatus?: string;
    }>(`/api/procurement/replenishment-requests/${id}/create-po`, {
      method: "POST",
      body: JSON.stringify(request),
    });
    if (res && "data" in res && res.data) return res.data;
    return res as { purchaseOrderId: string; supplierId: string; status: string; replenishmentRequestId: string; replenishmentStatus: string };
  },

  // ── Purchase Orders ───────────────────────────────────────────────────────
  async getPurchaseOrders(): Promise<PurchaseOrder[]> {
    return apiRequest<PurchaseOrder[]>("/api/purchase-orders");
  },

  async getPurchaseOrderById(id: string): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>(`/api/purchase-orders/${id}`);
  },

  async createPurchaseOrder(request: PurchaseOrderRequest): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>("/api/purchase-orders", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async submitPurchaseOrder(id: string): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>(`/api/purchase-orders/${id}/submit`, {
      method: "POST",
    });
  },

  async approvePurchaseOrder(id: string): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>(`/api/purchase-orders/${id}/approve`, {
      method: "POST",
    });
  },

  async rejectPurchaseOrder(id: string, reason: string): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>(`/api/purchase-orders/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  async requestRevision(id: string, reason: string): Promise<PurchaseOrder> {
    return apiRequest<PurchaseOrder>(`/api/purchase-orders/${id}/request-revision`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // ── Approvals Console ─────────────────────────────────────────────────────
  async getPendingApprovals(facilityId?: string): Promise<PurchaseOrder[]> {
    const query = facilityId ? `?facilityId=${facilityId}` : "";
    return apiRequest<PurchaseOrder[]>(`/api/approvals/pending${query}`);
  },

  // ── Policy Validation ─────────────────────────────────────────────────────
  async validateProcurement(request: ValidateProcurementRequest): Promise<ValidateProcurementResponse> {
    return apiRequest<ValidateProcurementResponse>("/api/validation/procurement", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async getAuthorizationRules(): Promise<PolicyRule[]> {
    return apiRequest<PolicyRule[]>("/api/validation/authorization-rules");
  },

  async getStorageRules(): Promise<PolicyRule[]> {
    return apiRequest<PolicyRule[]>("/api/validation/storage-rules");
  },

  // ── Deliveries ────────────────────────────────────────────────────────────
  async getDeliveryByPurchaseOrder(purchaseOrderId: string): Promise<Delivery | null> {
    try {
      return await apiRequest<Delivery>(`/api/deliveries/purchase-orders/${purchaseOrderId}`);
    } catch {
      return null;
    }
  },

  async createDelivery(
    purchaseOrderId: string,
    expectedAt?: string,
    trackingNumber?: string,
    notes?: string
  ): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/purchase-orders/${purchaseOrderId}`, {
      method: "POST",
      body: JSON.stringify({
        expectedAt: expectedAt ?? null,
        trackingNumber: trackingNumber ?? null,
        notes: notes ?? null,
        items: null,
      }),
    });
  },

  async markDelivered(
    deliveryId: string,
    items: DeliveryItem[]
  ): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/${deliveryId}/deliver`, {
      method: "POST",
      body: JSON.stringify({
        expectedAt: null,
        trackingNumber: null,
        notes: null,
        items,
      }),
    });
  },
};
