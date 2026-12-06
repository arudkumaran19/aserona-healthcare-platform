/**
 * Centralized Mock Fixtures for Milestone 3 Supporting Domain Panels:
 * - RecallAcknowledgementPanel
 * - ColdChainIncidentPanel
 * - SupplierPerformanceTable
 * - IntegrationHealthPanel
 * - ScenarioComparisonPanel
 */

// ==========================================
// 1. Recall Acknowledgement Types & Data
// ==========================================

export interface FacilityAcknowledgement {
  facilityId: string;
  facilityName: string;
  facilityType?: string;
  quantityOnHand: number;
  quarantinedQuantity: number;
  storageLocation: string;
  status: 'PENDING' | 'ACKNOWLEDGED' | 'QUARANTINED' | 'REVERSE_LOGISTICS_SCHEDULED';
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  verificationNotes?: string;
}

export interface ReverseLogisticsLegProgress {
  legId: string;
  manifestNumber: string;
  pickupFacilityId: string;
  pickupFacilityName: string;
  destinationDepotName: string;
  unitsToReturn: number;
  carrierName: string;
  custodySealHash?: string;
  estimatedTransitHours: number;
  status: 'SCHEDULED' | 'IN_TRANSIT' | 'RECEIVED_AT_DEPOT' | 'DESTROYED';
  dispatchedAtUtc?: string;
  receivedAtUtc?: string;
}

export interface RecallRecordItem {
  recallRecordId: string;
  recallNoticeId: string;
  gtin: string;
  batchNumber: string;
  medicineName: string;
  recallClass: 'CLASS_I' | 'CLASS_II' | 'CLASS_III';
  reason: string;
  status: string;
  isContainmentComplete: boolean;
  totalUnitsIdentified: number;
  totalUnitsQuarantined: number;
  initiatedAtUtc: string;
}

export const MOCK_RECALL_RECORD: RecallRecordItem = {
  recallRecordId: 'REC-2026-PARTICULATE-01',
  recallNoticeId: 'NMRA-REC-2026-088',
  gtin: '07046261234567',
  batchNumber: 'LOT-HEP-2026-X',
  medicineName: 'Heparin Sodium 5,000 USP Units/mL',
  recallClass: 'CLASS_I',
  reason: 'Sub-visible glass particulate contamination identified during third-party pharmacovigilance sampling.',
  status: 'ACTIVE_CONTAINMENT',
  isContainmentComplete: false,
  totalUnitsIdentified: 1800,
  totalUnitsQuarantined: 1250,
  initiatedAtUtc: '2026-11-03T18:00:00Z',
};

export const MOCK_FACILITY_ACKNOWLEDGEMENTS: FacilityAcknowledgement[] = [
  {
    facilityId: 'fac-colombo-central',
    facilityName: 'Colombo Central Hospital',
    facilityType: 'Tertiary Teaching Hospital',
    quantityOnHand: 450,
    quarantinedQuantity: 450,
    storageLocation: 'Quarantine Bay 2 (Red Vault)',
    status: 'QUARANTINED',
    acknowledgedAt: '2026-11-03T19:30:00Z',
    acknowledgedBy: 'Dr. C. Rajapaksa (Chief Pharmacist)',
    verificationNotes: 'Stock physically inspected, tagged with neon biohazard flags, and locked in designated quarantine vault.',
  },
  {
    facilityId: 'fac-kandy-gen',
    facilityName: 'Kandy General Hospital',
    facilityType: 'Provincial General Hospital',
    quantityOnHand: 800,
    quarantinedQuantity: 800,
    storageLocation: 'Central Cold Vault Quarantine Cage B',
    status: 'REVERSE_LOGISTICS_SCHEDULED',
    acknowledgedAt: '2026-11-03T20:15:00Z',
    acknowledgedBy: 'D. Silva (Store Officer)',
    verificationNotes: 'Reverse logistics custody manifest RL-MNF-8812 assigned to secure carrier.',
  },
  {
    facilityId: 'fac-galle-karapitiya',
    facilityName: 'Karapitiya Teaching Hospital Galle',
    facilityType: 'Teaching Hospital',
    quantityOnHand: 550,
    quarantinedQuantity: 0,
    storageLocation: 'Main Dispensary Shelf 4A (Unisolated)',
    status: 'PENDING',
    verificationNotes: 'Facility has not yet confirmed physical isolation in secure quarantine bay.',
  },
];

