import { apiRequest } from './apiClient';

export interface EdiPartner {
  id: string;
  partnerCode: string;
  partnerName: string;
  isaSenderId: string;
  isaReceiverId: string;
  gln?: string;
  standard: string;
  version: string;
  isActive: boolean;
  tenantId?: string;
}

export interface EdiTransaction {
  id: string;
  partnerId: string;
  partnerCode: string;
  transactionSetIdentifier: string;
  controlNumber: string;
  direction: string;
  status: string;
  validationErrors?: string;
  createdAt: string;
}

export interface EpcisEventItem {
  id: string;
  eventType: string;
  eventTimeUtc: string;
  action: string;
  bizStep?: string;
  disposition?: string;
  readPointGln?: string;
  bizLocationGln?: string;
  epcListJson: string;
  createdAtUtc: string;
}

export interface AuditVerificationResult {
  isValid: boolean;
  totalRecordsChecked: number;
  lastSequenceNumber: number;
  expectedMerkleRoot: string;
  discrepancyDetails?: string;
  verificationTimestampUtc: string;
}

export interface CapabilityAssessmentItem {
  requirementArea: string;
  standardReference: string;
  technicalCapability: string;
  implementationStatus: string;
  evidenceSummary: string;
}

export interface RegulatoryReadinessReport {
  frameworkName: string;
  jurisdiction: string;
  evaluationTimestampUtc: string;
  capabilitiesAssessedCount: number;
  capabilitiesMetCount: number;
  technicalReadinessPercentage: number;
  detailedAssessments: CapabilityAssessmentItem[];
  disclaimer: string;
}

export interface CompliancePolicyProfile {
  id: string;
  profileName: string;
  jurisdictionCode: string;
  requiresUnitLevelSerialization: boolean;
  requiresDualApprovalForQuarantineRelease: boolean;
  requiresDualApprovalForHighValueTransfer: boolean;
  highValueThreshold: number;
  auditRetentionYears: number;
  requiresEpcisCapture: boolean;
  requiresEdiExchange: boolean;
  requiresHashChainedAudit: boolean;
  isDefault: boolean;
  effectiveFromUtc: string;
}

export async function getEdiPartners(): Promise<EdiPartner[]> {
  return apiRequest<EdiPartner[]>('/api/edi/partners');
}

export async function getEdiTransactions(): Promise<EdiTransaction[]> {
  return apiRequest<EdiTransaction[]>('/api/edi/transactions');
}

export interface InboundAs2Message {
  as2From: string;
  as2To: string;
  messageId: string;
  payload: string;
  dispositionNotificationTo?: string;
  subject?: string;
}

export interface OutboundAs2Request {
  as2To: string;
  x12Payload: string;
  transactionType: string;
  businessReferenceId: string;
  partnerEndpoint?: string;
}

export interface OutboundAs2Package {
  messageId: string;
  as2From: string;
  as2To: string;
  contentType: string;
  micSha256: string;
  envelopeHeaders: string;
  payload: string;
}

export interface As2TransmissionResult {
  success: boolean;
  messageId: string;
  as2From: string;
  as2To: string;
  micHash: string;
  mdnDisposition: string;
  mdnRaw?: string;
  errorMessage?: string;
}

export async function packageOutboundAs2(request: OutboundAs2Request): Promise<OutboundAs2Package> {
  const res = await apiRequest<{ data?: OutboundAs2Package } | OutboundAs2Package>('/api/edi/as2/package', {
    method: 'POST',
    body: JSON.stringify(request),
  });
  return (res as { data?: OutboundAs2Package }).data ?? (res as OutboundAs2Package);
}

export async function receiveInboundAs2(message: InboundAs2Message): Promise<As2TransmissionResult> {
  const res = await apiRequest<{ data?: As2TransmissionResult } | As2TransmissionResult>('/api/edi/as2/receive', {
    method: 'POST',
    body: JSON.stringify(message),
  });
  return (res as { data?: As2TransmissionResult }).data ?? (res as As2TransmissionResult);
}

