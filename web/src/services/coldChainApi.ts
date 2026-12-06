/**
 * Cold Chain API Service
 * Strongly typed client matching ASP.NET Core ColdChainController endpoints.
 */

import { apiRequest } from "./apiClient";

export interface ColdChainObservationDto {
  id: string;
  facilityId: string;
  facilityName?: string;
  medicineId: string;
  medicineCode?: string;
  medicineName?: string;
  medicineBatchId?: string | null;
  batchNumber?: string | null;
  sensorId?: string | null;
  storageZone: string;
  recordedTemperature: number;
  minThreshold: number;
  maxThreshold: number;
  durationMinutes?: number;
  excursionDurationMinutes?: number | null;
  isExcursion: boolean;
  recordedAtUtc?: string;
  observationTimeUtc?: string;
  telemetrySource?: string;
  notes?: string | null;
}

export type QuarantineStatusValue =
  | "ACTIVE"
  | "RELEASED"
  | "DISPOSED"
  | "Quarantined"
  | "UnderInvestigation"
  | "Released"
  | "Disposed";

export interface QuarantineRecordDto {
  id: string;
  batchId?: string;
  medicineBatchId?: string;
  batchNumber?: string;
  medicineId?: string;
  medicineName?: string;
  facilityId: string;
  facilityName?: string;
  quarantinedQuantity?: number;
  quarantineReason?: string;
  reason?: string;
  status: QuarantineStatusValue;
  quarantinedAtUtc?: string;
  initiatedAtUtc?: string;
  quarantinedByUserId?: string;
  initiatedByUserId?: string | null;
  dispositionAction?: "RELEASE" | "DISPOSE" | "PRIORITY_USE" | "RELEASED" | "DISPOSED" | null;
  dispositionNotes?: string | null;
  resolutionNotes?: string | null;
  resolvedAtUtc?: string | null;
  resolvedByUserId?: string | null;
}

export interface RecordObservationRequest {
  facilityId: string;
  medicineId: string;
  medicineBatchId?: string;
  sensorId: string;
  storageZone: string;
  recordedTemperature: number;
  minThreshold?: number;
  maxThreshold?: number;
  durationMinutes?: number;
  notes?: string;
}

export interface QuarantineBatchRequest {
  batchId: string;
  reason: string;
  storageZone?: string;
}

export interface ResolveQuarantineRequest {
  dispositionAction: "RELEASE" | "DISPOSE" | "PRIORITY_USE";
  dispositionNotes: string;
}

export interface ResolveQuarantineBackendRequest {
  dispositionAction: "RELEASED" | "DISPOSED";
  resolutionNotes: string;
}

export interface PredictiveThermalDriftAlertDto {
  storageZone: string;
  facilityId: string;
  facilityName: string;
  sensorId?: string | null;
  currentTemperature: number;
  minThreshold: number;
  maxThreshold: number;
  driftRateDegreesPerHour: number;
  estimatedMinutesUntilBreach: number;
  severity: "Warning" | "CriticalEarlyWarning";
  recommendedAction: string;
  detectedAtUtc: string;
}

export function getQuarantineBatchId(record: QuarantineRecordDto): string {
  return record.medicineBatchId ?? record.batchId ?? "";
}

export function getQuarantineReason(record: QuarantineRecordDto): string {
  return record.reason ?? record.quarantineReason ?? "";
}

export function getQuarantineInitiatedAt(record: QuarantineRecordDto): string {
  return record.initiatedAtUtc ?? record.quarantinedAtUtc ?? "";
}

export function isQuarantineActive(record: QuarantineRecordDto): boolean {
  return (
    record.status === "ACTIVE" ||
    record.status === "Quarantined" ||
    record.status === "UnderInvestigation"
  );
}

export function getObservationTimestamp(obs: ColdChainObservationDto): string {
  return obs.observationTimeUtc ?? obs.recordedAtUtc ?? "";
}

export const coldChainApi = {
  getObservations: (facilityId?: string, onlyExcursions = false): Promise<ColdChainObservationDto[]> => {
    const q = new URLSearchParams();
    if (facilityId) q.append("facilityId", facilityId);
    if (onlyExcursions) q.append("onlyExcursions", "true");
    const qs = q.toString() ? `?${q.toString()}` : "";
    return apiRequest<ColdChainObservationDto[]>(`/api/coldchain/observations${qs}`);
  },

  getExcursions: (facilityId?: string): Promise<ColdChainObservationDto[]> => {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : "";
    return apiRequest<ColdChainObservationDto[]>(`/api/coldchain/excursions${qs}`);
  },

  getPredictiveDriftAlerts: (facilityId?: string): Promise<PredictiveThermalDriftAlertDto[]> => {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : "";
    return apiRequest<PredictiveThermalDriftAlertDto[]>(`/api/coldchain/predictive-alerts${qs}`);
  },

  getActiveQuarantines: (facilityId?: string): Promise<QuarantineRecordDto[]> => {
    const qs = facilityId ? `?facilityId=${encodeURIComponent(facilityId)}` : "";
    return apiRequest<QuarantineRecordDto[]>(`/api/coldchain/quarantine${qs}`);
  },

  recordObservation: (payload: RecordObservationRequest): Promise<ColdChainObservationDto> =>
    apiRequest<ColdChainObservationDto>("/api/coldchain/observations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  quarantineBatch: (batchId: string, reason: string, storageZone?: string): Promise<QuarantineRecordDto> =>
    apiRequest<QuarantineRecordDto>(`/api/coldchain/quarantine/${batchId}`, {
      method: "POST",
      body: JSON.stringify({ batchId, reason, ...(storageZone ? { storageZone } : {}) }),
    }),

  resolveDisposition: (quarantineId: string, payload: ResolveQuarantineRequest): Promise<QuarantineRecordDto> =>
    apiRequest<QuarantineRecordDto>(`/api/coldchain/quarantine/${quarantineId}/disposition`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resolveQuarantine: (quarantineId: string, payload: ResolveQuarantineBackendRequest): Promise<QuarantineRecordDto> =>
    apiRequest<QuarantineRecordDto>(`/api/coldchain/quarantine/${quarantineId}/disposition`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