export const MOCK_REVERSE_LOGISTICS_LEGS: ReverseLogisticsLegProgress[] = [
  {
    legId: 'leg-001',
    manifestNumber: 'RL-MNF-8812',
    pickupFacilityId: 'fac-kandy-gen',
    pickupFacilityName: 'Kandy General Hospital',
    destinationDepotName: 'Central Medical Supplies Division (MSD) Secure Disposal Vault',
    unitsToReturn: 800,
    carrierName: 'SecurePharma Logistics Ltd',
    custodySealHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    estimatedTransitHours: 4.5,
    status: 'IN_TRANSIT',
    dispatchedAtUtc: '2026-11-04T00:30:00Z',
  },
  {
    legId: 'leg-002',
    manifestNumber: 'RL-MNF-8813',
    pickupFacilityId: 'fac-colombo-central',
    pickupFacilityName: 'Colombo Central Hospital',
    destinationDepotName: 'Central MSD Secure Disposal Vault',
    unitsToReturn: 450,
    carrierName: 'SecurePharma Logistics Ltd',
    custodySealHash: 'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb',
    estimatedTransitHours: 1.5,
    status: 'SCHEDULED',
  },
];

// ==========================================
// 2. Cold Chain Incident Types & Data
// ==========================================

export interface ColdChainIncidentRecord {
  incidentId: string;
  facilityId: string;
  facilityName: string;
  batchNumber: string;
  medicineId: string;
  medicineName: string;
  sensorId: string;
  storageZone: string;
  peakTemperatureCelsius: number;
  lowestTemperatureCelsius: number;
  durationMinutes: number;
  mktCelsius?: number;
  isFreezeInvalidation: boolean;
  detectedAtUtc: string;
  status: 'ACTIVE_EXCURSION' | 'UNDER_REVIEW' | 'QUARANTINED' | 'RESOLVED';
  dispositionAction?: 'RELEASE' | 'DISPOSE' | 'PRIORITY_USE' | 'INVESTIGATE';
  dispositionNotes?: string;
  resolvedAtUtc?: string;
  resolvedBy?: string;
  observations: Array<{
    timestampUtc: string;
    recordedTemperature: number;
    isExcursion: boolean;
  }>;
}

export const MOCK_COLD_CHAIN_INCIDENTS: ColdChainIncidentRecord[] = [
  {
    incidentId: 'INC-CC-2026-001',
    facilityId: 'fac-peradeniya',
    facilityName: 'Peradeniya Teaching Hospital Cold Store',
    batchNumber: 'LOT-INS-8812',
    medicineId: 'MED-INS-GLARG',
    medicineName: 'Insulin Glargine 100 IU/mL Injection',
    sensorId: 'SEN-COLD-04',
    storageZone: 'Cold Room Zone A (2°C - 8°C)',
    peakTemperatureCelsius: 12.4,
    lowestTemperatureCelsius: 3.2,
    durationMinutes: 140,
    mktCelsius: 9.4,
    isFreezeInvalidation: false,
    detectedAtUtc: '2026-11-04T00:15:00Z',
    status: 'UNDER_REVIEW',
    observations: [
      { timestampUtc: '2026-11-04T00:00:00Z', recordedTemperature: 4.8, isExcursion: false },
      { timestampUtc: '2026-11-04T00:30:00Z', recordedTemperature: 7.9, isExcursion: false },
      { timestampUtc: '2026-11-04T01:00:00Z', recordedTemperature: 10.4, isExcursion: true },
      { timestampUtc: '2026-11-04T01:30:00Z', recordedTemperature: 12.4, isExcursion: true },
      { timestampUtc: '2026-11-04T02:00:00Z', recordedTemperature: 8.8, isExcursion: true },
      { timestampUtc: '2026-11-04T02:30:00Z', recordedTemperature: 5.2, isExcursion: false },
    ],
  },
  {
    incidentId: 'INC-CC-2026-002',
    facilityId: 'fac-badulla-gh',
    facilityName: 'Badulla Provincial General Hospital',
    batchNumber: 'LOT-OXY-4491',
    medicineId: 'MED-OXYTOCIN',
    medicineName: 'Oxytocin 10 IU/mL Injection',
    sensorId: 'SEN-CHEST-FREEZER-01',
    storageZone: 'Backup Cold Locker 2',
    peakTemperatureCelsius: 6.8,
    lowestTemperatureCelsius: -2.4, // Sub-zero freeze trigger!
    durationMinutes: 95,
    mktCelsius: undefined, // Invalidated due to sub-zero freeze
    isFreezeInvalidation: true,
    detectedAtUtc: '2026-11-03T21:40:00Z',
    status: 'QUARANTINED',
    dispositionAction: 'DISPOSE',
    dispositionNotes: 'Critical freeze invalidation detected (<0.0°C). Oxytocin quaternary protein structure permanently denatured.',
    observations: [
      { timestampUtc: '2026-11-03T21:00:00Z', recordedTemperature: 3.5, isExcursion: false },
      { timestampUtc: '2026-11-03T21:30:00Z', recordedTemperature: 0.8, isExcursion: false },
      { timestampUtc: '2026-11-03T22:00:00Z', recordedTemperature: -2.4, isExcursion: true },
      { timestampUtc: '2026-11-03T22:30:00Z', recordedTemperature: -0.8, isExcursion: true },
      { timestampUtc: '2026-11-03T23:00:00Z', recordedTemperature: 4.1, isExcursion: false },
    ],
  },
];

