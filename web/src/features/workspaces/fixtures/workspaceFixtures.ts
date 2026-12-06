/**
 * Realistic Workspace Fixtures for Milestone 2 Role-Based Workspaces
 * Ground-truth realistic fixtures for testing and development isolation.
 */

import type { ColdChainObservationDto, QuarantineRecordDto } from "../../../services/coldChainApi";
import type { ColdChainObservation, StoragePolicy, DispositionStatus } from "../../../components/telemetry/ArrheniusStabilityGauge";
import type { TimeSeriesPoint, SurgeScenario, UncertaintyBand } from "../../../components/telemetry/EpidemicSurgeEnvelope";
import type { RecallRecord, FacilityImpact, BarcodeMatch } from "../../../components/telemetry/RecallContainmentRadar";
import type { FormularyItem, DataQualityRecord, Facility } from "../../../components/telemetry/FormularyLogisticsMatrix";
import type { SupplierPerformanceMetrics, EvidenceRiskIndicator } from "../../../components/telemetry/SupplierRiskPanel";
import type { OptimizedRouteInfo, VehicleClassification, RouteAlternativeScenario } from "../../../components/telemetry/EcoLogisticsPanel";

// ── Shared Reference Facilities ──────────────────────────────────────────────

export const MOCK_FACILITIES = [
  { id: "fac-st-jude", code: "HOSP-001", name: "St. Jude Referral Hospital", city: "Metro City", type: "Referral Hospital", coldChainCapable: true, ambientPallets: 400, coldChainLiters: 12000, ultraColdLiters: 2500, isActive: true },
  { id: "fac-central-depot", code: "DEPOT-001", name: "Central Pharmaceutical Depot", city: "Capital District", type: "Central Depot", coldChainCapable: true, ambientPallets: 2500, coldChainLiters: 65000, ultraColdLiters: 15000, isActive: true },
  { id: "fac-hope-clinic", code: "CLINIC-003", name: "Hope District Hospital", city: "Eastern Province", type: "District Hospital", coldChainCapable: true, ambientPallets: 180, coldChainLiters: 4500, ultraColdLiters: 500, isActive: true },
  { id: "fac-north-clinic", code: "CLINIC-007", name: "North Gateway Community Clinic", city: "Northern Reach", type: "Community Clinic", coldChainCapable: false, ambientPallets: 60, coldChainLiters: 0, ultraColdLiters: 0, isActive: true },
];

// ── 1. Facility Manager Fixtures ─────────────────────────────────────────────

export interface FacilityStoragePosition {
  id: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  storageZone: "Cold Chain (2-8°C)" | "Ambient (15-25°C)" | "Hazardous/Vault";
  onHand: number;
  reserved: number;
  available: number;
  dailyConsumption: number;
  coverDays: number;
  reorderPoint: number;
  healthStatus: "OPTIMAL" | "WARNING" | "CRITICAL";
}

export const MOCK_FACILITY_STORAGE_POSITIONS: FacilityStoragePosition[] = [
  {
    id: "fsp-01",
    medicineId: "med-ins-01",
    medicineCode: "MED-INS-001",
    medicineName: "Insulin Regular 100 IU/mL",
    storageZone: "Cold Chain (2-8°C)",
    onHand: 420,
    reserved: 70,
    available: 350,
    dailyConsumption: 28,
    coverDays: 12.5,
    reorderPoint: 400,
    healthStatus: "CRITICAL",
  },
  {
    id: "fsp-02",
    medicineId: "med-amox-01",
    medicineCode: "MED-AMX-250",
    medicineName: "Amoxicillin 250mg/5mL Suspension",
    storageZone: "Ambient (15-25°C)",
    onHand: 1850,
    reserved: 150,
    available: 1700,
    dailyConsumption: 45,
    coverDays: 37.7,
    reorderPoint: 1200,
    healthStatus: "WARNING",
  },
  {
    id: "fsp-03",
    medicineId: "med-morph-01",
    medicineCode: "MED-MPH-10",
    medicineName: "Morphine Sulfate 10mg/mL",
    storageZone: "Hazardous/Vault",
    onHand: 540,
    reserved: 40,
    available: 500,
    dailyConsumption: 8,
    coverDays: 62.5,
    reorderPoint: 250,
    healthStatus: "OPTIMAL",
  },
  {
    id: "fsp-04",
    medicineId: "med-oxytocin-01",
    medicineCode: "MED-OXY-10",
    medicineName: "Oxytocin 10 IU/mL Ampoules",
    storageZone: "Cold Chain (2-8°C)",
    onHand: 280,
    reserved: 60,
    available: 220,
    dailyConsumption: 22,
    coverDays: 10.0,
    reorderPoint: 350,
    healthStatus: "CRITICAL",
  },
];

