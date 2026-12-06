/**
 * Centralized Mock Fixtures for Approval Workspace & Document Governance
 * Matches backend DualApprovalService, MfaController, and GovernedRAGEngine contracts.
 */

export type ApprovalStatus =
  | 'PENDING_FIRST'
  | 'PENDING_SECOND'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTING'
  | 'EXECUTED'
  | 'REVERSED';

export type RiskTier = 'TIER_1_STANDARD' | 'TIER_2_ELEVATED' | 'TIER_3_CRITICAL';

export type OperationCategory =
  | 'EMERGENCY_TRANSFER'
  | 'QUARANTINE_RELEASE'
  | 'RECALL_DISPATCH'
  | 'HIGH_VALUE_PROCUREMENT'
  | 'FORMULARY_OVERRIDE'
  | 'ROUTING_SCHEDULE';

export interface ImpactAssessment {
  financialUsd: number;
  budgetImpactPct?: number;
  unitsAffected: number;
  sourceFacilityName: string;
  sourcePreDaysCover: number;
  sourcePostDaysCover: number;
  donorRetentionSafe: boolean; // Must be >= 30 days
  destinationFacilityName?: string;
  destinationPreDaysCover?: number;
  destinationPostDaysCover?: number;
  clinicalRiskSummary: string;
}

export interface SignatoryAttestation {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  signedAtUtc: string;
  attestationText: string;
  hmacSignatureSha256: string;
}

export interface StepUpVerification {
  stepUpToken: string;
  expiresAtUtc: string;
  operationContext: string;
  verifiedAtUtc: string;
  factorUsed: 'TOTP_AUTHENTICATOR' | 'FIDO2_WEBAUTHN' | 'STEP_UP_HMAC';
}

export interface ApprovalRequestItem {
  id: string;
  operationType: OperationCategory;
  title: string;
  description: string;
  riskTier: RiskTier;
  status: ApprovalStatus;
  isReversible: boolean;
  reversibleGracePeriodSeconds?: number;
  requiresStepUpAuth: boolean;

  initiator: {
    userId: string;
    userName: string;
    userEmail: string;
    userRole: string;
    requestedAtUtc: string;
  };

  firstSignatory?: SignatoryAttestation;
  secondSignatory?: SignatoryAttestation;
  stepUpVerification?: StepUpVerification;

  impact: ImpactAssessment;
  protocolReference: string; // e.g. "SOP-HP-904-EMERGENCY-TRANSFER"
  auditTrail: Array<{
    timestampUtc: string;
    action: string;
    actorEmail: string;
    details: string;
  }>;
}

export type DocumentApprovalStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'REVOKED';

export type RegulatoryJurisdiction = 'GLOBAL' | 'US_FDA' | 'LK_NMRA' | 'EU_EMA';

export interface DocumentMetadataRecord {
  documentId: string;
  tenantId: string;
  organizationId: string;
  source: string;
  owner: string;
  version: string;
  effectiveDate: string;
  expiryDate?: string | null;
  reviewDate?: string | null;
  approvalStatus: DocumentApprovalStatus;
  jurisdiction: RegulatoryJurisdiction;
  productScope: string[];
  accessClassification: 'PUBLIC' | 'INTERNAL_CLINICAL' | 'CONFIDENTIAL_COMMERCIAL' | 'RESTRICTED';
  allowedCapabilities: string[];
  revocationStatus: boolean;
  revocationReason?: string | null;
  supersededById?: string | null;
}

export interface GovernedDocumentItem {
  metadata: DocumentMetadataRecord;
  title: string;
  content: string;
  citation: string;
  tags: string[];
  rawHashSha256: string;
  chunksCreated: number;
  indexedAtUtc: string;
  complianceStamp: {
    authority: string;
    standard: string;
    accreditationCode: string;
  };
}

export interface AgentCitationAuditItem {
  id: string;
  timestampUtc: string;
  agentName: string;
  workflowId: string;
  documentId: string;
  chunkId: string;
  documentTitle: string;
  relevanceScore: number;
  bm25Score: number;
  vectorScore: number;
  matchedTerms: string[];
  recommendationSnippet: string;
  verifiedLegitimate: boolean;
}