export const MOCK_STORAGE_POLICY = {
  name: 'WHO Cold Storage Standard (2°C to 8°C)',
  minTempCelsius: 2.0,
  maxTempCelsius: 8.0,
  freezeSensitive: true,
  criticalHighCelsius: 15.0,
  criticalLowCelsius: 0.0,
  maxAllowableExcursionMinutes: 120,
};

export const MOCK_STABILITY_EVIDENCE_VALIDATED = {
  evidenceRef: 'STAB-GLARG-2024-SANOF',
  dossierTitle: 'Manufacturer Thermal Stress Stability Study for Insulin Glargine (USP/EP)',
  isAvailable: true,
  assessmentStatus: 'VALIDATED_EVIDENCE_ATTACHED' as const,
  summary:
    'Accelerated kinetic study confirms 98.4% biological potency retention after single excursions up to 15°C for cumulative durations < 360 minutes.',
};

export const MOCK_STABILITY_EVIDENCE_MISSING = {
  evidenceRef: '',
  dossierTitle: '',
  isAvailable: false,
  assessmentStatus: 'NO_VALIDATED_EVIDENCE' as const,
};

// ==========================================
// 3. Supplier Performance Types & Data
// ==========================================

export interface SupplierPerformanceRow {
  supplierId: string;
  supplierName: string;
  category: string;
  statedLeadTimeDays: number;
  totalOrders: number;
  completedDeliveries: number;
  onTimeDeliveries: number;
  onTimeInFullRatePct: number;
  averageLeadTimeDays: number;
  leadTimeVarianceDays: number;
  leadTimeStdDevDays?: number;
  deliveryReliabilityPct: number;
  isSingleSource: boolean;
  marketShareCategoryPct?: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'INSUFFICIENT_DATA';
  dataQualityCaveats: string[];
  lastDeliveryDateUtc?: string;
}