export interface StockoutBufferBreachForecast {
  medicineId: string;
  medicineName: string;
  currentAvailable: number;
  consumptionVelocity: number;
  daysToStockout: number;
  bufferBreachDate: string;
  riskSeverity: "HIGH" | "MODERATE" | "LOW";
  mitigationRecommendation: string;
}

export const MOCK_STOCKOUT_RISKS: StockoutBufferBreachForecast[] = [
  {
    medicineId: "med-ins-01",
    medicineName: "Insulin Regular 100 IU/mL",
    currentAvailable: 350,
    consumptionVelocity: 28,
    daysToStockout: 12,
    bufferBreachDate: "2026-11-16",
    riskSeverity: "HIGH",
    mitigationRecommendation: "Immediate inter-facility transfer from Central Depot depot buffer.",
  },
  {
    medicineId: "med-oxytocin-01",
    medicineName: "Oxytocin 10 IU/mL Ampoules",
    currentAvailable: 220,
    consumptionVelocity: 22,
    daysToStockout: 10,
    bufferBreachDate: "2026-11-14",
    riskSeverity: "HIGH",
    mitigationRecommendation: "Urgent PO release or milk-run redistribution from Hope District.",
  },
  {
    medicineId: "med-amox-01",
    medicineName: "Amoxicillin 250mg/5mL",
    currentAvailable: 1700,
    consumptionVelocity: 45,
    daysToStockout: 37,
    bufferBreachDate: "2026-12-11",
    riskSeverity: "MODERATE",
    mitigationRecommendation: "Include in routine weekly replenishment cycle.",
  },
];

export interface IncomingDeliveryItem {
  deliveryId: string;
  trackingNumber: string;
  carrierName: string;
  sourceFacilityName: string;
  itemSummary: string;
  units: number;
  etaUtc: string;
  status: "InTransit" | "Scheduled" | "CustomsHold" | "Delivered";
  hasColdChainMonitoring: boolean;
}

export const MOCK_INCOMING_DELIVERIES: IncomingDeliveryItem[] = [
  {
    deliveryId: "del-9901",
    trackingNumber: "TRK-ASR-88192",
    carrierName: "Aserona Cold-Logistics Express",
    sourceFacilityName: "Central Pharmaceutical Depot",
    itemSummary: "Insulin Regular 100 IU/mL (Batch B-881)",
    units: 600,
    etaUtc: "2026-11-04T18:30:00Z",
    status: "InTransit",
    hasColdChainMonitoring: true,
  },
  {
    deliveryId: "del-9902",
    trackingNumber: "TRK-DHL-44012",
    carrierName: "DHL Global Forwarding",
    sourceFacilityName: "Novartis Logistics Hub",
    itemSummary: "Ceftriaxone 1g Vials",
    units: 1200,
    etaUtc: "2026-11-05T09:00:00Z",
    status: "InTransit",
    hasColdChainMonitoring: false,
  },
];

export interface InterHospitalTransferRequest {
  id: string;
  transferNumber: string;
  sourceFacilityId: string;
  sourceFacilityName: string;
  destinationFacilityId: string;
  destinationFacilityName: string;
  medicineName: string;
  requestedQuantity: number;
  donorRetentionDaysAfterTransfer: number;
  isDonorRetentionSafe: boolean;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  requestedAtUtc: string;
}

export const MOCK_TRANSFER_REQUESTS: InterHospitalTransferRequest[] = [
  {
    id: "tx-req-01",
    transferNumber: "TX-2026-0042",
    sourceFacilityId: "fac-st-jude",
    sourceFacilityName: "St. Jude Referral Hospital",
    destinationFacilityId: "fac-hope-clinic",
    destinationFacilityName: "Hope District Hospital",
    medicineName: "Amoxicillin 250mg/5mL",
    requestedQuantity: 200,
    donorRetentionDaysAfterTransfer: 33.2,
    isDonorRetentionSafe: true,
    status: "PENDING_APPROVAL",
    requestedAtUtc: "2026-11-03T14:20:00Z",
  },
  {
    id: "tx-req-02",
    transferNumber: "TX-2026-0043",
    sourceFacilityId: "fac-st-jude",
    sourceFacilityName: "St. Jude Referral Hospital",
    destinationFacilityId: "fac-north-clinic",
    destinationFacilityName: "North Gateway Community Clinic",
    medicineName: "Insulin Regular 100 IU/mL",
    requestedQuantity: 150,
    donorRetentionDaysAfterTransfer: 7.1,
    isDonorRetentionSafe: false,
    status: "PENDING_APPROVAL",
    requestedAtUtc: "2026-11-03T16:45:00Z",
  },
];