export async function getEpcisEvents(params?: { eventType?: string; bizStep?: string; limit?: number }): Promise<EpcisEventItem[]> {
  const query = new URLSearchParams();
  if (params?.eventType) query.append('eventType', params.eventType);
  if (params?.bizStep) query.append('bizStep', params.bizStep);
  if (params?.limit) query.append('limit', params.limit.toString());
  const queryString = query.toString();
  return apiRequest<EpcisEventItem[]>(`/api/epcis/v2/events${queryString ? `?${queryString}` : ''}`);
}

export async function verifyAuditIntegrity(): Promise<AuditVerificationResult> {
  return apiRequest<AuditVerificationResult>('/api/compliance/audit/integrity/verify');
}

export async function getEffectiveCompliance(jurisdictionCode?: string): Promise<CompliancePolicyProfile> {
  const path = jurisdictionCode 
    ? `/api/compliance/policies/effective?jurisdictionCode=${encodeURIComponent(jurisdictionCode)}` 
    : '/api/compliance/policies/effective';
  return apiRequest<CompliancePolicyProfile>(path);
}

export async function getDscsaAssessment(): Promise<RegulatoryReadinessReport> {
  return apiRequest<RegulatoryReadinessReport>('/api/compliance/assessments/dscsa');
}

export async function getPart11Assessment(): Promise<RegulatoryReadinessReport> {
  return apiRequest<RegulatoryReadinessReport>('/api/compliance/assessments/part11');
}

export interface FhirBundleEntry<T> {
  fullUrl: string;
  resource: T;
}

export interface FhirBundleResponse<T> {
  resourceType: string;
  type: string;
  total: number;
  entry: FhirBundleEntry<T>[];
}

export interface FhirMedicationRequestItem {
  id: string;
  resourceType: 'MedicationRequest';
  status: string;
  intent: string;
  priority?: string;
  authoredOn: string;
  medicationCodeableConcept?: {
    text?: string;
    coding: Array<{ system: string; code: string; display: string }>;
  };
  encounter?: {
    reference: string;
    display: string;
  };
  dispenseRequest?: {
    quantity: { value: number; unit: string };
  };
}

export interface FhirSupplyRequestItem {
  id: string;
  resourceType: 'SupplyRequest';
  status: string;
  authoredOn: string;
  itemCodeableConcept?: {
    text?: string;
    coding: Array<{ system: string; code: string; display: string }>;
  };
  deliverTo?: {
    reference: string;
    display: string;
  };
  quantity: { value: number; unit: string };
}

export async function getFhirMedicationRequests(status?: string, count: number = 50): Promise<FhirBundleResponse<FhirMedicationRequestItem>> {
  const query = new URLSearchParams();
  if (status) query.append('status', status);
  query.append('_count', count.toString());
  return apiRequest<FhirBundleResponse<FhirMedicationRequestItem>>(`/api/fhir/r4/MedicationRequest?${query.toString()}`);
}

export async function getFhirSupplyRequests(status?: string, count: number = 50): Promise<FhirBundleResponse<FhirSupplyRequestItem>> {
  const query = new URLSearchParams();
  if (status) query.append('status', status);
  query.append('_count', count.toString());
  return apiRequest<FhirBundleResponse<FhirSupplyRequestItem>>(`/api/fhir/r4/SupplyRequest?${query.toString()}`);
}

export interface TelemetryMetricsJson {
  timestamp: string;
  service: string;
  runtime: {
    uptimeSeconds: number;
    uptimeFormatted: string;
    workingSetMegabytes: number;
    managedHeapMegabytes: number;
    gcCollections: {
      generation0: number;
      generation1: number;
      generation2: number;
    };
  };
  database: {
    connected: boolean;
    provider: string;
  };
  operations: {
    activeWorkflows: number;
    pendingReplenishments: number;
    quarantinedBatches: number;
    openAlerts: number;
  };
}

export async function getTelemetryMetricsJson(): Promise<TelemetryMetricsJson> {
  return apiRequest<TelemetryMetricsJson>('/api/telemetry/metrics');
}