export const MOCK_SUPPLIER_PERFORMANCE_ROWS: SupplierPerformanceRow[] = [
  {
    supplierId: 'sup-state-pharma',
    supplierName: 'State Pharmaceuticals Manufacturing Corporation (SPMC)',
    category: 'Essential Oral Solids & Suspensions',
    statedLeadTimeDays: 14,
    totalOrders: 48,
    completedDeliveries: 46,
    onTimeDeliveries: 42,
    onTimeInFullRatePct: 91.3,
    averageLeadTimeDays: 15.2,
    leadTimeVarianceDays: 1.2,
    leadTimeStdDevDays: 1.8,
    deliveryReliabilityPct: 94.2,
    isSingleSource: false,
    marketShareCategoryPct: 42.0,
    riskTier: 'LOW',
    dataQualityCaveats: ['Fully audited via electronic ERP receiving receipts.'],
    lastDeliveryDateUtc: '2026-11-02T14:30:00Z',
  },
  {
    supplierId: 'sup-lanka-biologics',
    supplierName: 'Lanka Biologics & Vaccines PLC',
    category: 'Cold-Chain Biologics & Sera',
    statedLeadTimeDays: 21,
    totalOrders: 32,
    completedDeliveries: 30,
    onTimeDeliveries: 24,
    onTimeInFullRatePct: 78.5,
    averageLeadTimeDays: 24.8,
    leadTimeVarianceDays: 3.8,
    leadTimeStdDevDays: 4.1,
    deliveryReliabilityPct: 81.2,
    isSingleSource: true,
    marketShareCategoryPct: 68.0,
    riskTier: 'HIGH',
    dataQualityCaveats: ['Single-source vulnerability identified for antivenom and rabies sera.'],
    lastDeliveryDateUtc: '2026-10-28T09:15:00Z',
  },
  {
    supplierId: 'sup-ceylon-generics',
    supplierName: 'Ceylon Generics Ltd',
    category: 'Injectables & Infusions',
    statedLeadTimeDays: 10,
    totalOrders: 20,
    completedDeliveries: 19,
    onTimeDeliveries: 16,
    onTimeInFullRatePct: 84.2,
    averageLeadTimeDays: 11.5,
    leadTimeVarianceDays: 1.5,
    leadTimeStdDevDays: 2.0,
    deliveryReliabilityPct: 86.8,
    isSingleSource: false,
    marketShareCategoryPct: 24.0,
    riskTier: 'MEDIUM',
    dataQualityCaveats: ['Lead-time variance observed during seasonal monsoon transport disruptions.'],
    lastDeliveryDateUtc: '2026-11-01T16:00:00Z',
  },
  {
    supplierId: 'sup-novice-imports',
    supplierName: 'Novice Medline Global Traders',
    category: 'Specialty Orphan Drugs',
    statedLeadTimeDays: 30,
    totalOrders: 2, // Sample size < 3!
    completedDeliveries: 2,
    onTimeDeliveries: 2,
    onTimeInFullRatePct: 100.0,
    averageLeadTimeDays: 28.0,
    leadTimeVarianceDays: -2.0,
    leadTimeStdDevDays: 1.4,
    deliveryReliabilityPct: 100.0,
    isSingleSource: false,
    marketShareCategoryPct: 2.5,
    riskTier: 'INSUFFICIENT_DATA',
    dataQualityCaveats: ['INSUFFICIENT_DATA (n < 3): Sample size insufficient for actuarial risk tiering.'],
    lastDeliveryDateUtc: '2026-10-15T11:00:00Z',
  },
];

// ==========================================
// 4. Integration Health Types & Data
// ==========================================

export interface ServiceEndpointStatus {
  id: string;
  name: string;
  serviceType: 'BACKEND_CORE' | 'AGENT_ORCHESTRATION' | 'MOBILE_EDGE' | 'INTEROP_GATEWAY' | 'REALTIME_STREAM';
  endpoint: string;
  protocol: string;
  port?: number;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'MAINTENANCE';
  latencyMs: number;
  uptimePct: number;
  eventsProcessed24h: number;
  errorCount24h: number;
  lastHeartbeatUtc: string;
  version?: string;
}