export interface RAGDiagnosticQueryResult {
  query: string;
  totalChunksExamined: number;
  filteredOutByTenant: number;
  filteredOutByRevocation: number;
  filteredOutByExpiry: number;
  filteredOutByApproval: number;
  filteredOutByCapability: number;
  filteredOutByJurisdiction: number;
  candidatesScored: number;
  finalReturnedCount: number;
  latencyMs: number;
  topChunks: Array<{
    chunkId: string;
    documentId: string;
    title: string;
    relevanceScore: number;
    sanitizedContent: string;
    citationTag: string;
  }>;
}

export const MOCK_APPROVAL_REQUESTS: ApprovalRequestItem[] = [
  {
    id: 'REQ-2026-001',
    operationType: 'EMERGENCY_TRANSFER',
    title: 'Emergency Redistribution of 12,500 Units Oxytocin & Insulin',
    description: 'High-volume inter-depot reallocation from Kandy General Depot to Colombo Central Hospital.',
    riskTier: 'TIER_3_CRITICAL',
    status: 'PENDING_SECOND',
    isReversible: false,
    requiresStepUpAuth: true,
    initiator: {
      userId: 'usr-k-perera',
      userName: 'Dr. K. Perera',
      userEmail: 'k.perera@healthnet.gov.lk',
      userRole: 'Pharmacist',
      requestedAtUtc: '2026-11-04T00:30:00Z',
    },
    firstSignatory: {
      userId: 'usr-d-silva',
      userName: 'Dilshan Silva',
      userEmail: 'd.silva@healthnet.gov.lk',
      userRole: 'Store Officer',
      signedAtUtc: '2026-11-04T01:00:00Z',
      attestationText: 'Physical lot count and cold-chain compliance verified under SOP-HP-904.',
      hmacSignatureSha256: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
    },
    impact: {
      financialUsd: 34500,
      budgetImpactPct: 4.2,
      unitsAffected: 12500,
      sourceFacilityName: 'Kandy General Depot',
      sourcePreDaysCover: 52,
      sourcePostDaysCover: 34,
      donorRetentionSafe: true, // 34 >= 30
      destinationFacilityName: 'Colombo Central Hospital',
      destinationPreDaysCover: 3,
      destinationPostDaysCover: 21,
      clinicalRiskSummary: 'Maternal hemorrhage & diabetic emergency risk averted; donor maintains safe 34-day stock reserve.',
    },
    protocolReference: 'SOP-HP-904-EMERGENCY-TRANSFER',
    auditTrail: [
      {
        timestampUtc: '2026-11-04T00:30:00Z',
        action: 'REQUEST_INITIATED',
        actorEmail: 'k.perera@healthnet.gov.lk',
        details: 'System-generated transfer requisition based on LangGraph shortage workflow.',
      },
      {
        timestampUtc: '2026-11-04T01:00:00Z',
        action: 'PRIMARY_APPROVAL_GRANTED',
        actorEmail: 'd.silva@healthnet.gov.lk',
        details: 'Store officer verified physical stock reserves and cold-room temperature loggers.',
      },
    ],
  },
  {
    id: 'REQ-2026-002',
    operationType: 'QUARANTINE_RELEASE',
    title: 'Post-MKT Quarantine Release for Ceftriaxone Batch B-881',
    description: 'Release 600 vials from cold store quarantine following USP <1150> Arrhenius thermal evaluation.',
    riskTier: 'TIER_2_ELEVATED',
    status: 'PENDING_FIRST',
    isReversible: false,
    requiresStepUpAuth: false,
    initiator: {
      userId: 'usr-m-fernando',
      userName: 'M. Fernando',
      userEmail: 'm.fernando@healthnet.gov.lk',
      userRole: 'FacilityManager',
      requestedAtUtc: '2026-11-04T01:15:00Z',
    },
    impact: {
      financialUsd: 14200,
      unitsAffected: 600,
      sourceFacilityName: 'Galle Karapitiya Hospital Cold Store',
      sourcePreDaysCover: 35,
      sourcePostDaysCover: 35,
      donorRetentionSafe: true,
      clinicalRiskSummary: 'Batch cleared following validated stability curve analysis; sub-zero freeze test passed.',
    },
    protocolReference: 'SOP-GXP-702-MKT-RELEASE',
    auditTrail: [
      {
        timestampUtc: '2026-11-04T01:15:00Z',
        action: 'REQUEST_INITIATED',
        actorEmail: 'm.fernando@healthnet.gov.lk',
        details: 'Quarantine release request logged following sensor recalibration and MKT = 8.1°C.',
      },
    ],
  },
  {
    id: 'REQ-2026-003',
    operationType: 'RECALL_DISPATCH',
    title: 'Mandatory Class I Reverse-Logistics Recall Dispatch for Heparin Lot LOT-HEP-2026-X',
    description: 'Immediate recall dispatch of 1,800 vials exhibiting particulate contamination to central disposal facility.',
    riskTier: 'TIER_3_CRITICAL',
    status: 'APPROVED',
    isReversible: false,
    requiresStepUpAuth: true,
    initiator: {
      userId: 'usr-c-rajapaksa',
      userName: 'Dr. C. Rajapaksa',
      userEmail: 'c.rajapaksa@healthnet.gov.lk',
      userRole: 'Pharmacist',
      requestedAtUtc: '2026-11-03T22:00:00Z',
    },
    firstSignatory: {
      userId: 'usr-c-rajapaksa',
      userName: 'Dr. C. Rajapaksa',
      userEmail: 'c.rajapaksa@healthnet.gov.lk',
      userRole: 'Pharmacist',
      signedAtUtc: '2026-11-03T22:30:00Z',
      attestationText: 'Confirmed Class I recall notice issued by National Medicines Regulatory Authority (NMRA).',
      hmacSignatureSha256: 'b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef01',
    },
    secondSignatory: {
      userId: 'usr-admin-sec',
      userName: 'Ministry Procurement Executive',
      userEmail: 'executive@healthnet.gov.lk',
      userRole: 'Administrator',
      signedAtUtc: '2026-11-03T23:15:00Z',
      attestationText: 'Step-up MFA token verified; emergency reverse logistics custody manifest authorized.',
      hmacSignatureSha256: 'c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef012',
    },
    stepUpVerification: {
      stepUpToken: 'st-sec-9812-token-hmac',
      expiresAtUtc: '2026-11-04T00:15:00Z',
      operationContext: 'RECALL_DISPATCH_LOT_HEP_2026_X',
      verifiedAtUtc: '2026-11-03T23:14:50Z',
      factorUsed: 'TOTP_AUTHENTICATOR',
    },
    impact: {
      financialUsd: 58000,
      unitsAffected: 1800,
      sourceFacilityName: 'Network-wide quarantine bays',
      sourcePreDaysCover: 0,
      sourcePostDaysCover: 0,
      donorRetentionSafe: false,
      clinicalRiskSummary: 'Critical patient safety intervention: Prevents particulate emboli in hemodialysis units.',
    },
    protocolReference: 'SOP-REC-21CFR-V2',
    auditTrail: [
      {
        timestampUtc: '2026-11-03T22:00:00Z',
        action: 'REQUEST_INITIATED',
        actorEmail: 'c.rajapaksa@healthnet.gov.lk',
        details: 'Class I recall order entered.',
      },
      {
        timestampUtc: '2026-11-03T22:30:00Z',
        action: 'PRIMARY_APPROVAL_GRANTED',
        actorEmail: 'c.rajapaksa@healthnet.gov.lk',
        details: 'Pharmacist verification completed.',
      },
      {
        timestampUtc: '2026-11-03T23:15:00Z',
        action: 'SECONDARY_APPROVAL_GRANTED',
        actorEmail: 'executive@healthnet.gov.lk',
        details: 'Dual signature finalized with cryptographic step-up verification.',
      },
    ],
  },
  {
    id: 'REQ-2026-004',
    operationType: 'HIGH_VALUE_PROCUREMENT',
    title: 'Unapproved Single-Source PO for Non-Accredited Vendor',
    description: 'Purchase order requisition for $82,000 without mandatory competitive bidding waivers.',
    riskTier: 'TIER_3_CRITICAL',
    status: 'REJECTED',
    isReversible: false,
    requiresStepUpAuth: true,
    initiator: {
      userId: 'usr-j-doe',
      userName: 'J. Doe',
      userEmail: 'j.doe@healthnet.gov.lk',
      userRole: 'LogisticsCoordinator',
      requestedAtUtc: '2026-11-02T10:00:00Z',
    },
    impact: {
      financialUsd: 82000,
      unitsAffected: 50000,
      sourceFacilityName: 'External Supplier Depot',
      sourcePreDaysCover: 10,
      sourcePostDaysCover: 60,
      donorRetentionSafe: true,
      clinicalRiskSummary: 'Rejected: Non-compliance with WHO GDP and NMRA supplier qualification guidelines.',
    },
    protocolReference: 'SOP-PROC-WHO-SINGLE-SOURCE',
    auditTrail: [
      {
        timestampUtc: '2026-11-02T10:00:00Z',
        action: 'REQUEST_INITIATED',
        actorEmail: 'j.doe@healthnet.gov.lk',
        details: 'PO requisition drafted.',
      },
      {
        timestampUtc: '2026-11-02T11:45:00Z',
        action: 'REQUEST_REJECTED',
        actorEmail: 'procurement.director@healthnet.gov.lk',
        details: 'Rejected due to absence of verified ISO 9001 / WHO GMP certification.',
      },
    ],
  },
  {
    id: 'REQ-2026-005',
    operationType: 'ROUTING_SCHEDULE',
    title: 'Milk-Run Cold Chain Route Consolidation Schedule',
    description: 'Consolidated milk-run delivery dispatch covering 3 district hospitals in Sabaragamuwa province.',
    riskTier: 'TIER_1_STANDARD',
    status: 'EXECUTING',
    isReversible: true,
    reversibleGracePeriodSeconds: 10,
    requiresStepUpAuth: false,
    initiator: {
      userId: 'usr-eco-planner',
      userName: 'A. Senanayake',
      userEmail: 'a.senanayake@healthnet.gov.lk',
      userRole: 'LogisticsCoordinator',
      requestedAtUtc: '2026-11-04T01:25:00Z',
    },
    impact: {
      financialUsd: 1850,
      unitsAffected: 3200,
      sourceFacilityName: 'Ratnapura Central Depot',
      sourcePreDaysCover: 40,
      sourcePostDaysCover: 32,
      donorRetentionSafe: true,
      clinicalRiskSummary: 'Multi-stop delivery reduces fleet emissions by 34% (ISO 14083 / GLEC v3.0 standard).',
    },
    protocolReference: 'SOP-LOG-ECO-MILKRUN-01',
    auditTrail: [
      {
        timestampUtc: '2026-11-04T01:25:00Z',
        action: 'DISPATCH_QUEUED',
        actorEmail: 'a.senanayake@healthnet.gov.lk',
        details: 'Route optimization algorithm scheduled delivery vehicle; 10-second undo window active.',
      },
    ],
  },
];