// Telemetry visualizer props for Facility Manager
export const MOCK_FACILITY_ARRHENIUS_PROPS = {
  observations: [
    { timestampUtc: "2026-11-03T10:00:00Z", recordedTemperature: 4.2 },
    { timestampUtc: "2026-11-03T11:00:00Z", recordedTemperature: 4.8 },
    { timestampUtc: "2026-11-03T12:00:00Z", recordedTemperature: 5.5 },
    { timestampUtc: "2026-11-03T13:00:00Z", recordedTemperature: 8.9 },
    { timestampUtc: "2026-11-03T14:00:00Z", recordedTemperature: 9.4 },
    { timestampUtc: "2026-11-03T15:00:00Z", recordedTemperature: 9.1 },
    { timestampUtc: "2026-11-03T16:00:00Z", recordedTemperature: 6.2 },
    { timestampUtc: "2026-11-03T17:00:00Z", recordedTemperature: 4.9 },
  ] as ColdChainObservation[],
  policy: {
    name: "Standard Cold Chain Storage (2°C - 8°C)",
    minTempCelsius: 2,
    maxTempCelsius: 8,
    freezeSensitive: true,
    criticalHighCelsius: 12,
    criticalLowCelsius: 0,
    maxAllowableExcursionMinutes: 720,
  } as StoragePolicy,
  mktCelsius: 7.2,
  isExcursion: true,
  dispositionStatus: "MANDATORY_QUARANTINE" as DispositionStatus,
};

export const MOCK_FACILITY_SURGE_PROPS = {
  historicalDemand: [
    { date: "2026-10-01", value: 45, isObserved: true },
    { date: "2026-10-08", value: 48, isObserved: true },
    { date: "2026-10-15", value: 52, isObserved: true },
    { date: "2026-10-22", value: 58, isObserved: true },
    { date: "2026-10-29", value: 69, isObserved: true },
    { date: "2026-11-03", value: 84, isObserved: true },
  ] as TimeSeriesPoint[],
  projectedRunRate: 84,
  scenarios: [
    {
      id: "sc-seir-r0",
      name: "SEIR Outbreak Projection (R0 = 2.4)",
      r0Rate: 2.4,
      surgeMultiplier: 2.5,
      peakDailyDemand: 280,
      projectionPoints: [
        { date: "2026-11-05", value: 98, isObserved: false },
        { date: "2026-11-10", value: 142, isObserved: false },
        { date: "2026-11-15", value: 210, isObserved: false },
        { date: "2026-11-20", value: 280, isObserved: false },
      ],
    },
  ] as SurgeScenario[],
  uncertaintyBand: {
    upperBoundMultiplier: 1.25,
    lowerBoundMultiplier: 0.8,
    confidenceIntervalPct: 95,
  } as UncertaintyBand,
  stockCoverDays: 8.5,
  bufferBreachDate: "2026-11-12",
  assumptions: [
    "SEIR Model calibrated to Dengue Outbreak Surveillance Signal (R0 = 2.4).",
    "Current local stock: 714 units vs projected 14-day need: 2,100 units.",
    "Donor Depot (Central Depot) retains 45 days buffer post-prepositioning.",
  ],
};

// ── 2. Pharmacist & Store Professional Fixtures ──────────────────────────────

export interface PharmacistBatchItem {
  id: string;
  batchNumber: string;
  gtin: string;
  medicineId: string;
  medicineCode: string;
  medicineName: string;
  strength: string;
  dosageForm: string;
  quantityOnHand: number;
  expiryDateUtc: string;
  daysRemaining: number;
  storageZone: string;
  status: "ACTIVE" | "QUARANTINED" | "EXPIRED" | "RECALLED";
}

