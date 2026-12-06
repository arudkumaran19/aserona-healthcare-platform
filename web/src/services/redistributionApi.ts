import { apiClient } from './apiClient';
import {
  CandidateFacilityDto,
  CreateTransferRequest,
  ReceiveTransferRequest,
  ReserveStockRequest,
  RouteDetailsDto,
  TransferDto,
  TransferNotificationDto,
  TransferStatusHistoryDto,
  TransferSummaryDto,
} from '../types/redistribution';

export * from '@/features/redistribution/api';

export interface TransferFilterParams {
  status?: string;
  sourceFacilityId?: string;
  destinationFacilityId?: string;
  medicineId?: string;
}

type RawTransferRecord = Partial<TransferDto> & {
  estimatedDistanceKm?: number;
  createdAt?: string;
  statusHistory?: TransferStatusHistoryDto[];
  [key: string]: unknown;
};

type RawCandidateRecord = Partial<CandidateFacilityDto> & {
  safetyStockThreshold?: number;
  [key: string]: unknown;
};

type RawRouteRecord = {
  data?: RawRouteRecord;
  sourceFacilityId?: string;
  sourceFacilityName?: string;
  destinationFacilityId?: string;
  destinationFacilityName?: string;
  sourceLatitude?: number;
  sourceLongitude?: number;
  destinationLatitude?: number;
  destinationLongitude?: number;
  distanceKm?: number;
  durationMinutes?: number;
  estimatedDurationMinutes?: number;
  provider?: string;
  routingProvider?: string;
  isFallback?: boolean;
  geometryGeoJson?: string | null;
  polylineGeometry?: string | null;
  waypoints?: Array<{ latitude: number; longitude: number; label?: string }>;
  [key: string]: unknown;
};

function normalizeTransfer(t: RawTransferRecord | null | undefined): TransferDto {
  if (!t) return t as unknown as TransferDto;
  const firstItem = Array.isArray(t.items) && t.items.length > 0 ? (t.items[0] as { medicineId?: string; medicineName?: string; batchNumber?: string; requestedQuantity?: number; allocatedQuantity?: number }) : null;
  return {
    id: t.id || '',
    transferNumber: t.transferNumber || '',
    sourceFacilityId: t.sourceFacilityId || '',
    sourceFacilityName: t.sourceFacilityName || '',
    destinationFacilityId: t.destinationFacilityId || '',
    destinationFacilityName: t.destinationFacilityName || '',
    medicineId: t.medicineId || (firstItem?.medicineId ? firstItem.medicineId : ''),
    medicineName: t.medicineName || (firstItem?.medicineName ? firstItem.medicineName : 'Unknown Medicine'),
    medicineBatchNumber: t.medicineBatchNumber || (firstItem?.batchNumber ? firstItem.batchNumber : '') || '',
    requestedQuantity: t.requestedQuantity ?? (firstItem?.requestedQuantity ? firstItem.requestedQuantity : 0),
    allocatedQuantity: t.allocatedQuantity ?? (firstItem?.allocatedQuantity ? firstItem.allocatedQuantity : 0),
    status: (t.status === 'Dispatched' ? 'InTransit' : t.status === 'Received' ? 'Delivered' : t.status) as TransferDto['status'],
    priority: (t.priority || 'Routine') as TransferDto['priority'],
    distanceKm: t.distanceKm ?? t.estimatedDistanceKm ?? 0,
    estimatedDurationMinutes: t.estimatedDurationMinutes ?? 0,
    notes: t.notes || '',
    requestedAt: t.requestedAt || t.createdAt || new Date().toISOString(),
    approvedAt: t.approvedAt ?? null,
    reservedAt: t.reservedAt ?? null,
    dispatchedAt: t.dispatchedAt ?? null,
    deliveredAt: t.deliveredAt ?? null,
    workflowRunId: t.workflowRunId ?? null,
    rejectionReason: t.rejectionReason ?? null,
    purchaseOrderId: t.purchaseOrderId ?? (t.notes ? (t.notes.match(/\[PO:([0-9a-fA-F-]+)\]/)?.[1] ?? null) : null),
    routingProvider: t.routingProvider ?? null,
    routePolyline: t.routePolyline ?? null,
    lastLatitude: t.lastLatitude ?? null,
    lastLongitude: t.lastLongitude ?? null,
    lastLocationAt: t.lastLocationAt ?? null,
    items: t.items || [],
    statusHistories: t.statusHistories || t.statusHistory || [],
  };
}

