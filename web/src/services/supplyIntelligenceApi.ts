/**
 * Supply Intelligence API Service
 * Strongly typed client matching ASP.NET Core SupplyIntelligenceWorkflowController endpoints.
 */

import { apiRequest } from "./apiClient";

export interface ColdChainIncidentResponse {
  incidentId: string;
  facilityId: string;
  medicineId: string;
  medicineBatchId?: string | null;
  storageZone: string;
  recordedTemperature: number;
  isExcursion: boolean;
  status: string;
  assessmentSummary: string;
  mktCelsius: number;
  quarantineRecommended: boolean;
  detectedAtUtc: string;
}

export interface RecallImpactAssessmentResponse {
  recallNoticeId: string;
  gtin: string;
  batchNumber: string;
  totalUnitsIdentified: number;
  affectedFacilitiesCount: number;
  facilityImpacts: Array<{
    facilityId: string;
    facilityName: string;
    quantityOnHand: number;
    isAlreadyQuarantined: boolean;
  }>;
}

export interface RecallContainmentResponse {
  recallRecordId: string;
  recallNoticeId: string;
  batchNumber: string;
  totalUnitsQuarantined: number;
  facilitiesContainedCount: number;
  isContainmentComplete: boolean;
  status: string;
  reverseLogisticsPlanId: string;
  containedAtUtc: string;
}

export interface SurgePrepositionPlanResponse {
  planId: string;
  pathogenOrCondition: string;
  projectedR0: number;
  targetFacilityId: string;
  medicineId: string;
  projectedDemandUnits: number;
  currentOnHandUnits: number;
  bufferDeficitUnits: number;
  donorDepotId: string;
  donorDepotName: string;
  donorSurplusAvailable: number;
  proposedTransferQuantity: number;
  isDonorRetentionSafe: boolean;
}

export interface FormularyItemDto {
  medicineId: string;
  medicineCode: string;
  genericName: string;
  brandName: string;
  strength: string;
  dosageForm: string;
  isInFormulary: boolean;
  isControlledSubstance: boolean;
  totalNetworkStock: number;
  availableAtFacilities: Array<{
    facilityId: string;
    facilityName: string;
    availableQuantity: number;
  }>;
  approvedEquivalents: Array<{
    medicineId: string;
    genericName: string;
    brandName: string;
    strength: string;
    dosageForm: string;
    equivalenceLevel: string;
    availableQuantity: number;
  }>;
}

export interface SustainableRedistributionPlanResponse {
  planId: string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  medicineId: string;
  medicineName: string;
  selectedBatchId: string;
  selectedBatchNumber: string;
  batchExpiryUtc: string;
  quantityToTransfer: number;
  sourceRetentionDaysAfterTransfer: number;
  isDonorRetentionSafe: boolean;
  directRouteCo2eKg: number;
  consolidatedMilkRunCo2eKg: number;
  netEmissionsSavingsCo2eKg: number;
  recommendedRouteMode: string;
}

export interface DualSourcingPlanResponse {
  planId: string;
  medicineId: string;
  medicineName: string;
  primarySupplierId: string;
  primarySupplierName: string;
  primaryAllocationPercent: number;
  secondarySupplierId: string;
  secondarySupplierName: string;
  secondaryAllocationPercent: number;
  combinedFailureProbability: number;
  hhiReduction: number;
  estimatedTotalCost: number;
}

export interface SupplyIntelligenceKpiResponse {
  activeColdChainExcursions: number;
  activeRecallContainments: number;
  activeSurgePrepositions: number;
  activeDualSourcingContracts: number;
  totalSustainableRedistributionSavingsCo2Kg: number;
}