export const MOCK_PHARMACIST_BATCHES: PharmacistBatchItem[] = [
  {
    id: "batch-exp-01",
    batchNumber: "LOT-OX-2024A",
    gtin: "07612345678901",
    medicineId: "med-oxytocin-01",
    medicineCode: "MED-OXY-10",
    medicineName: "Oxytocin 10 IU/mL Ampoules",
    strength: "10 IU/mL",
    dosageForm: "Injectable Ampoule",
    quantityOnHand: 90,
    expiryDateUtc: "2026-11-25T00:00:00Z",
    daysRemaining: 21,
    storageZone: "Cold Chain (2-8°C)",
    status: "ACTIVE",
  },
  {
    id: "batch-exp-02",
    batchNumber: "LOT-AM-9912B",
    gtin: "07612345678918",
    medicineId: "med-amox-01",
    medicineCode: "MED-AMX-250",
    medicineName: "Amoxicillin 250mg/5mL",
    strength: "250mg/5mL",
    dosageForm: "Oral Suspension",
    quantityOnHand: 340,
    expiryDateUtc: "2026-12-18T00:00:00Z",
    daysRemaining: 44,
    storageZone: "Ambient (15-25°C)",
    status: "ACTIVE",
  },
  {
    id: "batch-exp-03",
    batchNumber: "LOT-CEF-8821C",
    gtin: "07612345678925",
    medicineId: "med-ceft-01",
    medicineCode: "MED-CEF-1G",
    medicineName: "Ceftriaxone 1g Powder for Injection",
    strength: "1g",
    dosageForm: "Vial",
    quantityOnHand: 480,
    expiryDateUtc: "2027-01-20T00:00:00Z",
    daysRemaining: 77,
    storageZone: "Ambient (15-25°C)",
    status: "ACTIVE",
  },
  {
    id: "batch-quar-01",
    batchNumber: "LOT-INS-7712Q",
    gtin: "07612345678932",
    medicineId: "med-ins-01",
    medicineCode: "MED-INS-001",
    medicineName: "Insulin Regular 100 IU/mL",
    strength: "100 IU/mL",
    dosageForm: "Vial (10mL)",
    quantityOnHand: 120,
    expiryDateUtc: "2027-06-30T00:00:00Z",
    daysRemaining: 238,
    storageZone: "Quarantine Vault",
    status: "QUARANTINED",
  },
];

export const MOCK_COLD_CHAIN_INCIDENTS: ColdChainObservationDto[] = [
  {
    id: "cce-001",
    facilityId: "fac-st-jude",
    medicineId: "med-ins-01",
    medicineBatchId: "batch-quar-01",
    sensorId: "BLE-TEMP-SN-9941",
    storageZone: "Cold Chain Vault 2",
    recordedTemperature: 9.4,
    minThreshold: 2.0,
    maxThreshold: 8.0,
    durationMinutes: 180,
    isExcursion: true,
    recordedAtUtc: "2026-11-03T14:00:00Z",
    notes: "Secondary compressor failure triggered excursion >8.0°C. Batch quarantined for disposition review.",
  },
];

export const MOCK_PHARMACIST_QUARANTINES: QuarantineRecordDto[] = [
  {
    id: "qr-001",
    batchId: "batch-quar-01",
    facilityId: "fac-st-jude",
    quarantineReason: "MKT thermal excursion observed (9.4°C for 3.0 hours). Exceeds cold-chain limit.",
    status: "ACTIVE",
    quarantinedAtUtc: "2026-11-03T14:30:00Z",
    quarantinedByUserId: "user-pharm-01",
  },
];

export const MOCK_RECALL_PROPS = {
  recallRecord: {
    recallRecordId: "rec-notice-2026-08",
    recallNoticeId: "RN-2026-08",
    gtin: "07612345679999",
    batchNumber: "LOT-HEP-2026-X",
    medicineName: "Heparin Sodium 5,000 USP Units/mL",
    recallClass: "CLASS_I" as const,
    reason: "Particulate matter contamination identified during sterile batch sterility testing.",
    status: "PartiallyContained",
    isContainmentComplete: false,
    totalUnitsIdentified: 1800,
    totalUnitsQuarantined: 570,
  } as RecallRecord,
  affectedFacilities: [
    { facilityId: "fac-st-jude", facilityName: "St. Jude Referral Hospital", quantityOnHand: 120, isAlreadyQuarantined: true, acknowledgedAt: "2026-11-02T12:00:00Z", storageLocation: "Vault Shelf C-12" },
    { facilityId: "fac-hope-clinic", facilityName: "Hope District Hospital", quantityOnHand: 80, isAlreadyQuarantined: false },
    { facilityId: "fac-central-depot", facilityName: "Central Pharmaceutical Depot", quantityOnHand: 450, isAlreadyQuarantined: true, acknowledgedAt: "2026-11-02T10:00:00Z", storageLocation: "Depot Quarantine Bay" },
  ] as FacilityImpact[],
  potentialMatches: [
    {
      barcode: "(01)07612345679999(10)LOT-HEP-2026-X(17)261102",
      gtin: "07612345679999",
      batchNumber: "LOT-HEP-2026-X",
      serialNumber: "SN-9988124",
      scannedAt: "2026-11-02T10:15:00Z",
      facilityId: "fac-st-jude",
      facilityName: "St. Jude Pharmacy",
      matchType: "EXACT_BATCH_MATCH" as const,
      quarantineStatus: "QUARANTINED" as const,
    },
  ] as BarcodeMatch[],
  inTransitShipments: [],
  isContainmentComplete: false,
};

