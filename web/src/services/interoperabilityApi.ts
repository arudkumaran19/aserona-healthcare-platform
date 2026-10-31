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

