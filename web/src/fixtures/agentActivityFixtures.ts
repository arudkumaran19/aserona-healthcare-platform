/**
 * Centralized Mock Fixtures for Agent Activity & Recommendation Evidence Panels
 * Based on LangGraph Multi-Agent Orchestration & Governed Institutional RAG telemetry.
 */

export type ActivityEventType =
  | 'AGENT_STARTED'
  | 'TOOL_INVOKED'
  | 'TOOL_COMPLETED'
  | 'EVIDENCE_RECORDED'
  | 'CONSTRAINT_CHECKED'
  | 'CONFLICT_DETECTED'
  | 'PARETO_EVALUATED'
  | 'APPROVAL_REQUESTED'
  | 'AGENT_COMPLETED'
  | 'ORCHESTRATION_COMPLETE';

export interface ActivityEvent {
  event_id: string;
  event_type: ActivityEventType;
  agent_name: string;
  sub_task_id?: string;
  status: string; // RUNNING | COMPLETED | FAILED | BLOCKED | AWAITING_APPROVAL | PASSED | VIOLATED
  message: string;
  tool_summary?: string;
  evidence_refs: string[];
  progress_pct: number;
  timestamp_utc: number;
}

export interface SpecialistAgentExecution {
  agentName: string;
  roleTitle: string;
  category: 'clinical' | 'logistics' | 'governance' | 'procurement' | 'analytics';
  status: 'IDLE' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  latencyMs?: number;
  toolCallCount: number;
  summary?: string;
}

export interface SubTaskNode {
  subTaskId: string;
  parentTaskId: string;
  objective: string;
  assignedAgent: string;
  requiredCapability: string;
  priority: 'ROUTINE' | 'ELEVATED' | 'CRITICAL' | 'EMERGENCY';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED';
  dependencies: string[];
  durationMs?: number;
  errorInfo?: string;
}

export interface ToolInvocationRecord {
  id: string;
  toolName: string;
  agentName: string;
  category: 'ERP_API' | 'MATH_SKILL' | 'RAG_LOOKUP' | 'REGULATORY_GATE';
  parameterSnippet?: string;
  latencyMs: number;
  status: 'SUCCESS' | 'RESTRICTED' | 'DIFF_STAGED' | 'FAILED' | 'RUNNING';
  timestampUtc: string;
  errorMessage?: string;
}

export interface GovernedRagCitation {
  chunkId: string;
  documentId: string; // e.g. "GDP-WHO-961-V1"
  title: string;      // e.g. "WHO Good Distribution Practices for Pharmaceutical Products"
  citation: string;   // e.g. "WHO Technical Report Series, No. 961, 2011, Annex 9"
  citationTag: string;// e.g. "[GDP-WHO-961-V1 §4.2]"
  jurisdiction: string;// "GLOBAL" | "US_FDA" | "LK_NMRA"
  effectiveDate: string;
  relevanceScore: number; // 0.0 - 1.0
  sanitizedExcerpt: string;
  rawHashSha256?: string;
}

export interface TelemetryEvidence {
  evidenceId: string;
  sourceType: 'IOT_TEMPERATURE' | 'ERP_INVENTORY' | 'SUPPLIER_OTIF' | 'GS1_TRACE';
  label: string;
  measuredValue: string | number;
  unit?: string;
  freshnessStatus: 'FRESH' | 'VALIDATED' | 'STALE';
  qualityScore: number; // 0.0 - 1.0
  timestampUtc: string;
}

export interface ConfidenceIntervalMetric {
  metricName: string;
  pointEstimate: number;
  lowerBound: number;
  upperBound: number;
  confidenceLevel: number; // e.g. 0.95 (95%)
  unit: string;
}

export interface HardConstraintCheck {
  constraintName: string;
  threshold: string;
  observed: string;
  passed: boolean;
  rationale: string;
}

export interface ProposedConsequentialAction {
  actionType: 'INTER_FACILITY_TRANSFER' | 'EMERGENCY_PURCHASE_ORDER' | 'QUARANTINE_LOT' | 'SUPPLIER_REALLOCATION';
  idempotencyKey: string;
  targetEntityId: string;
  targetEntityName: string;
  quantity?: number;
  financialImpactLkr?: number;
  carbonImpactKgCo2e?: number;
  isReversible: boolean;
  parameters: Record<string, unknown>;
}