export const MOCK_FORMULARY_PROPS = {
  items: [
    {
      medicineId: "med-amox-01",
      medicineCode: "MED-AMX-250",
      brandName: "Amoxil",
      genericName: "Amoxicillin",
      atcCode: "J01CA04",
      strength: "250 mg / 5 mL",
      dosageForm: "Powder for Oral Suspension",
      packSize: "100 mL Bottle",
      catalogueSource: "WHO_NEML" as const,
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 2500,
      facilityAvailability: [
        { facilityId: "fac-st-jude", facilityName: "St. Jude Referral Hospital", quantityOnHand: 1700, quantityQuarantined: 0, availableQuantity: 1700, stockStatus: "OPTIMAL" as const },
        { facilityId: "fac-hope-clinic", facilityName: "Hope District Hospital", quantityOnHand: 420, quantityQuarantined: 0, availableQuantity: 420, stockStatus: "LOW" as const },
      ],
      verificationStatus: "REGULATORY_VERIFIED" as const,
      lastVerifiedAtUtc: "2026-10-15T00:00:00Z",
      verifiedByAuthority: "WHO Model List Verification Authority",
    },
    {
      medicineId: "med-amp-01",
      medicineCode: "MED-AMP-250",
      brandName: "Omnipen",
      genericName: "Ampicillin",
      atcCode: "J01CA01",
      strength: "250 mg / 5 mL",
      dosageForm: "Powder for Oral Suspension",
      packSize: "100 mL Bottle",
      catalogueSource: "NATIONAL_FORMULARY" as const,
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 800,
      facilityAvailability: [
        { facilityId: "fac-st-jude", facilityName: "St. Jude Referral Hospital", quantityOnHand: 800, quantityQuarantined: 0, availableQuantity: 800, stockStatus: "OPTIMAL" as const },
      ],
      verificationStatus: "REGULATORY_VERIFIED" as const,
      lastVerifiedAtUtc: "2026-10-18T00:00:00Z",
      verifiedByAuthority: "National Formulary Standard Directorate",
    },
  ] as FormularyItem[],
  authorizedFacilities: [
    { id: "fac-st-jude", code: "HOSP-001", name: "St. Jude Referral Hospital", isActive: true },
    { id: "fac-central-depot", code: "DEPOT-001", name: "Central Pharmaceutical Depot", isActive: true },
    { id: "fac-hope-clinic", code: "CLINIC-003", name: "Hope District Hospital", isActive: true },
  ] as Facility[],
  dataQualityStatus: {
    freshnessTimestampUtc: "2026-11-04T00:00:00Z",
    completenessScorePct: 98.4,
    validationSource: "National Regulatory Health Directorate (NRHD)",
    unverifiedAttributesCount: 0,
  } as DataQualityRecord,
};

// ── 3. Procurement Executive Fixtures ────────────────────────────────────────

export interface SupplierPerformanceRecord {
  id: string;
  supplierName: string;
  accreditationStatus: "ACCREDITED" | "CONDITIONAL" | "SUSPENDED";
  sampleSize: number;
  otifRatePct: number;
  leadTimeMeanDays: number;
  leadTimeVarianceDays: number;
  deliveryReliabilityPct: number;
  isSingleSource: boolean;
  marketShareCategoryPct: number;
  category: string;
}

export const MOCK_SUPPLIERS: SupplierPerformanceRecord[] = [
  {
    id: "sup-novartis",
    supplierName: "Novartis International AG",
    accreditationStatus: "ACCREDITED",
    sampleSize: 24,
    otifRatePct: 96.2,
    leadTimeMeanDays: 8.4,
    leadTimeVarianceDays: 1.2,
    deliveryReliabilityPct: 98.0,
    isSingleSource: false,
    marketShareCategoryPct: 45.0,
    category: "Thermosensitive Biologics",
  },
  {
    id: "sup-cipla",
    supplierName: "Cipla Medpro",
    accreditationStatus: "ACCREDITED",
    sampleSize: 18,
    otifRatePct: 92.5,
    leadTimeMeanDays: 12.1,
    leadTimeVarianceDays: 3.8,
    deliveryReliabilityPct: 94.1,
    isSingleSource: false,
    marketShareCategoryPct: 35.0,
    category: "Antibiotics & Anti-Infectives",
  },
  {
    id: "sup-apex",
    supplierName: "Apex Pharma Logistics",
    accreditationStatus: "CONDITIONAL",
    sampleSize: 2,
    otifRatePct: 75.0,
    leadTimeMeanDays: 16.0,
    leadTimeVarianceDays: 0,
    deliveryReliabilityPct: 70.0,
    isSingleSource: false,
    marketShareCategoryPct: 12.0,
    category: "Critical Care",
  },
  {
    id: "sup-monopoly-specialty",
    supplierName: "Vanguard Rare Diseases Ltd",
    accreditationStatus: "ACCREDITED",
    sampleSize: 9,
    otifRatePct: 88.0,
    leadTimeMeanDays: 28.5,
    leadTimeVarianceDays: 14.2,
    deliveryReliabilityPct: 82.5,
    isSingleSource: true,
    marketShareCategoryPct: 100.0,
    category: "Orphan & Specialty",
  },
];