export const MOCK_GOVERNED_DOCUMENTS: GovernedDocumentItem[] = [
  {
    metadata: {
      documentId: 'GDP-WHO-961-V1',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'WHO',
      source: 'WHO Technical Report Series, No. 961, Annex 9',
      owner: 'WHO Department of Essential Medicines',
      version: '1.0.0',
      effectiveDate: '2023-01-01',
      expiryDate: '2028-12-31',
      approvalStatus: 'APPROVED',
      jurisdiction: 'GLOBAL',
      productScope: ['THERMOLABILE_BIOLOGICS', 'VACCINES', 'INSULIN', 'OXYTOCIN'],
      accessClassification: 'PUBLIC',
      allowedCapabilities: ['cold_chain_compliance', 'redistribution_routing', 'temperature_monitoring'],
      revocationStatus: false,
    },
    title: 'WHO Good Distribution Practices for Pharmaceutical Products (Annex 9)',
    content:
      'Good distribution practices (GDP) require that all medicine handling maintains designated temperature bands. When deviations occur, Mean Kinetic Temperature calculation must account for single-temperature degradation equivalents using the Arrhenius relationship.',
    citation: 'WHO Technical Report Series, No. 961, 2011, Annex 9',
    tags: ['WHO', 'GDP', 'ColdChain', 'MKT', 'Logistics'],
    rawHashSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    chunksCreated: 14,
    indexedAtUtc: '2026-01-10T08:00:00Z',
    complianceStamp: {
      authority: 'World Health Organization',
      standard: 'WHO TRS 961 Annex 9',
      accreditationCode: 'WHO-GDP-961-AUTH',
    },
  },
  {
    metadata: {
      documentId: 'REC-FDA-21CFR-V2',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'US_FDA',
      source: 'Code of Federal Regulations Title 21 Part 11 & Part 7',
      owner: 'Office of Regulatory Affairs',
      version: '2.1.0',
      effectiveDate: '2023-04-15',
      expiryDate: '2027-12-31',
      approvalStatus: 'APPROVED',
      jurisdiction: 'US_FDA',
      productScope: ['RECALL_MANAGEMENT', 'ELECTRONIC_RECORDS', 'DUAL_SIGNATURE'],
      accessClassification: 'PUBLIC',
      allowedCapabilities: ['recall_containment', 'audit_integrity', 'governance_gateway'],
      revocationStatus: false,
    },
    title: 'FDA 21 CFR Part 11 & Part 7 Regulatory Recall and Electronic Signature Standard',
    content:
      'Electronic records and signatures must be tamper-evident. High-consequence recall actions and quarantine releases require two distinct signatures by authorized personnel, with immutable audit logging and SHA-256 cryptographic attestation.',
    citation: '21 CFR Part 11 (Electronic Records; Electronic Signatures) & Part 7 (Enforcement Policy)',
    tags: ['FDA', 'Part11', 'Recall', 'DualSignature', 'AuditIntegrity'],
    rawHashSha256: '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918',
    chunksCreated: 22,
    indexedAtUtc: '2026-01-12T09:30:00Z',
    complianceStamp: {
      authority: 'United States FDA',
      standard: '21 CFR Part 11 / Part 7',
      accreditationCode: 'FDA-CFR21-P11-VERIFIED',
    },
  },
  {
    metadata: {
      documentId: 'FORM-WHO-NEML-23',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'WHO',
      source: 'WHO Model List of Essential Medicines 23rd List',
      owner: 'WHO Expert Committee on Selection of Essential Medicines',
      version: '23.0.0',
      effectiveDate: '2023-09-01',
      expiryDate: '2025-08-31',
      approvalStatus: 'APPROVED',
      jurisdiction: 'GLOBAL',
      productScope: ['ESSENTIAL_MEDICINES', 'ATC_SUBSTITUTION', 'BIOEQUIVALENCE'],
      accessClassification: 'PUBLIC',
      allowedCapabilities: ['formulary_substitution', 'clinical_oversight'],
      revocationStatus: false,
    },
    title: 'WHO Model List of Essential Medicines & Therapeutic Equivalence Protocols',
    content:
      'Therapeutic substitution protocols must adhere to ATC chemical subgroup level 4 equivalence with identical indications, dosing profiles, and verified clinical bioequivalence before automated dispensing or supply substitution is sanctioned.',
    citation: 'WHO Technical Report Series, No. 1045, 2023',
    tags: ['WHO', 'NEML', 'ATC', 'Bioequivalence', 'Formulary'],
    rawHashSha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
    chunksCreated: 18,
    indexedAtUtc: '2026-01-15T10:15:00Z',
    complianceStamp: {
      authority: 'World Health Organization',
      standard: 'WHO NEML 23rd List',
      accreditationCode: 'WHO-NEML-2023-STAMP',
    },
  },
  {
    metadata: {
      documentId: 'EPI-WHO-SURGE-V1',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'WHO',
      source: 'WHO Outbreak Response Guidelines Annex 4',
      owner: 'WHO Health Emergencies Programme',
      version: '1.2.0',
      effectiveDate: '2023-06-01',
      approvalStatus: 'APPROVED',
      jurisdiction: 'GLOBAL',
      productScope: ['EPIDEMIC_SURGE', 'SEIR_MODELLING', 'VACCINES', 'IV_FLUIDS'],
      accessClassification: 'PUBLIC',
      allowedCapabilities: ['epidemic_surge_forecasting'],
      revocationStatus: false,
    },
    title: 'WHO Epidemic Surveillance & 14-Day Surge Pre-Positioning Standard',
    content:
      'When epidemiological surveillance registers effective reproductive number R0 exceeding 1.20 across contiguous health districts, proactive prepositioning of core rehydration solutions and antimicrobials must be triggered before local stockout horizons drop below 7 days.',
    citation: 'WHO Health Emergencies Outbreak Manual 2023',
    tags: ['WHO', 'Epidemic', 'SEIR', 'Surge', 'Prepositioning'],
    rawHashSha256: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b',
    chunksCreated: 12,
    indexedAtUtc: '2026-01-20T11:00:00Z',
    complianceStamp: {
      authority: 'World Health Organization',
      standard: 'WHO WHE Outbreak Protocol',
      accreditationCode: 'WHO-WHE-SURGE-AUTH',
    },
  },
  {
    metadata: {
      documentId: 'SUP-NMRA-RESILIENCE-V1',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'LK_NMRA',
      source: 'National Medicines Regulatory Authority Sri Lanka Guideline GL-042',
      owner: 'NMRA Procurement & Quality Assurance Division',
      version: '1.0.0',
      effectiveDate: '2024-01-01',
      approvalStatus: 'APPROVED',
      jurisdiction: 'LK_NMRA',
      productScope: ['SUPPLIER_RISK', 'DUAL_SOURCING', 'OTIF_ASSESSMENT'],
      accessClassification: 'INTERNAL_CLINICAL',
      allowedCapabilities: ['supplier_risk_intelligence', 'procurement_oversight'],
      revocationStatus: false,
    },
    title: 'NMRA Dual-Sourcing & On-Time In-Full Solvency Assurance Standards',
    content:
      'Public health procurement must enforce 70/30 or 60/40 volume allocation splits across verified domestic and regional manufacturers for high-criticality medications to mitigate single-source factory shutdown vulnerability.',
    citation: 'NMRA Sri Lanka Gazette Extraordinary No. 2341/14',
    tags: ['NMRA', 'SupplierRisk', 'DualSourcing', 'OTIF'],
    rawHashSha256: '9876543210abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    chunksCreated: 15,
    indexedAtUtc: '2026-01-25T14:30:00Z',
    complianceStamp: {
      authority: 'NMRA Sri Lanka',
      standard: 'NMRA GL-042 Dual Sourcing',
      accreditationCode: 'NMRA-QA-RES-2024',
    },
  },
  {
    metadata: {
      documentId: 'ENV-ISO-14083-V1',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'ISO',
      source: 'ISO 14083:2023 Greenhouse gases in transport operations',
      owner: 'ISO Technical Committee TC 207',
      version: '1.0.0',
      effectiveDate: '2023-03-30',
      approvalStatus: 'APPROVED',
      jurisdiction: 'GLOBAL',
      productScope: ['ECO_LOGISTICS', 'CO2E_ACCOUNTING', 'GREEN_ROUTING'],
      accessClassification: 'PUBLIC',
      allowedCapabilities: ['eco_logistics_accounting'],
      revocationStatus: false,
    },
    title: 'ISO 14083 & GLEC v3.0 Freight Transport GHG Accounting Standard',
    content:
      'Well-to-Wheel (WTW) emissions accounting for pharmaceutical cold chains requires factoring both vehicle powertrain energy expenditure and active refrigeration cooling power load over the complete route corridor.',
    citation: 'ISO 14083:2023 (GLEC Framework Version 3.0 Alignment)',
    tags: ['ISO', 'ISO14083', 'GLEC', 'CarbonAccounting', 'EcoLogistics'],
    rawHashSha256: 'fedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321',
    chunksCreated: 16,
    indexedAtUtc: '2026-02-01T16:00:00Z',
    complianceStamp: {
      authority: 'International Organization for Standardization',
      standard: 'ISO 14083:2023 / GLEC v3.0',
      accreditationCode: 'ISO-14083-ENV-CERT',
    },
  },
  {
    metadata: {
      documentId: 'SOP-CLIN-2026-DRAFT',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'LK_MOH',
      source: 'Ministry of Health Clinical Governance Committee',
      owner: 'Clinical Standards Directorate',
      version: '0.9.0',
      effectiveDate: '2026-12-01',
      approvalStatus: 'DRAFT',
      jurisdiction: 'LK_NMRA',
      productScope: ['PEDIATRIC_DOSING', 'ANTIBIOTIC_STEWARDSHIP'],
      accessClassification: 'INTERNAL_CLINICAL',
      allowedCapabilities: ['clinical_oversight'],
      revocationStatus: false,
    },
    title: 'National Pediatric Weight-Band Dosing Protocol for Third-Generation Cephalosporins (Draft)',
    content:
      'Draft policy for standardized oral suspension volume dosing across district hospitals to prevent under-dosing in neonatal sepsis.',
    citation: 'MOH Sri Lanka Clinical Circular Draft D-2026-4',
    tags: ['Draft', 'Pediatrics', 'Antibiotics'],
    rawHashSha256: '11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff',
    chunksCreated: 6,
    indexedAtUtc: '2026-11-01T10:00:00Z',
    complianceStamp: {
      authority: 'Ministry of Health Sri Lanka',
      standard: 'Draft Clinical Protocol',
      accreditationCode: 'MOH-DRAFT-2026',
    },
  },
  {
    metadata: {
      documentId: 'SOP-OLD-COLD-2018',
      tenantId: 'tenant-lk-western-prov',
      organizationId: 'WHO',
      source: 'Legacy 2018 Cold Chain Manual',
      owner: 'WHO',
      version: '1.0.0',
      effectiveDate: '2018-01-01',
      expiryDate: '2022-12-31',
      approvalStatus: 'REVOKED',
      jurisdiction: 'GLOBAL',
      productScope: ['LEGACY_COLD_CHAIN'],
      accessClassification: 'INTERNAL_CLINICAL',
      allowedCapabilities: ['cold_chain_compliance'],
      revocationStatus: true,
      revocationReason: 'Superseded by GDP-WHO-961-V1 which incorporates Arrhenius Mean Kinetic Temperature equations.',
      supersededById: 'GDP-WHO-961-V1',
    },
    title: 'WHO Legacy Cold Chain Storage Manual (1998 Edition)',
    content:
      'Static refrigeration limits without kinetic MKT allowance. Deprecated due to excessive unnecessary discard of heat-tolerant pharmaceuticals.',
    citation: 'WHO TRS 892 (Obsolete)',
    tags: ['Revoked', 'Legacy', 'Deprecated'],
    rawHashSha256: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    chunksCreated: 8,
    indexedAtUtc: '2020-01-01T00:00:00Z',
    complianceStamp: {
      authority: 'WHO (Legacy)',
      standard: 'Obsolete Standard',
      accreditationCode: 'REVOKED-STANDARD',
    },
  },
];