function normalizeCandidate(c: RawCandidateRecord | null | undefined): CandidateFacilityDto {
  if (!c) return c as unknown as CandidateFacilityDto;
  return {
    facilityId: c.facilityId || '',
    facilityName: c.facilityName || '',
    city: c.city || '',
    latitude: c.latitude ?? 0,
    longitude: c.longitude ?? 0,
    stockOnHand: c.stockOnHand ?? 0,
    safetyStock: c.safetyStock ?? c.safetyStockThreshold ?? 0,
    reservedStock: c.reservedStock ?? 0,
    availableSurplus: c.availableSurplus ?? 0,
    distanceKm: c.distanceKm ?? 0,
    estimatedDurationMinutes: c.estimatedDurationMinutes ?? 0,
    routingProvider: c.routingProvider || 'DeterministicHaversine',
    score: c.score ?? 0,
  };
}

function normalizeRoute(r: RawRouteRecord | null | undefined): RouteDetailsDto {
  if (!r) return r as unknown as RouteDetailsDto;
  const raw = r.data || r;
  return {
    sourceFacilityId: raw.sourceFacilityId || '',
    sourceFacilityName: raw.sourceFacilityName || '',
    destinationFacilityId: raw.destinationFacilityId || '',
    destinationFacilityName: raw.destinationFacilityName || '',
    sourceLatitude: raw.sourceLatitude,
    sourceLongitude: raw.sourceLongitude,
    destinationLatitude: raw.destinationLatitude,
    destinationLongitude: raw.destinationLongitude,
    distanceKm: raw.distanceKm ?? 0,
    durationMinutes: raw.durationMinutes ?? raw.estimatedDurationMinutes ?? 0,
    provider: raw.provider || raw.routingProvider || 'HaversineFallback',
    isFallback: raw.isFallback ?? false,
    geometryGeoJson: raw.geometryGeoJson || raw.polylineGeometry || null,
    waypoints: (raw.waypoints || []).map((w: { latitude: number; longitude: number; label?: string }) => ({
      latitude: w.latitude,
      longitude: w.longitude,
      label: w.label || '',
    })),
  };
}

export function toBackendStatus(uiStatus: string): string {
  const map: Record<string, string> = {
    'InTransit': 'Dispatched',
    'Delivered': 'Received',
    'Pending': 'Requested',
  };
  return map[uiStatus] ?? uiStatus;
}