export interface PurchaseOrderPipelineRow {
  id: string;
  poNumber: string;
  supplierName: string;
  totalCostUsd: number;
  itemCount: number;
  status: "Draft" | "PendingApproval" | "Approved" | "Dispatched" | "Delivered" | "Rejected";
  requiresStepUp: boolean;
  requestedAtUtc: string;
}

export const MOCK_PURCHASE_ORDERS_PIPELINE: PurchaseOrderPipelineRow[] = [
  {
    id: "po-101",
    poNumber: "PO-2026-0089",
    supplierName: "Novartis International AG",
    totalCostUsd: 64500.0,
    itemCount: 4,
    status: "PendingApproval",
    requiresStepUp: true,
    requestedAtUtc: "2026-11-03T11:15:00Z",
  },
  {
    id: "po-102",
    poNumber: "PO-2026-0090",
    supplierName: "Cipla Medpro",
    totalCostUsd: 14200.0,
    itemCount: 2,
    status: "PendingApproval",
    requiresStepUp: false,
    requestedAtUtc: "2026-11-03T15:30:00Z",
  },
  {
    id: "po-103",
    poNumber: "PO-2026-0087",
    supplierName: "Sandoz Global",
    totalCostUsd: 28900.0,
    itemCount: 3,
    status: "Approved",
    requiresStepUp: false,
    requestedAtUtc: "2026-11-02T09:40:00Z",
  },
];

export const MOCK_SUPPLIER_RISK_PROPS = {
  supplier: {
    supplierId: "sup-novartis",
    supplierName: "Novartis International AG",
    statedLeadTimeDays: 7,
    totalOrders: 24,
    completedDeliveries: 24,
    onTimeDeliveries: 23,
    onTimeInFullRatePct: 96.2,
    averageLeadTimeDays: 8.4,
    leadTimeVarianceDays: 1.2,
    leadTimeStdDevDays: 1.1,
    fulfillmentRatePct: 98.0,
    cancelledOrders: 0,
    riskTier: "LOW" as const,
    dataQualityCaveats: ["Physical delivery scans cross-referenced with Advance Shipping Notices (ASN)"],
    calculatedAtUtc: "2026-11-03T12:00:00Z",
    history: [
      {
        deliveryId: "del-nov-01",
        purchaseOrderId: "po-nov-01",
        expectedDateUtc: "2026-10-15T00:00:00Z",
        deliveredDateUtc: "2026-10-15T00:00:00Z",
        leadTimeDays: 8,
        isOnTime: true,
        isInFull: true,
        temperatureExcursionDetected: false,
      },
    ],
  } as SupplierPerformanceMetrics,
  riskIndicators: [
    {
      indicatorKey: "ri-01",
      title: "WHO Pre-qualification Verified",
      severity: "INFO" as const,
      metricValue: "Valid",
      evidenceSource: "WHO Prequalification Registry",
      observedTimestampUtc: "2026-10-01T00:00:00Z",
      impactDescription: "PQ Certificate valid through Dec 2027.",
    },
    {
      indicatorKey: "ri-02",
      title: "GDP Thermal Corridor Audited",
      severity: "INFO" as const,
      metricValue: "Audited",
      evidenceSource: "National GDP Surveillance Log",
      observedTimestampUtc: "2026-10-15T00:00:00Z",
      impactDescription: "Active logger integration with continuous MKT reporting.",
    },
  ] as EvidenceRiskIndicator[],
};

// ── 4. Logistics Coordinator Fixtures ────────────────────────────────────────

export interface LogisticsActiveShipment {
  id: string;
  shipmentNumber: string;
  sourceName: string;
  destinationName: string;
  carrierName: string;
  vehicleType: string;
  routeDistanceKm: number;
  payloadMassKg: number;
  maxMassKg: number;
  payloadUtilizationPct: number;
  etaUtc: string;
  status: "InTransit" | "Delayed" | "Delivered";
  hasColdChainExcursion: boolean;
  currentTempCelsius?: number;
}