export const MOCK_AGENT_CITATIONS: AgentCitationAuditItem[] = [
  {
    id: 'cit-001',
    timestampUtc: '2026-11-04T01:12:15Z',
    agentName: 'ColdChainComplianceAgent',
    workflowId: 'wf-coldchain-insulin-2026-042',
    documentId: 'GDP-WHO-961-V1',
    chunkId: 'chk_who_gdp_01',
    documentTitle: 'WHO Good Distribution Practices for Pharmaceutical Products (Annex 9)',
    relevanceScore: 0.94,
    bm25Score: 0.91,
    vectorScore: 0.97,
    matchedTerms: ['temperature excursion', 'mean kinetic temperature', 'quarantine'],
    recommendationSnippet:
      'Applied GDP-WHO-961-V1 §4.2: Excursion to 12.4°C over 140 minutes requires Arrhenius MKT evaluation prior to release.',
    verifiedLegitimate: true,
  },
  {
    id: 'cit-002',
    timestampUtc: '2026-11-04T00:45:10Z',
    agentName: 'RecallContainmentAgent',
    workflowId: 'wf-recall-heparin-2026-01',
    documentId: 'REC-FDA-21CFR-V2',
    chunkId: 'chk_fda_recall_04',
    documentTitle: 'FDA 21 CFR Part 11 & Part 7 Regulatory Recall and Electronic Signature Standard',
    relevanceScore: 0.96,
    bm25Score: 0.95,
    vectorScore: 0.97,
    matchedTerms: ['Class I recall', 'dual signature', 'tamper-evident'],
    recommendationSnippet:
      'Enforced CFR 21 Part 11: Initiated mandatory dual-signature lock for physical inventory custody dispatch.',
    verifiedLegitimate: true,
  },
  {
    id: 'cit-003',
    timestampUtc: '2026-11-03T18:20:00Z',
    agentName: 'FormularyAgent',
    workflowId: 'wf-amox-shortage-2026-001',
    documentId: 'FORM-WHO-NEML-23',
    chunkId: 'chk_who_neml_02',
    documentTitle: 'WHO Model List of Essential Medicines & Therapeutic Equivalence Protocols',
    relevanceScore: 0.89,
    bm25Score: 0.85,
    vectorScore: 0.93,
    matchedTerms: ['ATC level 4', 'generic substitution', 'bioequivalence'],
    recommendationSnippet:
      'Validated WHO NEML guidelines: Sanctioned Amoxicillin + Clavulanic Acid (J01CR02) as permissible therapeutic fallback.',
    verifiedLegitimate: true,
  },
  {
    id: 'cit-004',
    timestampUtc: '2026-11-03T14:10:00Z',
    agentName: 'SupplierRiskAgent',
    workflowId: 'wf-procure-po-2026-90',
    documentId: 'SUP-NMRA-RESILIENCE-V1',
    chunkId: 'chk_nmra_res_01',
    documentTitle: 'NMRA Dual-Sourcing & On-Time In-Full Solvency Assurance Standards',
    relevanceScore: 0.92,
    bm25Score: 0.88,
    vectorScore: 0.96,
    matchedTerms: ['dual sourcing', 'allocation split', '70/30'],
    recommendationSnippet:
      'Grounded in NMRA GL-042: Split purchase order allocation 70% to primary supplier and 30% to secondary verified domestic manufacturer.',
    verifiedLegitimate: true,
  },
  {
    id: 'cit-005',
    timestampUtc: '2026-11-02T09:05:00Z',
    agentName: 'EcoLogisticsAgent',
    workflowId: 'wf-route-consolidation-2026-12',
    documentId: 'ENV-ISO-14083-V1',
    chunkId: 'chk_iso_eco_03',
    documentTitle: 'ISO 14083 & GLEC v3.0 Freight Transport GHG Accounting Standard',
    relevanceScore: 0.95,
    bm25Score: 0.92,
    vectorScore: 0.98,
    matchedTerms: ['Well-to-Wheel', 'GLEC v3.0', 'refrigerated milk run'],
    recommendationSnippet:
      'Calculated 28.4% Well-to-Wheel CO2e reduction via consolidated refrigerated milk-run corridor according to ISO 14083.',
    verifiedLegitimate: true,
  },
];