export interface GovernanceApprovalDetails {
  approvalTier: 'Tier 1: Store Officer' | 'Tier 2: Pharmacist-in-Charge' | 'Tier 3: Ministry Procurement Executive';
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'STEP_UP_TOKEN_REQUIRED';
  requiresDualSignature: boolean;
  triggerReason: string;
  decidedByUserName?: string;
  decidedAtUtc?: string;
  auditNotes?: string;
}

export const MOCK_RAG_CITATIONS: GovernedRagCitation[] = [
  {
    chunkId: 'chk_who_gdp_01',
    documentId: 'GDP-WHO-961-V1',
    title: 'WHO Good Distribution Practices for Pharmaceutical Products',
    citation: 'WHO Technical Report Series, No. 961, 2011, Annex 9',
    citationTag: '[GDP-WHO-961-V1 §4.2]',
    jurisdiction: 'GLOBAL',
    effectiveDate: '2023-01-15',
    relevanceScore: 0.94,
    sanitizedExcerpt:
      'Shipments of temperature-sensitive pharmaceuticals must maintain designated cold-chain corridors. Any excursion above +8°C exceeding 120 cumulative minutes triggers mandatory quarantine until kinetic MKT evaluation is authenticated by a licensed pharmacist.',
    rawHashSha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
  },
  {
    chunkId: 'chk_usp_mkt_02',
    documentId: 'USP-1150-MKT',
    title: 'USP <1150> Pharmaceutical Stability and Mean Kinetic Temperature',
    citation: 'United States Pharmacopeia General Chapter <1150>',
    citationTag: '[USP-1150-MKT §2.1]',
    jurisdiction: 'GLOBAL',
    effectiveDate: '2023-05-01',
    relevanceScore: 0.88,
    sanitizedExcerpt:
      'Mean Kinetic Temperature (MKT) calculates single-temperature equivalent thermal degradation via Arrhenius kinetics (activation energy ΔH = 83.144 kJ/mol). Critical Invalidation Guardrail: Sub-zero freeze exposure (<0.0°C) invalidates MKT kinetics for aqueous biologics.',
    rawHashSha256: '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8',
  },
  {
    chunkId: 'chk_neml_bioeq_03',
    documentId: 'NEML-2023-ED8',
    title: 'WHO Model List of Essential Medicines - Therapeutic Equivalence Guidelines',
    citation: 'WHO Technical Report Series, No. 1045, 2023, Annex 2',
    citationTag: '[NEML-2023-ED8 §6.1]',
    jurisdiction: 'GLOBAL',
    effectiveDate: '2023-09-01',
    relevanceScore: 0.82,
    sanitizedExcerpt:
      'Therapeutic generic substitution is sanctioned only across identical Anatomical Therapeutic Chemical (ATC) Level 5 substances with verified bioequivalence documentation and identical route of administration.',
    rawHashSha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
  },
];