export const MOCK_LOGISTICS_SHIPMENTS: LogisticsActiveShipment[] = [
  {
    id: "shp-881",
    shipmentNumber: "SHP-2026-0812",
    sourceName: "Central Pharmaceutical Depot",
    destinationName: "St. Jude Referral Hospital",
    carrierName: "Aserona Cold-Logistics Fleet #3",
    vehicleType: "Refrigerated Rigid Truck (7.5t)",
    routeDistanceKm: 48.5,
    payloadMassKg: 2850,
    maxMassKg: 3500,
    payloadUtilizationPct: 81.4,
    etaUtc: "2026-11-04T18:30:00Z",
    status: "InTransit",
    hasColdChainExcursion: false,
    currentTempCelsius: 4.6,
  },
  {
    id: "shp-882",
    shipmentNumber: "SHP-2026-0813",
    sourceName: "Central Pharmaceutical Depot",
    destinationName: "Hope District Hospital",
    carrierName: "Regional Express #7",
    vehicleType: "Standard Cargo Van (3.5t)",
    routeDistanceKm: 112.0,
    payloadMassKg: 620,
    maxMassKg: 1500,
    payloadUtilizationPct: 41.3,
    etaUtc: "2026-11-04T21:00:00Z",
    status: "Delayed",
    hasColdChainExcursion: false,
    currentTempCelsius: 18.2,
  },
];

export interface ReverseLogisticsManifest {
  manifestId: string;
  originFacilityName: string;
  targetDestructionDepot: string;
  batchNumber: string;
  medicineName: string;
  quantityUnits: number;
  quarantineReason: string;
  custodyTransferSignature: string;
  status: "SCHEDULED_PICKUP" | "IN_TRANSIT" | "RECEIVED_AT_VAULT";
}

export const MOCK_REVERSE_LOGISTICS: ReverseLogisticsManifest[] = [
  {
    manifestId: "REV-2026-019",
    originFacilityName: "St. Jude Referral Hospital",
    targetDestructionDepot: "Central GxP Destruction Vault",
    batchNumber: "LOT-HEP-2026-X",
    medicineName: "Heparin Sodium 5,000 IU/mL",
    quantityUnits: 120,
    quarantineReason: "Regulatory Recall Class I: Particulate Contamination",
    custodyTransferSignature: "SIG-ELEC-PHARM-882",
    status: "SCHEDULED_PICKUP",
  },
];

export const MOCK_ECO_LOGISTICS_PROPS = {
  route: {
    originFacilityName: "Central Pharmaceutical Depot",
    destinationFacilityName: "St. Jude Referral Hospital",
    totalDistanceKm: 48.5,
    totalDurationMinutes: 65,
  } as OptimizedRouteInfo,
  vehicleType: "RIGID_REEFER_TRUCK" as VehicleClassification,
  payloadUtilizationPct: 81.4,
  refrigerationEnergyKwh: 12.8,
  estimatedCo2eKg: 34.2,
  emissionFactorSource: "GLEC Framework v3.0 / ISO 14083:2023 Default Road Freight",
  alternatives: [
    {
      id: "rt-alt-milkrun",
      scenarioName: "Consolidated Multi-Stop Milk-Run (Depot -> St. Jude -> Hope)",
      routeMode: "CONSOLIDATED_MILK_RUN" as const,
      totalDistanceKm: 135.0,
      totalDurationMinutes: 180,
      estimatedCo2eKg: 52.8,
      co2eSavingsPct: 22.4,
      donorRetentionSafe: true,
      rationale: "Consolidates delivery with backhaul pickup, avoiding empty deadheading.",
    },
  ] as RouteAlternativeScenario[],
};

// ── 5. Network Administrator Fixtures ────────────────────────────────────────

export interface ApiGatewayTelemetry {
  uptimeSeconds: number;
  memoryWorkingSetMb: number;
  databaseConnected: boolean;
  latencyP50Ms: number;
  latencyP95Ms: number;
  latencyP99Ms: number;
  status2xxPct: number;
  status4xxPct: number;
  status5xxPct: number;
}

export const MOCK_GATEWAY_TELEMETRY: ApiGatewayTelemetry = {
  uptimeSeconds: 846200,
  memoryWorkingSetMb: 412,
  databaseConnected: true,
  latencyP50Ms: 18,
  latencyP95Ms: 64,
  latencyP99Ms: 138,
  status2xxPct: 99.4,
  status4xxPct: 0.58,
  status5xxPct: 0.02,
};

export interface IntegrationFeedStatus {
  feedName: string;
  protocol: string;
  endpoint: string;
  status: "ONLINE" | "DEGRADED" | "OFFLINE";
  eventsProcessed24h: number;
  errorCount24h: number;
  lastHeartbeatUtc: string;
}

