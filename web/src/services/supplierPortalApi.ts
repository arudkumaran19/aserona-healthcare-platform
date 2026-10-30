import { apiRequest } from "./apiClient";

export interface SupplierSummary {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  leadTimeDays: number;
  isActive: boolean;
}

export interface SupplierDeliverySummary {
  id: string;
  trackingNumber?: string;
  carrierName?: string;
  status: string;
  dispatchedAt?: string;
  expectedAt?: string;
  deliveredAt?: string;
  notes?: string;
}

export interface SupplierPurchaseOrderSummary {
  id: string;
  facilityId: string;
  facilityName: string;
  facilityAddress: string;
  status: string;
  requestedAt: string;
  approvedAt?: string;
  expectedAt?: string;
  itemsCount: number;
  totalAmount: number;
  deliveries: SupplierDeliverySummary[];
}

export interface SupplierPurchaseOrderItem {
  id: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  unit: string;
  requestedQuantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface SupplierPurchaseOrderDetail {
  id: string;
  facilityId: string;
  facilityName: string;
  facilityAddress: string;
  status: string;
  requestedAt: string;
  approvedAt?: string;
  expectedAt?: string;
  items: SupplierPurchaseOrderItem[];
  deliveries: SupplierDeliverySummary[];
}

export interface AsnItemRequest {
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  manufacturingDate?: string;
  quantity: number;
}

export interface AdvanceShippingNoticeRequest {
  trackingNumber: string;
  carrierName: string;
  estimatedDeliveryDate: string;
  notes?: string;
  items: AsnItemRequest[];
}

export interface AsnSubmissionResponse {
  deliveryId: string;
  purchaseOrderId: string;
  trackingNumber: string;
  carrierName: string;
  status: string;
  dispatchedAt: string;
  estimatedDeliveryDate: string;
  totalItemsCount: number;
  message: string;
}

export const supplierPortalApi = {
  getProfile(): Promise<SupplierSummary> {
    return apiRequest<SupplierSummary>("/api/supplier/profile");
  },

  getPurchaseOrders(): Promise<SupplierPurchaseOrderSummary[]> {
    return apiRequest<SupplierPurchaseOrderSummary[]>("/api/supplier/purchase-orders");
  },

  getPurchaseOrderById(id: string): Promise<SupplierPurchaseOrderDetail> {
    return apiRequest<SupplierPurchaseOrderDetail>(`/api/supplier/purchase-orders/${id}`);
  },

  updateDeliveryDate(id: string, expectedDeliveryDate: string, notes?: string): Promise<{ success: boolean; message: string }> {
    return apiRequest<{ success: boolean; message: string }>(`/api/supplier/purchase-orders/${id}/delivery-date`, {
      method: "PUT",
      body: JSON.stringify({ expectedDeliveryDate, notes }),
    });
  },

  submitAsn(id: string, payload: AdvanceShippingNoticeRequest): Promise<AsnSubmissionResponse> {
    return apiRequest<AsnSubmissionResponse>(`/api/supplier/purchase-orders/${id}/asn`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getDeliveries(): Promise<SupplierDeliverySummary[]> {
    return apiRequest<SupplierDeliverySummary[]>("/api/supplier/deliveries");
  },
};