export const MOCK_ACTIVITY_STREAM_EVENTS: ActivityEvent[] = [
  {
    event_id: 'evt_001',
    event_type: 'AGENT_STARTED',
    agent_name: 'CoordinatorAgent',
    status: 'RUNNING',
    message: 'Initiated LangGraph multi-agent orchestration for Amoxicillin deficit resolution.',
    evidence_refs: [],
    progress_pct: 10,
    timestamp_utc: 1714800000,
  },
  {
    event_id: 'evt_002',
    event_type: 'TOOL_INVOKED',
    agent_name: 'DemandAgent',
    sub_task_id: 'st_01_demand',
    status: 'RUNNING',
    message: 'Queried historical consumption and current stock-on-hand for Colombo Central Hospital.',
    tool_summary: 'erp_query_stock_velocity(facility_id="COL-01", item_id="MED-AMOX-250")',
    evidence_refs: ['telemetry_stock_01'],
    progress_pct: 25,
    timestamp_utc: 1714800005,
  },
  {
    event_id: 'evt_003',
    event_type: 'TOOL_COMPLETED',
    agent_name: 'DemandAgent',
    sub_task_id: 'st_01_demand',
    status: 'COMPLETED',
    message: 'Calculated critical 4.2-day stock cover against 14-day threshold; confirmed 3,200 unit deficit.',
    tool_summary: 'math_calculate_stockout_horizon()',
    evidence_refs: ['telemetry_stock_01'],
    progress_pct: 40,
    timestamp_utc: 1714800008,
  },
  {
    event_id: 'evt_004',
    event_type: 'AGENT_STARTED',
    agent_name: 'InventoryAgent',
    sub_task_id: 'st_02_surplus',
    status: 'RUNNING',
    message: 'Scanning regional network depots for FEFO-compatible surplus inventory.',
    evidence_refs: [],
    progress_pct: 50,
    timestamp_utc: 1714800010,
  },
  {
    event_id: 'evt_005',
    event_type: 'EVIDENCE_RECORDED',
    agent_name: 'InventoryAgent',
    sub_task_id: 'st_02_surplus',
    status: 'RUNNING',
    message: 'Identified candidate donor Kandy General Depot with 8,400 units (48 days cover).',
    evidence_refs: ['telemetry_kandy_02'],
    progress_pct: 60,
    timestamp_utc: 1714800014,
  },
  {
    event_id: 'evt_006',
    event_type: 'CONSTRAINT_CHECKED',
    agent_name: 'RedistributionAgent',
    sub_task_id: 'st_03_route',
    status: 'PASSED',
    message: 'Verified Hard Constraint: Donor post-transfer retention is 34.5 days (Safety buffer >= 30 days satisfied).',
    evidence_refs: ['telemetry_kandy_02'],
    progress_pct: 75,
    timestamp_utc: 1714800018,
  },
  {
    event_id: 'evt_007',
    event_type: 'TOOL_INVOKED',
    agent_name: 'EcoLogisticsAgent',
    sub_task_id: 'st_03_route',
    status: 'RUNNING',
    message: 'Evaluated ISO 14083 / GLEC v3.0 emissions for 114km refrigerated transport corridor.',
    tool_summary: 'eco_calculate_glec_v3(distance_km=114, vehicle_type="REEFER_VAN_3.5T")',
    evidence_refs: [],
    progress_pct: 85,
    timestamp_utc: 1714800021,
  },
  {
    event_id: 'evt_008',
    event_type: 'APPROVAL_REQUESTED',
    agent_name: 'CoordinatorAgent',
    status: 'AWAITING_APPROVAL',
    message: 'Generated consequential inter-facility transfer proposal requiring Pharmacist-in-Charge authorization.',
    evidence_refs: ['chk_who_gdp_01'],
    progress_pct: 90,
    timestamp_utc: 1714800025,
  },
  {
    event_id: 'evt_009',
    event_type: 'AGENT_COMPLETED',
    agent_name: 'CoordinatorAgent',
    status: 'COMPLETED',
    message: 'DAG pipeline execution finalized; waiting for human-in-the-loop governance signoff.',
    evidence_refs: ['chk_who_gdp_01', 'telemetry_stock_01', 'telemetry_kandy_02'],
    progress_pct: 100,
    timestamp_utc: 1714800030,
  },
];