export const MOCK_INTEGRATION_FEEDS: IntegrationFeedStatus[] = [
  { feedName: "SignalR Transfer Hub", protocol: "WebSocket / SSE", endpoint: "/hubs/transfers", status: "ONLINE", eventsProcessed24h: 18450, errorCount24h: 0, lastHeartbeatUtc: "2026-11-04T04:10:00Z" },
  { feedName: "ANSI X12 EDI Gateway", protocol: "AS2 / SFTP", endpoint: "/api/edi/transactions", status: "ONLINE", eventsProcessed24h: 3120, errorCount24h: 2, lastHeartbeatUtc: "2026-11-04T04:08:00Z" },
  { feedName: "GS1 EPCIS 2.0 Repository", protocol: "JSON-LD REST", endpoint: "/api/epcis/events", status: "ONLINE", eventsProcessed24h: 8900, errorCount24h: 1, lastHeartbeatUtc: "2026-11-04T04:09:30Z" },
  { feedName: "HL7 FHIR R4 Ingestion", protocol: "FHIR REST", endpoint: "/api/fhir/SupplyRequest", status: "ONLINE", eventsProcessed24h: 4200, errorCount24h: 0, lastHeartbeatUtc: "2026-11-04T04:10:00Z" },
];

export interface SsoProviderConfig {
  id: string;
  name: string;
  protocol: "OIDC" | "SAML 2.0";
  issuerUrl: string;
  clientId: string;
  domainMappings: string[];
  mfaEnforced: boolean;
  status: "ACTIVE" | "INACTIVE";
}

export const MOCK_SSO_PROVIDERS: SsoProviderConfig[] = [
  {
    id: "sso-okta",
    name: "Enterprise Okta Workforce",
    protocol: "OIDC",
    issuerUrl: "https://health-network.okta.com",
    clientId: "aserona-core-web-prod",
    domainMappings: ["@health.gov", "@hospitalnet.org"],
    mfaEnforced: true,
    status: "ACTIVE",
  },
  {
    id: "sso-entra",
    name: "Microsoft Entra ID (Azure AD)",
    protocol: "SAML 2.0",
    issuerUrl: "https://login.microsoftonline.com/health-tenant/v2.0",
    clientId: "spn:aserona-federation",
    domainMappings: ["@regionalhealth.org"],
    mfaEnforced: true,
    status: "ACTIVE",
  },
];

export interface AgentCalibrationRecord {
  agentName: string;
  specialization: string;
  operationalStatus: "IDLE" | "ACTIVE" | "CALIBRATING";
  keyParameterName: string;
  keyParameterValue: string;
  executionCount24h: number;
  avgLatencyMs: number;
  toolSuccessRatePct: number;
}

export const MOCK_AGENT_CALIBRATIONS: AgentCalibrationRecord[] = [
  { agentName: "ColdChainAgent", specialization: "USP <1150> Arrhenius MKT Calculation", operationalStatus: "ACTIVE", keyParameterName: "Activation Energy Ea", keyParameterValue: "83.14 kJ/mol", executionCount24h: 420, avgLatencyMs: 310, toolSuccessRatePct: 99.8 },
  { agentName: "RecallContainmentAgent", specialization: "GS1 EPCIS 2.0 Batch Intercept", operationalStatus: "ACTIVE", keyParameterName: "Target Depot Quarantine", keyParameterValue: "DEPOT-001", executionCount24h: 88, avgLatencyMs: 440, toolSuccessRatePct: 100.0 },
  { agentName: "FormularyAgent", specialization: "WHO NEML ATC Equivalence Guardrail", operationalStatus: "ACTIVE", keyParameterName: "Substitution Policy", keyParameterValue: "STRICT_NON_CLINICAL", executionCount24h: 650, avgLatencyMs: 280, toolSuccessRatePct: 99.5 },
  { agentName: "EpidemicForesightAgent", specialization: "SEIR Dynamic R0 Surge Envelopes", operationalStatus: "ACTIVE", keyParameterName: "Baseline R0", keyParameterValue: "2.40", executionCount24h: 140, avgLatencyMs: 580, toolSuccessRatePct: 99.1 },
  { agentName: "SupplierRiskAgent", specialization: "Empirical OTIF & Dual Sourcing 70/30", operationalStatus: "ACTIVE", keyParameterName: "Split Ratio", keyParameterValue: "70 / 30", executionCount24h: 310, avgLatencyMs: 390, toolSuccessRatePct: 100.0 },
];

export interface CryptographicAuditVerification {
  isChainIntact: boolean;
  totalRecordsVerified: number;
  brokenSequenceNumber: number | null;
  latestRootHash: string;
  detectedAnomaly: string | null;
  lastVerificationUtc: string;
}

export const MOCK_AUDIT_INTEGRITY: CryptographicAuditVerification = {
  isChainIntact: true,
  totalRecordsVerified: 148290,
  brokenSequenceNumber: null,
  latestRootHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  detectedAnomaly: null,
  lastVerificationUtc: "2026-11-04T04:00:00Z",
};