export const MOCK_SERVICE_ENDPOINTS: ServiceEndpointStatus[] = [
  {
    id: 'ep-aspnet-core',
    name: 'ASP.NET Core Operational API',
    serviceType: 'BACKEND_CORE',
    endpoint: 'http://localhost:5050/api/health',
    protocol: 'REST / HTTPS',
    port: 5050,
    status: 'ONLINE',
    latencyMs: 14,
    uptimePct: 99.98,
    eventsProcessed24h: 184500,
    errorCount24h: 4,
    lastHeartbeatUtc: '2026-11-04T01:29:50Z',
    version: 'Aserona.Api v9.0.2',
  },
  {
    id: 'ep-agent-service',
    name: 'FastAPI / LangGraph Multi-Agent Service',
    serviceType: 'AGENT_ORCHESTRATION',
    endpoint: 'http://localhost:8000/health/ready',
    protocol: 'REST / SSE',
    port: 8000,
    status: 'ONLINE',
    latencyMs: 38,
    uptimePct: 99.92,
    eventsProcessed24h: 42100,
    errorCount24h: 1,
    lastHeartbeatUtc: '2026-11-04T01:29:48Z',
    version: 'aserona-agents v0.4.1 (LangGraph)',
  },
  {
    id: 'ep-mobile-edge',
    name: 'Mobile Edge Store (Lamport Logical Clock)',
    serviceType: 'MOBILE_EDGE',
    endpoint: 'indexeddb://aserona_mobile_offline_store',
    protocol: 'Local IndexedDB + Sync',
    status: 'ONLINE',
    latencyMs: 3,
    uptimePct: 100.0,
    eventsProcessed24h: 890,
    errorCount24h: 0,
    lastHeartbeatUtc: '2026-11-04T01:29:55Z',
    version: 'OfflineSyncEngine v2.0',
  },
  {
    id: 'ep-epcis-gateway',
    name: 'GS1 EPCIS 2.0 Traceability Bridge',
    serviceType: 'INTEROP_GATEWAY',
    endpoint: 'https://epcis.healthnet.gov.lk/api/v2/events',
    protocol: 'JSON-LD / REST',
    port: 443,
    status: 'ONLINE',
    latencyMs: 112,
    uptimePct: 99.85,
    eventsProcessed24h: 94200,
    errorCount24h: 12,
    lastHeartbeatUtc: '2026-11-04T01:29:15Z',
    version: 'EPCIS-Bridge v2.0.1',
  },
  {
    id: 'ep-edi-broker',
    name: 'ANSI X12 EDI Broker (EDI 850 / 856 / 810)',
    serviceType: 'INTEROP_GATEWAY',
    endpoint: 'sftp://edi.healthnet.gov.lk:22/inbound',
    protocol: 'SFTP / AS2',
    port: 22,
    status: 'ONLINE',
    latencyMs: 240,
    uptimePct: 99.7,
    eventsProcessed24h: 3100,
    errorCount24h: 2,
    lastHeartbeatUtc: '2026-11-04T01:28:40Z',
    version: 'EdiX12Gateway v3.4',
  },
  {
    id: 'ep-fhir-r4',
    name: 'HL7 FHIR R4 Clinical Repository',
    serviceType: 'INTEROP_GATEWAY',
    endpoint: 'https://fhir.healthnet.gov.lk/r4/MedicationRequest',
    protocol: 'FHIR JSON / REST',
    port: 443,
    status: 'ONLINE',
    latencyMs: 86,
    uptimePct: 99.95,
    eventsProcessed24h: 128000,
    errorCount24h: 3,
    lastHeartbeatUtc: '2026-11-04T01:29:30Z',
    version: 'HAPI FHIR v6.8.0',
  },
  {
    id: 'ep-signalr-stream',
    name: 'SignalR Realtime Operations WebSocket Hub',
    serviceType: 'REALTIME_STREAM',
    endpoint: 'wss://localhost:5050/hubs/telemetry',
    protocol: 'WebSocket / WSS',
    port: 5050,
    status: 'ONLINE',
    latencyMs: 8,
    uptimePct: 99.99,
    eventsProcessed24h: 512000,
    errorCount24h: 0,
    lastHeartbeatUtc: '2026-11-04T01:29:58Z',
    version: 'ASP.NET Core SignalR 9.0',
  },
];

export const MOCK_RUNTIME_STATS = {
  uptimeSeconds: 1209600, // 14 days
  uptimeFormatted: '14d 00h 00m',
  memoryWorkingSetMb: 412.5,
  databaseConnected: true,
  databaseProvider: 'PostgreSQL 16.2 / Npgsql 8.0 (PGVector Enabled)',
  latencyP50Ms: 18.2,
  latencyP95Ms: 44.8,
  latencyP99Ms: 112.5,
  httpStatusDistribution: {
    status2xxPct: 99.82,
    status4xxPct: 0.16,
    status5xxPct: 0.02,
  },
  activeWorkflows: 8,
  quarantinedBatches: 3,
};

export const MOCK_MOBILE_SYNC_STATS = {
  lamportClock: 14208,
  pendingTransactionsCount: 2,
  isEdgeOnline: true,
  lastSyncUtc: '2026-11-04T01:28:12Z',
  failedRetriesCount: 0,
};