export const MOCK_AGENT_ACTIVITY_SHORTAGE = {
  workflowId: 'wf-amox-shortage-2026-001',
  correlationId: 'corr-langgraph-88910',
  objective: 'Resolve acute pediatric Amoxicillin suspension deficit at Colombo Central Hospital.',
  workflowType: 'INTER_FACILITY_TRANSFER_ROUTING',
  status: 'WAITING_FOR_APPROVAL' as const,
  tenantId: 'tenant-lk-western-prov',
  facilityName: 'Colombo Central Hospital (Pediatric Wing)',
  elapsedSeconds: 24,
  progressPct: 90,

  specialists: [
    {
      agentName: 'DemandAgent',
      roleTitle: 'Consumption & Horizon Forecaster',
      category: 'analytics' as const,
      status: 'COMPLETED' as const,
      latencyMs: 310,
      toolCallCount: 2,
      summary: 'Projected complete stock depletion in 4.2 days based on 760 units/day velocity.',
    },
    {
      agentName: 'InventoryAgent',
      roleTitle: 'FEFO Batch & Depot Auditor',
      category: 'logistics' as const,
      status: 'COMPLETED' as const,
      latencyMs: 440,
      toolCallCount: 3,
      summary: 'Identified candidate donor Kandy General Hospital holding 8,400 units (expiry 2027-08).',
    },
    {
      agentName: 'ProcurementAgent',
      roleTitle: 'Emergency PO & Lead-Time Evaluator',
      category: 'procurement' as const,
      status: 'COMPLETED' as const,
      latencyMs: 290,
      toolCallCount: 1,
      summary: 'Emergency factory lead time is 18 days; inter-depot transfer prioritized over procurement.',
    },
    {
      agentName: 'RedistributionAgent',
      roleTitle: 'Corridor & Capacity Optimizer',
      category: 'logistics' as const,
      status: 'COMPLETED' as const,
      latencyMs: 512,
      toolCallCount: 4,
      summary: 'Formulated 2,400 unit transfer plan arriving within 5.5 hours via A1 highway corridor.',
    },
    {
      agentName: 'ColdChainComplianceAgent',
      roleTitle: 'Thermal Stability & MKT Monitor',
      category: 'governance' as const,
      status: 'COMPLETED' as const,
      latencyMs: 180,
      toolCallCount: 1,
      summary: 'Verified ambient cold chain requirement (15-25°C validated active thermal cooler).',
    },
    {
      agentName: 'EpidemicSurgeAgent',
      roleTitle: 'SEIR Surge Curve Modeler',
      category: 'clinical' as const,
      status: 'COMPLETED' as const,
      latencyMs: 220,
      toolCallCount: 1,
      summary: 'Respiratory outbreak index R0 is 1.15; deficit is consumption-driven, not pandemic-driven.',
    },
    {
      agentName: 'RecallContainmentAgent',
      roleTitle: 'GS1 Batch Quarantine Gatekeeper',
      category: 'governance' as const,
      status: 'COMPLETED' as const,
      latencyMs: 140,
      toolCallCount: 1,
      summary: 'Confirmed zero active recalls or FDA/NMRA quarantine alerts on target batch AMX-2024-B1.',
    },
    {
      agentName: 'SupplierRiskAgent',
      roleTitle: 'OTIF & Disruption Assessor',
      category: 'procurement' as const,
      status: 'COMPLETED' as const,
      latencyMs: 310,
      toolCallCount: 2,
      summary: 'Primary domestic manufacturer operates at 89.2% OTIF; no systemic raw material embargo.',
    },
    {
      agentName: 'FormularyAgent',
      roleTitle: 'WHO NEML Bioequivalence Specialist',
      category: 'clinical' as const,
      status: 'COMPLETED' as const,
      latencyMs: 195,
      toolCallCount: 1,
      summary: 'Confirmed Amoxicillin + Clavulanic Acid (J01CR02) reserved as secondary clinical fallback.',
    },
    {
      agentName: 'EcoLogisticsAgent',
      roleTitle: 'GLEC v3.0 Carbon Minimizer',
      category: 'logistics' as const,
      status: 'COMPLETED' as const,
      latencyMs: 215,
      toolCallCount: 2,
      summary: 'Consolidated route emits 18.4 kg CO2e, a 28% reduction versus emergency point-to-point courier.',
    },
  ],

  subTasks: [
    {
      subTaskId: 'st_01_demand',
      parentTaskId: 'wf-amox-shortage-2026-001',
      objective: 'Calculate consumption velocity and exact stockout horizon for Colombo Central.',
      assignedAgent: 'DemandAgent',
      requiredCapability: 'consumption_forecasting',
      priority: 'CRITICAL' as const,
      status: 'COMPLETED' as const,
      dependencies: [],
      durationMs: 310,
    },
    {
      subTaskId: 'st_02_surplus',
      parentTaskId: 'wf-amox-shortage-2026-001',
      objective: 'Audit regional depots for eligible donor stock meeting FEFO criteria.',
      assignedAgent: 'InventoryAgent',
      requiredCapability: 'inventory_auditing',
      priority: 'CRITICAL' as const,
      status: 'COMPLETED' as const,
      dependencies: ['st_01_demand'],
      durationMs: 440,
    },
    {
      subTaskId: 'st_03_route',
      parentTaskId: 'wf-amox-shortage-2026-001',
      objective: 'Formulate transport route respecting transit time and carbon minimization.',
      assignedAgent: 'RedistributionAgent',
      requiredCapability: 'route_optimization',
      priority: 'ELEVATED' as const,
      status: 'COMPLETED' as const,
      dependencies: ['st_02_surplus'],
      durationMs: 512,
    },
    {
      subTaskId: 'st_04_approval',
      parentTaskId: 'wf-amox-shortage-2026-001',
      objective: 'Submit transfer requisition to Tier 2 Pharmacist-in-Charge for signature.',
      assignedAgent: 'CoordinatorAgent',
      requiredCapability: 'governance_gateway',
      priority: 'CRITICAL' as const,
      status: 'IN_PROGRESS' as const,
      dependencies: ['st_03_route'],
      durationMs: 120,
    },
  ],

  toolInvocations: [
    {
      id: 'tool_01',
      toolName: 'erp_query_inventory_levels',
      agentName: 'DemandAgent',
      category: 'ERP_API' as const,
      parameterSnippet: '{"facility_id": "COL-01", "item_code": "AMX-250-SUSP"}',
      latencyMs: 145,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T01:12:05Z',
    },
    {
      id: 'tool_02',
      toolName: 'math_calculate_stockout_horizon',
      agentName: 'DemandAgent',
      category: 'MATH_SKILL' as const,
      parameterSnippet: '{"on_hand": 3200, "daily_burn_rate": 761.9}',
      latencyMs: 12,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T01:12:08Z',
    },
    {
      id: 'tool_03',
      toolName: 'rag_search_distribution_standards',
      agentName: 'RedistributionAgent',
      category: 'RAG_LOOKUP' as const,
      parameterSnippet: '{"query": "inter-facility transfer donor retention buffer minimum days"}',
      latencyMs: 82,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T01:12:15Z',
    },
    {
      id: 'tool_04',
      toolName: 'gate_validate_donor_safety_buffer',
      agentName: 'RedistributionAgent',
      category: 'REGULATORY_GATE' as const,
      parameterSnippet: '{"donor_post_cover_days": 34.5, "minimum_allowed": 30.0}',
      latencyMs: 18,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T01:12:18Z',
    },
  ],

  activityEvents: MOCK_ACTIVITY_STREAM_EVENTS,

  factualSummary:
    'Colombo Central Hospital is experiencing an Amoxicillin suspension deficit with stock depletion anticipated within 4.2 days. Kandy General Depot holds 8,400 units with a post-transfer retention buffer of 34.5 days, exceeding the 30-day regulatory requirement. A 2,400-unit redistribution transfer is drafted and pending Tier 2 pharmacist signoff.',
  verifiedFacts: [
    'On-hand balance at Colombo Central is 3,200 units (4.2 days of supply).',
    'Donor facility Kandy General Hospital holds 8,400 units (48.0 days of supply).',
    'Post-transfer donor retention is 34.5 days, safely satisfying the >=30-day safety buffer rule.',
    'Transit distance is 114 km; estimated refrigerated transit duration is 4.8 to 6.2 hours.',
    'Target batch AMX-2024-B1 is verified free from regulatory recall flags.',
  ],
  unresolvedExceptions: [],
  nextSteps: [
    'Obtain Tier 2 Pharmacist-in-Charge electronic authorization.',
    'Dispatch refrigerated transport unit with custody seals.',
    'Monitor receipt acknowledgment and cold-chain data logger upload at Colombo Central.',
  ],
  backendResultJson: JSON.stringify(
    {
      workflow_run_id: 'wf-amox-shortage-2026-001',
      recommended_action: 'INTER_FACILITY_TRANSFER',
      source_depot: 'Kandy General Hospital Depot',
      target_facility: 'Colombo Central Hospital',
      quantity_units: 2400,
      post_transfer_donor_cover_days: 34.5,
      consequence_tier: 'TIER_2_ELEVATED',
      idempotency_key: 'idem-transfer-col-knd-amox-2026',
    },
    null,
    2
  ),
};