export const MOCK_RAG_DIAGNOSTICS: RAGDiagnosticQueryResult = {
  query: 'temperature excursion 12C insulin cold chain MKT',
  totalChunksExamined: 104,
  filteredOutByTenant: 12,
  filteredOutByRevocation: 8,
  filteredOutByExpiry: 6,
  filteredOutByApproval: 4,
  filteredOutByCapability: 2,
  filteredOutByJurisdiction: 0,
  candidatesScored: 72,
  finalReturnedCount: 3,
  latencyMs: 44,
  topChunks: [
    {
      chunkId: 'chk_who_gdp_01',
      documentId: 'GDP-WHO-961-V1',
      title: 'WHO Good Distribution Practices for Pharmaceutical Products (Annex 9)',
      relevanceScore: 0.94,
      sanitizedContent:
        'When temperature deviations above +8°C occur, Mean Kinetic Temperature calculation must account for single-temperature degradation equivalents using Arrhenius kinetics.',
      citationTag: '[GDP-WHO-961-V1 §4.2]',
    },
    {
      chunkId: 'chk_usp_mkt_02',
      documentId: 'USP-1150-MKT',
      title: 'USP <1150> Pharmaceutical Stability and Mean Kinetic Temperature',
      relevanceScore: 0.88,
      sanitizedContent:
        'Mean Kinetic Temperature evaluates continuous thermal stress. Sub-zero freeze exposure (<0.0°C) invalidates MKT kinetics for aqueous biologics.',
      citationTag: '[USP-1150-MKT §2.1]',
    },
    {
      chunkId: 'chk_who_neml_02',
      documentId: 'FORM-WHO-NEML-23',
      title: 'WHO Model List of Essential Medicines & Therapeutic Equivalence Protocols',
      relevanceScore: 0.52,
      sanitizedContent:
        'Therapeutic substitution protocols must adhere to ATC chemical subgroup level 4 equivalence.',
      citationTag: '[FORM-WHO-NEML-23 §3.1]',
    },
  ],
};