export const supplyIntelligenceApi = {
  // Workflow A: Cold Chain
  ingestColdChainTelemetry: (payload: {
    facilityId: string;
    medicineId: string;
    medicineBatchId?: string;
    sensorId: string;
    storageZone: string;
    recordedTemperature: number;
  }): Promise<ColdChainIncidentResponse> =>
    apiRequest<ColdChainIncidentResponse>("/api/supply-intelligence/workflows/cold-chain/telemetry", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  resolveColdChainDisposition: (
    incidentId: string,
    payload: {
      dispositionAction: "RELEASE" | "DISPOSE" | "PRIORITY_USE";
      dispositionNotes: string;
    }
  ): Promise<ColdChainIncidentResponse> =>
    apiRequest<ColdChainIncidentResponse>(
      `/api/supply-intelligence/workflows/cold-chain/incidents/${incidentId}/disposition`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Workflow B: Recalls
  assessRecallImpact: (payload: {
    recallNoticeId: string;
    regulatoryAuthority: string;
    recallClass: string;
    gtin: string;
    batchNumber: string;
    medicineId: string;
    reason: string;
  }): Promise<RecallImpactAssessmentResponse> =>
    apiRequest<RecallImpactAssessmentResponse>("/api/supply-intelligence/workflows/recalls/assess", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  executeRecallContainment: (payload: {
    recallNoticeId: string;
    gtin: string;
    batchNumber: string;
    medicineId: string;
    reason: string;
  }): Promise<RecallContainmentResponse> =>
    apiRequest<RecallContainmentResponse>("/api/supply-intelligence/workflows/recalls/contain", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  acknowledgeRecall: (
    recallRecordId: string,
    payload: {
      facilityId: string;
      localStorageLocation?: string;
      acknowledgementSignature?: string;
    }
  ): Promise<boolean> =>
    apiRequest<boolean>(`/api/supply-intelligence/workflows/recalls/${recallRecordId}/acknowledge`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Workflow C: Surge Prepositioning
  simulateSurgePreposition: (payload: {
    surveillanceSignalId: string;
    pathogenOrCondition: string;
    projectedR0: number;
    forecastDays: number;
    targetFacilityId: string;
    medicineId: string;
    projectedDailyConsumption: number;
  }): Promise<SurgePrepositionPlanResponse> =>
    apiRequest<SurgePrepositionPlanResponse>("/api/supply-intelligence/workflows/surge/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  executeSurgePreposition: (planId: string): Promise<string> =>
    apiRequest<string>("/api/supply-intelligence/workflows/surge/preposition/execute", {
      method: "POST",
      body: JSON.stringify({ planId }),
    }),

  // Workflow D: Dual Sourcing
  evaluateDualSourcing: (payload: {
    medicineId: string;
    totalRequiredQuantity: number;
    primarySupplierId: string;
    secondarySupplierId: string;
    primarySplitPercent?: number;
    secondarySplitPercent?: number;
  }): Promise<DualSourcingPlanResponse> =>
    apiRequest<DualSourcingPlanResponse>("/api/supply-intelligence/workflows/dual-sourcing/evaluate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  executeDualSourcing: (planId: string): Promise<string> =>
    apiRequest<string>("/api/supply-intelligence/workflows/dual-sourcing/execute", {
      method: "POST",
      body: JSON.stringify({ planId }),
    }),

  // Workflow E: Formulary Availability
  checkFormularyAvailability: (params: {
    genericName?: string;
    atcCode?: string;
    medicineId?: string;
    facilityId?: string;
  }): Promise<FormularyItemDto[]> => {
    const q = new URLSearchParams();
    if (params.genericName) q.append("genericName", params.genericName);
    if (params.atcCode) q.append("atcCode", params.atcCode);
    if (params.medicineId) q.append("medicineId", params.medicineId);
    if (params.facilityId) q.append("facilityId", params.facilityId);
    const qs = q.toString() ? `?${q.toString()}` : "";
    return apiRequest<FormularyItemDto[]>(`/api/supply-intelligence/workflows/formulary/availability${qs}`);
  },

  // Workflow F: Sustainable Redistribution
  evaluateSustainableRedistribution: (payload: {
    sourceFacilityId: string;
    destinationFacilityId: string;
    medicineId: string;
    requestedQuantity: number;
    routeDistanceKm: number;
  }): Promise<SustainableRedistributionPlanResponse> =>
    apiRequest<SustainableRedistributionPlanResponse>(
      "/api/supply-intelligence/workflows/sustainable-redistribution/evaluate",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  executeSustainableTransfer: (planId: string): Promise<string> =>
    apiRequest<string>("/api/supply-intelligence/workflows/sustainable-redistribution/execute", {
      method: "POST",
      body: JSON.stringify({ planId }),
    }),

  getKpis: (): Promise<SupplyIntelligenceKpiResponse> =>
    apiRequest<SupplyIntelligenceKpiResponse>("/api/supply-intelligence/kpis"),
};