export const redistributionApi = {
  // 1. GET /api/transfers
  getTransfers: async (params?: TransferFilterParams): Promise<TransferDto[]> => {
    const query = new URLSearchParams();
    if (params?.status) {
      query.append('status', toBackendStatus(params.status));
    }
    if (params?.sourceFacilityId) query.append('sourceFacilityId', params.sourceFacilityId);
    if (params?.destinationFacilityId) query.append('destinationFacilityId', params.destinationFacilityId);
    if (params?.medicineId) query.append('medicineId', params.medicineId);

    const queryString = query.toString();
    const res = await apiClient.get<RawTransferRecord[] | { items?: RawTransferRecord[]; data?: { items?: RawTransferRecord[] } | RawTransferRecord[] }>(`/api/transfers${queryString ? `?${queryString}` : ''}`);
    const rawList: RawTransferRecord[] = Array.isArray(res)
      ? res
      : Array.isArray((res as { items?: RawTransferRecord[] })?.items)
      ? ((res as { items?: RawTransferRecord[] }).items ?? [])
      : Array.isArray((res as { data?: { items?: RawTransferRecord[] } })?.data?.items)
      ? ((res as { data?: { items?: RawTransferRecord[] } }).data?.items ?? [])
      : Array.isArray((res as { data?: RawTransferRecord[] })?.data)
      ? ((res as { data?: RawTransferRecord[] }).data ?? [])
      : [];
    return rawList.map(normalizeTransfer);
  },

  // 2. GET /api/transfers/{id}
  getTransferById: async (id: string): Promise<TransferDto> => {
    const res = await apiClient.get<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}`);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 3. POST /api/transfers
  createTransfer: async (payload: CreateTransferRequest): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>('/api/transfers', payload);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 4. POST /api/transfers/{id}/request
  requestTransfer: async (id: string): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/request`);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 5. POST /api/transfers/{id}/reserve
  reserveStock: async (id: string, payload: ReserveStockRequest): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/reserve`, payload);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 5b. POST /api/transfers/{id}/dispatch
  dispatchTransfer: async (id: string, notes?: string, carrierName?: string, trackingNumber?: string): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/dispatch`, { notes, carrierName, trackingNumber });
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 5c. POST /api/transfers/{id}/propose
  proposeCandidate: async (id: string, sourceFacilityId: string, notes?: string): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/propose`, { sourceFacilityId, notes });
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 6. POST /api/transfers/{id}/receive
  receiveTransfer: async (id: string, payload: ReceiveTransferRequest): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/receive`, payload);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 7. GET /api/transfers/{id}/candidates
  getCandidates: async (id: string): Promise<CandidateFacilityDto[]> => {
    const res = await apiClient.get<RawCandidateRecord[] | { data?: RawCandidateRecord[] }>(`/api/transfers/${id}/candidates`);
    const rawList: RawCandidateRecord[] = Array.isArray(res)
      ? res
      : Array.isArray((res as { data?: RawCandidateRecord[] })?.data)
      ? ((res as { data?: RawCandidateRecord[] }).data ?? [])
      : [];
    return rawList.map(normalizeCandidate);
  },

  // 8. GET /api/transfers/{id}/route
  getRoute: async (id: string): Promise<RouteDetailsDto> => {
    const res = await apiClient.get<RawRouteRecord>(`/api/transfers/${id}/route`);
    return normalizeRoute(res);
  },

  // 9. GET /api/notifications
  getNotifications: async (params?: {
    audience?: string;
    transferId?: string;
    unreadOnly?: boolean;
    page?: number;
    pageSize?: number;
  }): Promise<TransferNotificationDto[]> => {
    const query = new URLSearchParams();
    if (params?.audience) query.append('audience', params.audience);
    if (params?.transferId) query.append('transferId', params.transferId);
    if (params?.unreadOnly !== undefined) query.append('unreadOnly', String(params.unreadOnly));
    if (params?.page) query.append('page', String(params.page));
    if (params?.pageSize) query.append('pageSize', String(params.pageSize));

    const qs = query.toString();
    const url = `/api/redistribution/notifications${qs ? `?${qs}` : ''}`;
    const res = await apiClient.get<TransferNotificationDto[] | { items?: TransferNotificationDto[] }>(url);
    if (res && Array.isArray((res as { items?: TransferNotificationDto[] }).items)) {
      return (res as { items: TransferNotificationDto[] }).items;
    }
    if (Array.isArray(res)) {
      return res;
    }
    return [];
  },

  // 10. POST /api/redistribution/notifications/{id}/read
  markNotificationAsRead: async (id: string): Promise<TransferNotificationDto> => {
    const res = await apiClient.post<TransferNotificationDto | { data?: TransferNotificationDto }>(`/api/redistribution/notifications/${id}/read`, {});
    return ((res && 'data' in res ? res.data : res) as TransferNotificationDto) ?? ({} as TransferNotificationDto);
  },

  // 11. POST /api/transfers/{id}/location (Uber / PickMe Live GPS Telemetry)
  updateLocation: async (
    id: string,
    latitude: number,
    longitude: number,
    speed?: number,
    heading?: number
  ): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/location`, {
      latitude,
      longitude,
      speed,
      heading,
    });
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 12. GET /api/transfers/summary
  getTransferSummary: async (facilityId?: string): Promise<TransferSummaryDto> => {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : '';
    const res = await apiClient.get<TransferSummaryDto | { data?: TransferSummaryDto }>(`/api/transfers/summary${qs}`);
    return ((res && 'data' in res ? res.data : res) as TransferSummaryDto) ?? ({} as TransferSummaryDto);
  },

  // 13. GET /api/transfers/{id}/history
  getTransferHistory: async (id: string): Promise<TransferStatusHistoryDto[]> => {
    const res = await apiClient.get<TransferStatusHistoryDto[] | { data?: TransferStatusHistoryDto[] }>(`/api/transfers/${id}/history`);
    const raw = (res && 'data' in res ? res.data : res) as TransferStatusHistoryDto[];
    return Array.isArray(raw) ? raw : [];
  },

  // 14. POST /api/transfers/{id}/approve
  approveTransfer: async (id: string, notes?: string): Promise<TransferDto> => {
    const res = await apiClient.post<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}/approve`, { notes });
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 15. DELETE /api/transfers/{id}
  cancelTransfer: async (id: string, reason?: string): Promise<TransferDto> => {
    const qs = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    const res = await apiClient.delete<RawTransferRecord | { data?: RawTransferRecord }>(`/api/transfers/${id}${qs}`);
    const raw = (res && 'data' in res ? res.data : res) as RawTransferRecord;
    return normalizeTransfer(raw);
  },

  // 16. POST /api/redistribution/notifications/read-all
  markAllNotificationsAsRead: async (audience?: string): Promise<number> => {
    const qs = audience ? `?audience=${encodeURIComponent(audience)}` : '';
    const res = await apiClient.post<number | { data?: number }>(`/api/redistribution/notifications/read-all${qs}`, {});
    return typeof res === 'number' ? res : (res?.data ?? 0);
  },
};