export const MOCK_AGENT_ACTIVITY_COLD_CHAIN = {
  workflowId: 'wf-coldchain-insulin-2026-042',
  correlationId: 'corr-langgraph-99014',
  objective: 'Evaluate thermal excursion and determine GxP disposition for Insulin Glargine Lot INS-8812.',
  workflowType: 'COLD_CHAIN_EXCURSION_ASSESSMENT',
  status: 'WAITING_FOR_APPROVAL' as const,
  tenantId: 'tenant-lk-central-prov',
  facilityName: 'Peradeniya Teaching Hospital Cold Store',
  elapsedSeconds: 18,
  progressPct: 80,

  specialists: [
    {
      agentName: 'ColdChainComplianceAgent',
      roleTitle: 'Thermal Stability & MKT Monitor',
      category: 'governance' as const,
      status: 'COMPLETED' as const,
      latencyMs: 340,
      toolCallCount: 3,
      summary: 'Calculated empirical USP <1150> MKT of 9.4°C over 140 minutes; sub-zero freeze test PASSED (min temp 3.2°C).',
    },
    {
      agentName: 'InventoryAgent',
      roleTitle: 'Batch Lot & Quarantine Controller',
      category: 'logistics' as const,
      status: 'COMPLETED' as const,
      latencyMs: 280,
      toolCallCount: 2,
      summary: 'Staged physical lot isolation for 420 vials in Quarantine Zone 2 pending disposition.',
    },
    {
      agentName: 'FormularyAgent',
      roleTitle: 'Biologic Stability Dossier Auditor',
      category: 'clinical' as const,
      status: 'COMPLETED' as const,
      latencyMs: 410,
      toolCallCount: 2,
      summary: 'Validated manufacturer accelerated stability dossier: Cumulative thermal budget consumed 38% (Allowable: 100%).',
    },
  ],

  subTasks: [
    {
      subTaskId: 'st_cc_01',
      parentTaskId: 'wf-coldchain-insulin-2026-042',
      objective: 'Calculate empirical Mean Kinetic Temperature via Arrhenius integral.',
      assignedAgent: 'ColdChainComplianceAgent',
      requiredCapability: 'mkt_calculation',
      priority: 'CRITICAL' as const,
      status: 'COMPLETED' as const,
      dependencies: [],
      durationMs: 340,
    },
    {
      subTaskId: 'st_cc_02',
      parentTaskId: 'wf-coldchain-insulin-2026-042',
      objective: 'Verify stability dossier budget and check for sub-zero denaturation.',
      assignedAgent: 'FormularyAgent',
      requiredCapability: 'stability_validation',
      priority: 'CRITICAL' as const,
      status: 'COMPLETED' as const,
      dependencies: ['st_cc_01'],
      durationMs: 410,
    },
  ],

  toolInvocations: [
    {
      id: 'tool_cc_01',
      toolName: 'math_calculate_mkt_usp1150',
      agentName: 'ColdChainComplianceAgent',
      category: 'MATH_SKILL' as const,
      parameterSnippet: '{"readings_celsius": [4.1, 6.2, 8.8, 11.2, 12.4, 9.8, 5.1], "interval_min": 20}',
      latencyMs: 24,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T02:05:10Z',
    },
  ],

  activityEvents: [
    {
      event_id: 'evt_cc_01',
      event_type: 'AGENT_STARTED' as const,
      agent_name: 'ColdChainComplianceAgent',
      status: 'RUNNING',
      message: 'Detected thermal alert: Sensor S-COLD-04 logged temperature rise to 12.4°C.',
      evidence_refs: ['telemetry_sensor_04'],
      progress_pct: 20,
      timestamp_utc: 1714805000,
    },
    {
      event_id: 'evt_cc_02',
      event_type: 'CONSTRAINT_CHECKED' as const,
      agent_name: 'ColdChainComplianceAgent',
      status: 'PASSED',
      message: 'Freeze check passed: Minimum observed temperature was 3.2°C (> 0.0°C freeze threshold).',
      evidence_refs: [],
      progress_pct: 60,
      timestamp_utc: 1714805008,
    },
    {
      event_id: 'evt_cc_03',
      event_type: 'APPROVAL_REQUESTED' as const,
      agent_name: 'CoordinatorAgent',
      status: 'AWAITING_APPROVAL',
      message: 'Generated PRIORITY_USE disposition recommendation with 90-day shortened shelf-life.',
      evidence_refs: ['chk_usp_mkt_02'],
      progress_pct: 90,
      timestamp_utc: 1714805018,
    },
  ],

  factualSummary:
    'Insulin Glargine Lot INS-8812 experienced a 140-minute thermal excursion peaking at 12.4°C. Arrhenius MKT was calculated at 9.4°C without freeze exposure. Manufacturer stability curves validate retention of 98.4% biological potency. Recommendation: PRIORITY_USE with expiration shortened from 18 months to 90 days.',
  verifiedFacts: [
    'Lowest temperature recorded was 3.2°C; zero freeze crystallization occurred.',
    'USP <1150> MKT calculated at 9.4°C (Safe limit for transient excursion: 15.0°C).',
    'Accelerated stability dossier budget consumed: 38.2% of total allowable excursion budget.',
  ],
  unresolvedExceptions: [],
  nextSteps: [
    'Chief Pharmacist GxP signoff for PRIORITY_USE disposition.',
    'Relabel lot with revised 90-day expiration stamp.',
  ],
  backendResultJson: JSON.stringify(
    {
      disposition: 'PRIORITY_USE',
      calculated_mkt_celsius: 9.4,
      allowable_budget_remaining_pct: 61.8,
      revised_shelf_life_days: 90,
      freeze_invalidation: false,
    },
    null,
    2
  ),
};

