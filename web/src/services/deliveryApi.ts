import { apiRequest } from './apiClient';

export interface Delivery {
  id: string;
  purchaseOrderId?: string | null;
  transferRequestId?: string | null;
  sourceType: 'Procurement' | 'Redistribution' | string;
  status: 'Pending' | 'Dispatched' | 'InTransit' | 'Delivered' | 'Cancelled' | 'Failed' | string;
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

export interface PagedDeliveriesResponse {
  items: Delivery[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

export interface UpdateLocationPayload {
  latitude: number;
  longitude: number;
  speed?: number | null;
  heading?: number | null;
}

export interface DispatchDeliveryPayload {
  notes?: string | null;
  carrierName?: string | null;
  trackingNumber?: string | null;
}

export const deliveryApi = {
  async getDeliveries(params?: {
    page?: number;
    pageSize?: number;
    sourceType?: string;
    status?: string;
    search?: string;
  }): Promise<PagedDeliveriesResponse> {
    const q = new URLSearchParams();
    if (params?.page) q.append('page', String(params.page));
    if (params?.pageSize) q.append('pageSize', String(params.pageSize));
    if (params?.sourceType) q.append('sourceType', params.sourceType);
    if (params?.status) q.append('status', params.status);
    if (params?.search) q.append('search', params.search);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiRequest<PagedDeliveriesResponse>(`/api/deliveries${qs}`);
  },

  async getDeliveryById(id: string): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/${id}`);
  },

  async getDeliveryByPurchaseOrder(purchaseOrderId: string): Promise<Delivery | null> {
    try {
      return await apiRequest<Delivery>(`/api/deliveries/purchase-orders/${purchaseOrderId}`);
    } catch {
      return null;
    }
  },

  async getDeliveryByTransfer(transferRequestId: string): Promise<Delivery | null> {
    try {
      return await apiRequest<Delivery>(`/api/deliveries/transfers/${transferRequestId}`);
    } catch {
      return null;
    }
  },

  async createForPurchaseOrder(
    purchaseOrderId: string,
    expectedAt?: string | null,
    trackingNumber?: string | null,
    notes?: string | null
  ): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/purchase-orders/${purchaseOrderId}`, {
      method: 'POST',
      body: JSON.stringify({
        expectedAt: expectedAt ?? null,
        trackingNumber: trackingNumber ?? null,
        notes: notes ?? null,
        items: null,
      }),
    });
  },

  async createForTransfer(transferRequestId: string, notes?: string | null): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/transfers/${transferRequestId}`, {
      method: 'POST',
      body: JSON.stringify({ notes: notes ?? null }),
    });
  },

  async updateLocation(id: string, payload: UpdateLocationPayload): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/${id}/location`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getRoute(id: string): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>(`/api/deliveries/${id}/route`);
  },

  async dispatch(id: string, payload?: DispatchDeliveryPayload): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/${id}/dispatch`, {
      method: 'POST',
      body: JSON.stringify(payload ?? {}),
    });
  },

  async cancel(id: string, reason?: string): Promise<Delivery> {
    return apiRequest<Delivery>(`/api/deliveries/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: reason ?? null }),
    });
  },
};