// ==========================================
// 5. Scenario Comparison Types & Data
// ==========================================

export type ScenarioDomainType = 'EPIDEMIC_SURGE' | 'SUPPLIER_DISRUPTION' | 'ROUTE_CONSOLIDATION';

export interface ScenarioTimeSeriesPoint {
  date: string;
  value: number;
  isObserved: boolean;
  confidenceMin?: number;
  confidenceMax?: number;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  domain: ScenarioDomainType;
  isBaseline: boolean;
  parameters: Record<string, string | number>;
  assumptions: string[];
  confidenceIntervalPct: number;
  metrics: {
    stockCoverDays?: number;
    bufferBreachDate?: string;
    peakDailyDemand?: number;
    totalCostUsd?: number;
    co2eKg?: number;
    otifRatePct?: number;
    riskScore?: number;
  };
  timeSeries: ScenarioTimeSeriesPoint[];
}

export const MOCK_EPIDEMIC_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'scen-epi-baseline',
    name: 'Historical Baseline (Routine Seasonal Demand)',
    domain: 'EPIDEMIC_SURGE',
    isBaseline: true,
    parameters: {
      'Reproductive Number R0': 1.05,
      'Inpatient Hospitalization Rate': '2.5%',
      'Daily Infusion Demand': '420 units/day',
    },
    assumptions: ['Static population transmission rate', 'Zero vector super-spreader events'],
    confidenceIntervalPct: 95,
    metrics: {
      stockCoverDays: 38,
      bufferBreachDate: 'None (Safe horizon > 30d)',
      peakDailyDemand: 450,
      totalCostUsd: 12400,
      riskScore: 18,
    },
    timeSeries: [
      { date: 'Day -6', value: 410, isObserved: true },
      { date: 'Day -4', value: 425, isObserved: true },
      { date: 'Day -2', value: 430, isObserved: true },
      { date: 'Day 0', value: 420, isObserved: true },
      { date: 'Day +2', value: 430, isObserved: false, confidenceMin: 410, confidenceMax: 450 },
      { date: 'Day +4', value: 440, isObserved: false, confidenceMin: 415, confidenceMax: 465 },
      { date: 'Day +6', value: 435, isObserved: false, confidenceMin: 410, confidenceMax: 460 },
      { date: 'Day +8', value: 445, isObserved: false, confidenceMin: 420, confidenceMax: 470 },
    ],
  },
  {
    id: 'scen-epi-surge',
    name: 'SEIR Epidemic Surge Model (R0 = 2.40)',
    domain: 'EPIDEMIC_SURGE',
    isBaseline: false,
    parameters: {
      'Reproductive Number R0': 2.4,
      'Inpatient Hospitalization Rate': '7.8%',
      'Daily Infusion Demand': '1,180 units/day',
    },
    assumptions: [
      'Post-monsoon vector breeding peak',
      'Inpatient admission multiplier 2.8x from day 4',
      'Pre-positioning buffer recommended by day 6',
    ],
    confidenceIntervalPct: 90,
    metrics: {
      stockCoverDays: 6,
      bufferBreachDate: '2026-11-10 (Day +6 Breach)',
      peakDailyDemand: 1280,
      totalCostUsd: 38900,
      riskScore: 84,
    },
    timeSeries: [
      { date: 'Day -6', value: 410, isObserved: true },
      { date: 'Day -4', value: 425, isObserved: true },
      { date: 'Day -2', value: 430, isObserved: true },
      { date: 'Day 0', value: 420, isObserved: true },
      { date: 'Day +2', value: 680, isObserved: false, confidenceMin: 620, confidenceMax: 740 },
      { date: 'Day +4', value: 940, isObserved: false, confidenceMin: 850, confidenceMax: 1040 },
      { date: 'Day +6', value: 1210, isObserved: false, confidenceMin: 1090, confidenceMax: 1350 },
      { date: 'Day +8', value: 1280, isObserved: false, confidenceMin: 1140, confidenceMax: 1420 },
    ],
  },
];