export const MOCK_AGENT_ACTIVITY_EPIDEMIC_SURGE = {
  workflowId: 'wf-surge-dengue-2026-009',
  correlationId: 'corr-langgraph-77621',
  objective: 'Predict IV fluid demand surge for Western Province seasonal Dengue outbreak wave.',
  workflowType: 'EPIDEMIC_SURGE_PREPOSITIONING',
  status: 'COMPLETED' as const,
  tenantId: 'tenant-lk-western-prov',
  facilityName: 'National Hospital of Sri Lanka (NHSL)',
  elapsedSeconds: 32,
  progressPct: 100,

  specialists: [
    {
      agentName: 'EpidemicSurgeAgent',
      roleTitle: 'SEIR Surge Curve Modeler',
      category: 'clinical' as const,
      status: 'COMPLETED' as const,
      latencyMs: 620,
      toolCallCount: 4,
      summary: 'SEIR epidemiological model indicates wave peak in 12 days with 2.8x daily IV saline demand.',
    },
    {
      agentName: 'SupplierRiskAgent',
      roleTitle: 'OTIF & Disruption Assessor',
      category: 'procurement' as const,
      status: 'COMPLETED' as const,
      latencyMs: 380,
      toolCallCount: 2,
      summary: 'Sole-source domestic supplier operating at 94% capacity; dual-sourcing 70/30 split recommended.',
    },
  ],

  subTasks: [
    {
      subTaskId: 'st_surge_01',
      parentTaskId: 'wf-surge-dengue-2026-009',
      objective: 'Run SEIR differential equations for 14-day inpatient volume.',
      assignedAgent: 'EpidemicSurgeAgent',
      requiredCapability: 'epidemic_modelling',
      priority: 'CRITICAL' as const,
      status: 'COMPLETED' as const,
      dependencies: [],
      durationMs: 620,
    },
  ],

  toolInvocations: [
    {
      id: 'tool_surge_01',
      toolName: 'model_seir_outbreak_wave',
      agentName: 'EpidemicSurgeAgent',
      category: 'MATH_SKILL' as const,
      parameterSnippet: '{"r0": 2.4, "latent_days": 4, "infectious_days": 7}',
      latencyMs: 512,
      status: 'SUCCESS' as const,
      timestampUtc: '2026-11-04T00:45:00Z',
    },
  ],

  activityEvents: [],
  factualSummary:
    'Seasonal Dengue resurgence model projects 280% consumption spike for 0.9% Normal Saline 500ml. Pre-positioning 12,000 bags across 4 regional treatment centers recommended before day 6.',
  verifiedFacts: [
    'Epidemiological reproductive number R0 measured at 2.4 (95% CI: [2.1 – 2.7]).',
    'Current depot stock covers only 6.2 days under surge trajectory.',
  ],
  unresolvedExceptions: [],
  nextSteps: ['Release emergency pre-positioning PO to dual suppliers.'],
};
