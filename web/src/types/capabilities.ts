/**
 * Aserona Shared Platform Capabilities & Error Contracts
 */

export type CapabilityStatus =
  | 'OPERATIONAL'
  | 'PARTIALLY_IMPLEMENTED'
  | 'DISABLED'
  | 'PLANNED';

export type CapabilityClassification = 'READ_ONLY' | 'STATE_CHANGING';

export type CapabilityRiskTier =
  | 'LOW_READ_ONLY'
  | 'MODERATE_ANALYTICAL'
  | 'HIGH_TRANSFER_PROPOSAL'
  | 'CRITICAL_PROCUREMENT_COMMITMENT';

export type TaskResultStatus =
  | 'SUCCESS'
  | 'PARTIAL_RESULT'
  | 'NEEDS_CLARIFICATION'
  | 'UNSUPPORTED_REQUEST'
  | 'REJECTED_BY_VALIDATION'
  | 'UNAUTHORIZED'
  | 'DATA_UNAVAILABLE'
  | 'DEPENDENCY_UNAVAILABLE'
  | 'EXECUTION_FAILED';

export interface CapabilityDefinition {
  id: string;
  name: string;
  description: string;
  owner: string;
  supportedIntents: string[];
  requiredFields: string[];
  requiredPermissions: string[];
  classification: CapabilityClassification;
  riskTier: CapabilityRiskTier;
  dependencies: string[];
  timeoutSeconds: number;
  maxRetries: number;
  requiresApproval: boolean;
  status: CapabilityStatus;
  version: string;
}

export interface CapabilitiesListResponse {
  total: number;
  capabilities: CapabilityDefinition[];
}

export interface FieldValidationError {
  field: string;
  message: string;
  rejectedValue?: unknown;
}

export interface AseronaErrorPayload {
  code: string;
  category: string;
  message: string;
  fieldErrors?: FieldValidationError[];
  isRetryable: boolean;
  correlationId?: string;
  timestamp: string;
  details?: Record<string, unknown>;
}