export const MOCK_SUPPLIER_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'scen-sup-single',
    name: 'Single-Source Procurement (100% SPMC)',
    domain: 'SUPPLIER_DISRUPTION',
    isBaseline: true,
    parameters: {
      'Allocation Split': '100% Primary Vendor',
      'Factory Lead Time': '18 days',
      'Disruption Impact': 'Complete stockout if plant halts',
    },
    assumptions: ['Manufacturer operates continuously at nominal capacity'],
    confidenceIntervalPct: 95,
    metrics: {
      stockCoverDays: 14,
      totalCostUsd: 45000,
      otifRatePct: 91.3,
      riskScore: 72,
    },
    timeSeries: [
      { date: 'Wk -4', value: 100, isObserved: true },
      { date: 'Wk -2', value: 100, isObserved: true },
      { date: 'Wk 0', value: 100, isObserved: true },
      { date: 'Wk +2', value: 92, isObserved: false, confidenceMin: 85, confidenceMax: 98 },
      { date: 'Wk +4', value: 84, isObserved: false, confidenceMin: 70, confidenceMax: 95 },
    ],
  },
  {
    id: 'scen-sup-dual',
    name: 'Resilient Dual-Sourcing (70/30 Split Policy)',
    domain: 'SUPPLIER_DISRUPTION',
    isBaseline: false,
    parameters: {
      'Allocation Split': '70% Primary / 30% Secondary',
      'Factory Lead Time': '12 days effective',
      'Disruption Buffer': 'Secondary vendor guarantees 30% baseline flow',
    },
    assumptions: ['NMRA GL-042 compliant qualification for secondary domestic manufacturer'],
    confidenceIntervalPct: 90,
    metrics: {
      stockCoverDays: 28,
      totalCostUsd: 48200,
      otifRatePct: 96.4,
      riskScore: 24,
    },
    timeSeries: [
      { date: 'Wk -4', value: 100, isObserved: true },
      { date: 'Wk -2', value: 100, isObserved: true },
      { date: 'Wk 0', value: 100, isObserved: true },
      { date: 'Wk +2', value: 97, isObserved: false, confidenceMin: 94, confidenceMax: 100 },
      { date: 'Wk +4', value: 96, isObserved: false, confidenceMin: 92, confidenceMax: 100 },
    ],
  },
];

export const MOCK_ROUTE_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'scen-route-direct',
    name: 'Point-to-Point Direct Dispatches',
    domain: 'ROUTE_CONSOLIDATION',
    isBaseline: true,
    parameters: {
      'Dispatched Trips': '3 independent couriers',
      'Total Distance': '342 km',
      'Vehicle Load Factor': '32% (Empty backhauls)',
    },
    assumptions: ['Dedicated refrigerated vans per hospital'],
    confidenceIntervalPct: 95,
    metrics: {
      totalCostUsd: 1420,
      co2eKg: 84.6,
      stockCoverDays: 30,
      riskScore: 40,
    },
    timeSeries: [
      { date: 'Leg 1', value: 28.2, isObserved: true },
      { date: 'Leg 2', value: 28.2, isObserved: true },
      { date: 'Leg 3', value: 28.2, isObserved: true },
    ],
  },
  {
    id: 'scen-route-milkrun',
    name: 'Consolidated Milk-Run Multi-Drop Corridor',
    domain: 'ROUTE_CONSOLIDATION',
    isBaseline: false,
    parameters: {
      'Dispatched Trips': '1 consolidated multi-stop route',
      'Total Distance': '186 km',
      'Vehicle Load Factor': '84% (High volumetric utilization)',
    },
    assumptions: ['ISO 14083 / GLEC v3.0 cold chain fuel consumption factor'],
    confidenceIntervalPct: 95,
    metrics: {
      totalCostUsd: 780,
      co2eKg: 42.1,
      stockCoverDays: 30,
      riskScore: 16,
    },
    timeSeries: [
      { date: 'Stop 1', value: 14.1, isObserved: false, confidenceMin: 13.0, confidenceMax: 15.2 },
      { date: 'Stop 2', value: 14.0, isObserved: false, confidenceMin: 12.8, confidenceMax: 15.1 },
      { date: 'Stop 3', value: 14.0, isObserved: false, confidenceMin: 12.9, confidenceMax: 15.0 },
    ],
  },
];
