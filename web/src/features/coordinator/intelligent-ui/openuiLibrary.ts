/**
 * Aserona Generative UI Component Library (OpenUI by Thesys Integration)
 *
 * Exposes Aserona's 6 verified operational UI component archetypes
 * via OpenUI Lang definitions, validated by Zod schemas.
 *
 * Strict security boundary:
 * The model can ONLY instantiate these 6 approved archetypes.
 * Arbitrary JSX, HTML, JavaScript, dynamic imports, or unknown identifiers are rejected.
 */

import React from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";

import { MedicineStockCard, type MedicineStockData } from "./MedicineStockCard";
import { MultiFacilityCatalogueView, type FacilityStockMatrixItem } from "./MultiFacilityCatalogueView";
import { TransferLiveMap, type TransferLiveMapData } from "./TransferLiveMap";
import { DualSignatureModalCard, type DualSignatureCardData } from "./DualSignatureModal";
import { ExpiryBatchTable, type ExpiryAuditData } from "./ExpiryBatchTable";
import { ContextualFollowUps } from "./ContextualFollowUps";
import { ExpiryRescueRecommendationCard, type ExpiryRescueCardData } from "./ExpiryRescueRecommendationCard";
import { SafetyStockAnalysisPanel, type SafetyStockData } from "./SafetyStockAnalysisPanel";
import { ColdChainAlertCard, type ColdChainAlertData } from "./ColdChainAlertCard";
import { MultiStopRoutePlanner, type MultiStopRouteData } from "./MultiStopRoutePlanner";
import { ReceivingVerificationPanel, type ReceivingVerificationData } from "./ReceivingVerificationPanel";
import { ProactiveRiskCard, type ProactiveRiskData } from "./ProactiveRiskCard";
import { OperationalAlertTimeline,  } from "./OperationalAlertTimeline";
import { NextBestActionPanel,  } from "./NextBestActionPanel";
import { SupplyShockScenarioBuilder, type SupplyShockScenarioData } from "./SupplyShockScenarioBuilder";
import { NationalSupplyExchangeDashboard, type NationalSupplyExchangeData } from "./NationalSupplyExchangeDashboard";

// ─── Archetype A: MedicineStockCard ──────────────────────────────────────────

export const OpenUIMedicineStockCard = defineComponent({
  name: "MedicineStockCard",
  description: "Displays authoritative stock, reserve, threshold, and batch expiry information for a catalogue medicine.",
  props: z.object({
    medicine: z.string().describe("Catalogue medicine name"),
    facility: z.string().describe("Healthcare facility name"),
    available_stock: z.number().describe("Usable stock available on-hand minus reservations"),
    stock_on_hand: z.number().describe("Total physical stock on hand"),
    reserved_stock: z.number().default(0).describe("Stock currently reserved for orders or transfers"),
    quarantined_stock: z.number().default(0).describe("Stock quarantined due to quality or temperature excursions"),
    minimum_stock_threshold: z.number().describe("Minimum safety threshold"),
    unit: z.string().default("units").describe("Dispensing unit"),
    stock_status: z.string().default("NORMAL").describe("Stock status, e.g. NORMAL or CRITICAL_DEFICIT"),
    expiry_warning: z.string().nullable().optional().describe("Expiry warning if near expiration"),
    last_updated: z.string().nullable().optional().describe("Last updated timestamp"),
    active_batches: z.array(z.any()).default([]).describe("Active batches"),
    facility_breakdown: z.array(z.any()).nullable().optional().describe("Multi-facility stock breakdown"),
  }),
  component: (props) => {
    return React.createElement(MedicineStockCard, {
      data: props.props as unknown as MedicineStockData,
    });
  },
});

// ─── Archetype B: MultiFacilityCatalogueView ─────────────────────────────────

export const OpenUIMultiFacilityCatalogueView = defineComponent({
  name: "MultiFacilityCatalogueView",
  description: "Compares medicine stock availability across authorized healthcare facilities.",
  props: z.object({
    medicine: z.string().nullable().optional().describe("Optional medicine filter"),
    items: z.array(z.any()).default([]).describe("List of catalogue items with stock levels"),
    total_medicines: z.number().default(0).describe("Total distinct medicines"),
    active_facilities: z.number().default(0).describe("Count of active reporting facilities"),
    above_threshold_count: z.number().default(0).describe("Medicines with adequate stock"),
    below_threshold_count: z.number().default(0).describe("Medicines below safety threshold"),
    matrix_data: z.array(z.any()).nullable().optional().describe("Facility matrix rows"),
    last_updated: z.string().nullable().optional().describe("Last updated timestamp"),
  }),
  component: (props) => {
    const p = props.props;
    return React.createElement(MultiFacilityCatalogueView, {
      items: p.items || [],
      matrixData: (p.matrix_data || undefined) as FacilityStockMatrixItem[] | undefined,
      totalMedicines: p.total_medicines,
      activeFacilities: p.active_facilities,
      aboveThresholdCount: p.above_threshold_count,
      belowThresholdCount: p.below_threshold_count,
    });
  },
});

// ─── Archetype C: TransferLiveMap ────────────────────────────────────────────

export const OpenUITransferLiveMap = defineComponent({
  name: "TransferLiveMap",
  description: "Displays live or simulated GPS telemetry map for inter-facility transfers and medicine delivery routes.",
  props: z.object({
    transfer_id: z.string().nullable().optional().describe("Transfer request reference identifier"),
    source_facility_name: z.string().describe("Dispatching hospital or central depot"),
    source_coords: z.array(z.number()).describe("Source [latitude, longitude]"),
    destination_facility_name: z.string().describe("Receiving hospital or clinic"),
    destination_coords: z.array(z.number()).describe("Destination [latitude, longitude]"),
    vehicle_coords: z.array(z.number()).nullable().optional().describe("Current vehicle coordinates"),
    waypoints: z.array(z.any()).nullable().optional().describe("Route waypoints"),
    distance_km: z.number().nullable().optional().describe("Transit distance in kilometers"),
    duration_minutes: z.number().nullable().optional().describe("Estimated transit duration in minutes"),
    status: z.string().default("IN_TRANSIT").describe("Delivery status"),
    last_telemetry_timestamp: z.string().nullable().optional().describe("Timestamp of last telemetry ping"),
    is_simulated: z.boolean().default(false).describe("True if running on simulated telemetry"),
    is_stale: z.boolean().default(false).describe("True if telemetry signal is older than threshold"),
    location_available: z.boolean().default(true).describe("True if coordinates are available"),
  }),
  component: (props) => {
    return React.createElement(TransferLiveMap, {
      data: props.props as unknown as TransferLiveMapData,
    });
  },
});

// ─── Archetype D: DualSignatureModal ─────────────────────────────────────────

export const OpenUIDualSignatureModal = defineComponent({
  name: "DualSignatureModal",
  description: "Presents high-consequence healthcare supply approval requiring dual-signature human authorization under separation of duties.",
  props: z.object({
    action_type: z.string().describe("Governance action category"),
    proposal_id: z.string().nullable().optional().describe("Unique proposal identifier"),
    medicine_name: z.string().describe("Medicine subject to approval"),
    quantity: z.number().describe("Quantity authorized"),
    unit: z.string().default("units").describe("Dispensing unit"),
    source_facility: z.string().nullable().optional().describe("Donor facility"),
    destination_facility: z.string().nullable().optional().describe("Recipient facility"),
    supplier_name: z.string().nullable().optional().describe("Supplier name"),
    estimated_cost: z.number().nullable().optional().describe("Total cost in currency units"),
    required_roles: z.array(z.string()).default(["FacilityManager", "Pharmacist"]).describe("Required distinct signatory roles"),
    primary_role: z.string().default("FacilityManager").describe("Primary role"),
    secondary_role: z.string().default("Pharmacist").describe("Secondary role"),
    status: z.enum(["PENDING", "PRIMARY_SIGNED", "APPROVED", "REJECTED"]).default("PENDING").describe("Approval status"),
    notes: z.string().nullable().optional().describe("Governance notes"),
    workflow_id: z.string().nullable().optional().describe("Associated workflow run ID"),
    approval_id: z.string().nullable().optional().describe("Associated approval entity ID"),
  }),
  component: (props) => {
    return React.createElement(DualSignatureModalCard, {
      data: props.props as unknown as DualSignatureCardData,
    });
  },
});

// ─── Archetype E: ExpiryBatchTable ───────────────────────────────────────────

export const OpenUIExpiryBatchTable = defineComponent({
  name: "ExpiryBatchTable",
  description: "Displays batch-level shelf life, expiry schedule, and risk tier audits across facilities.",
  props: z.object({
    medicine: z.string().nullable().optional().describe("Filtered medicine name"),
    window_days: z.number().default(90).describe("Expiry horizon window in days"),
    expiring_batches: z.array(z.any()).default([]).describe("List of expiring batch entries"),
    total_expiring: z.number().default(0).describe("Total expiring lots count"),
    critical_count: z.number().default(0).describe("Lots expiring within critical window"),
    warning_count: z.number().default(0).describe("Lots expiring within warning window"),
    notice_count: z.number().default(0).describe("Lots expiring within notice window"),
    batches_scanned: z.number().default(0).describe("Total batches scanned"),
    agent_findings: z.string().nullable().optional().describe("Specialist analytical summary"),
  }),
  component: (props) => {
    return React.createElement(ExpiryBatchTable, {
      data: props.props as unknown as ExpiryAuditData,
    });
  },
});

// ─── Archetype F: ContextualFollowUps ────────────────────────────────────────

export const OpenUIContextualFollowUps = defineComponent({
  name: "ContextualFollowUps",
  description: "Displays actionable next-step follow-up chips grounded in the current supply chain context.",
  props: z.object({
    intent: z.string().optional().describe("Active operational intent"),
    medicineName: z.string().optional().describe("Active medicine in context"),
    facilityName: z.string().optional().describe("Active facility in context"),
    chips: z.array(z.string()).default([]).describe("Actionable prompt strings"),
  }),
  component: (props) => {
    const p = props.props;
    return React.createElement(ContextualFollowUps, {
      intent: p.intent,
      medicineName: p.medicineName,
      facilityName: p.facilityName,
      chips: p.chips,
      onSelectPrompt: () => {},
    });
  },
});

// ─── Phase 04 Archetype G: ExpiryRescueRecommendationCard ───────────────────

export const OpenUIExpiryRescueRecommendationCard = defineComponent({
  name: "ExpiryRescueRecommendationCard",
  description: "Presents proactive expiry rescue and redistribution recommendation with remaining shelf life and wastage avoided.",
  props: z.object({
    recommendation_id: z.string().optional().describe("Unique recommendation ID"),
    medicine_code: z.string().describe("Medicine code/SKU"),
    medicine_name: z.string().describe("Medicine display name"),
    batch_number: z.string().describe("Batch number nearing expiry"),
    days_until_expiry: z.number().describe("Days remaining until batch expires"),
    risk_category: z.enum(["CRITICAL", "HIGH", "MODERATE", "NORMAL"]).describe("Expiry risk urgency tier"),
    source_facility_id: z.string().optional().describe("Donor facility ID"),
    source_facility: z.string().describe("Donor facility display name"),
    destination_facility_id: z.string().optional().describe("Recipient facility ID"),
    destination_facility: z.string().describe("Recipient facility display name"),
    recommended_quantity: z.number().describe("Quantity recommended for transfer"),
    estimated_transit_hours: z.number().describe("Transit duration in hours"),
    remaining_shelf_life_days: z.number().describe("Days of shelf life remaining after transit"),
    wastage_units_avoided: z.number().describe("Units rescued from imminent expiry"),
    rationale: z.string().describe("Analytical rationale explaining recipient need and donor surplus"),
    approval_status: z.string().optional().describe("Proposal status"),
  }),
  component: (props) => {
    return React.createElement(ExpiryRescueRecommendationCard, {
      data: props.props as unknown as ExpiryRescueCardData,
    });
  },
});

// ─── Phase 04 Archetype H: SafetyStockAnalysisPanel ─────────────────────────

export const OpenUISafetyStockAnalysisPanel = defineComponent({
  name: "SafetyStockAnalysisPanel",
  description: "Displays dynamic safety stock calculations, reorder point, demand runway, and quarantined stock exclusion.",
  props: z.object({
    facility_name: z.string().describe("Facility name"),
    medicine_name: z.string().describe("Medicine name"),
    current_on_hand: z.number().describe("Physical stock on hand"),
    current_reserved: z.number().describe("Stock reserved for existing orders"),
    current_quarantined: z.number().describe("Stock strictly quarantined from availability"),
    available_stock: z.number().describe("Usable unencumbered stock (on-hand - reserved - quarantined)"),
    average_daily_demand: z.number().describe("Average daily consumption rate"),
    lead_time_days: z.number().describe("Supplier or transfer lead time in days"),
    service_level_pct: z.number().describe("Statistical service level percentage (e.g. 95)"),
    safety_stock_units: z.number().describe("Calculated dynamic safety stock buffer"),
    reorder_point: z.number().describe("Statistical Reorder Point threshold"),
    expected_incoming: z.number().describe("Expected units from approved POs and active transfers"),
    days_of_stock_remaining: z.number().describe("Days of runway remaining at current consumption"),
    replenishment_required: z.boolean().describe("Whether stock is at or below ROP"),
    recommended_action: z.enum(["REORDER_SUPPLIER", "REDISTRIBUTE", "SUFFICIENT"]).describe("Recommended action"),
    confidence_score: z.number().describe("Confidence score of forecast"),
  }),
  component: (props) => {
    return React.createElement(SafetyStockAnalysisPanel, {
      data: props.props as unknown as SafetyStockData,
    });
  },
});

// ─── Phase 04 Archetype I: ColdChainAlertCard ───────────────────────────────

export const OpenUIColdChainAlertCard = defineComponent({
  name: "ColdChainAlertCard",
  description: "Displays cold-chain telemetry observations, temperature excursion alerts, and automated quarantine status.",
  props: z.object({
    facility_name: z.string().describe("Facility name"),
    medicine_name: z.string().describe("Medicine name"),
    batch_number: z.string().nullable().optional().describe("Batch number"),
    storage_zone: z.string().describe("Storage zone or compartment"),
    recorded_temperature: z.number().describe("Current recorded temperature in Celsius"),
    min_threshold: z.number().describe("Minimum safe threshold in Celsius"),
    max_threshold: z.number().describe("Maximum safe threshold in Celsius"),
    is_excursion: z.boolean().describe("Whether recorded temp breaches safe range"),
    telemetry_source: z.enum(["LiveSensor", "ManualLog", "SimulatedDev"]).describe("Telemetry origin"),
    quarantine_status: z.enum(["QUARANTINED", "UNDER_INVESTIGATION", "NORMAL"]).describe("Quarantine status"),
    alert_severity: z.enum(["CRITICAL", "WARNING", "NORMAL"]).describe("Severity tier"),
    notes: z.string().nullable().optional().describe("Telemetry notes"),
  }),
  component: (props) => {
    return React.createElement(ColdChainAlertCard, {
      data: props.props as unknown as ColdChainAlertData,
    });
  },
});

// ─── Phase 04 Archetype J: MultiStopRoutePlanner ────────────────────────────

export const OpenUIMultiStopRoutePlanner = defineComponent({
  name: "MultiStopRoutePlanner",
  description: "Displays multi-stop distribution route optimization, sequence stops, transit times, and human approval workflow.",
  props: z.object({
    route_id: z.string().describe("Route proposal identifier"),
    origin_facility: z.string().describe("Origin distribution hub or hospital"),
    total_distance_km: z.number().describe("Total transit distance in km"),
    total_duration_minutes: z.number().describe("Total transit duration in minutes"),
    stop_count: z.number().describe("Number of delivery stops"),
    stops: z.array(z.any()).describe("Ordered sequence of waypoints"),
    optimization_method: z.string().describe("Heuristic algorithm applied (e.g. Nearest Neighbor + 2-Opt)"),
    status: z.enum(["PROPOSED", "APPROVED", "ACTIVE"]).describe("Route approval status"),
    is_approved: z.boolean().describe("Whether authorized by human coordinator"),
    rationale: z.string().describe("Route efficiency rationale"),
  }),
  component: (props) => {
    return React.createElement(MultiStopRoutePlanner, {
      data: props.props as unknown as MultiStopRouteData,
    });
  },
});

// ─── Phase 04 Archetype K: ReceivingVerificationPanel ───────────────────────

export const OpenUIReceivingVerificationPanel = defineComponent({
  name: "ReceivingVerificationPanel",
  description: "Presents advanced ASN receiving verification against PO, barcode scan discrepancy reconciliation, and receipt confirmation.",
  props: z.object({
    trackingNumber: z.string().describe("Shipment tracking number"),
    purchaseOrderId: z.string().describe("Associated Purchase Order ID"),
    supplierName: z.string().describe("Supplier organization"),
    status: z.enum(["ReadyForReview", "Confirmed", "DiscrepancyPending", "Rejected"]).describe("Verification status"),
    scannedItems: z.array(z.any()).describe("Items scanned at receiving dock"),
    discrepancies: z.array(z.any()).describe("Detected discrepancies vs ASN/PO"),
    destinationFacilityId: z.string().describe("Receiving hospital facility"),
  }),
  component: (props) => {
    return React.createElement(ReceivingVerificationPanel, {
      data: props.props as unknown as ReceivingVerificationData,
    });
  },
});

// ─── Aserona OpenUI Library Instance ─────────────────────────────────────────

// ─── Phase 05 Archetype L: ProactiveRiskCard ────────────────────────────────

export const OpenUIProactiveRiskCard = defineComponent({
  name: "ProactiveRiskCard",
  description: "Displays proactive operational risk detected by background sweeps with severity, evidence, and recommended intervention.",
  props: z.object({
    id: z.string().describe("Risk identifier"),
    facilityName: z.string().describe("Affected facility name"),
    riskCategory: z.string().describe("Risk category: InventoryRisk, ExpiryRisk, etc."),
    severity: z.string().describe("Severity: Critical, High, Moderate, Low, Informational"),
    status: z.string().default("Detected").describe("Risk status"),
    title: z.string().describe("Risk title"),
    evidence: z.string().describe("Supporting factual evidence"),
    detectionMethod: z.string().describe("Detection methodology"),
    confidenceScore: z.number().default(0.95).describe("Confidence metric"),
    recommendedAction: z.string().optional().describe("Recommended proactive action"),
  }),
  component: (props) => {
    return React.createElement(ProactiveRiskCard, {
      data: props.props as unknown as ProactiveRiskData,
    });
  },
});

// ─── Phase 05 Archetype M: OperationalAlertTimeline ─────────────────────────

export const OpenUIOperationalAlertTimeline = defineComponent({
  name: "OperationalAlertTimeline",
  description: "Displays chronologically ordered autonomous sweep alerts and operational timeline.",
  props: z.object({
    alerts: z.array(z.any()).default([]).describe("Chronological operational alert entries"),
    sweepInterval: z.string().optional().describe("Sweep frequency"),
  }),
  component: (props) => {
    return React.createElement(OperationalAlertTimeline, {
      alerts: props.props.alerts || [],
    });
  },
});

// ─── Phase 05 Archetype N: NextBestActionPanel ──────────────────────────────

export const OpenUINextBestActionPanel = defineComponent({
  name: "NextBestActionPanel",
  description: "Displays role-tailored intelligent next-best actions grounded in active operational risks.",
  props: z.object({
    actions: z.array(z.any()).default([]).describe("List of next best action items"),
    lastEvaluated: z.string().optional().describe("Evaluation timestamp"),
  }),
  component: (props) => {
    return React.createElement(NextBestActionPanel, {
      actions: props.props.actions || [],
    });
  },
});

// ─── Phase 05 Archetype O: SupplyShockScenarioBuilder ───────────────────────

export const OpenUISupplyShockScenarioBuilder = defineComponent({
  name: "SupplyShockScenarioBuilder",
  description: "Interactive supply shock disruption simulation comparing baseline, shock, and mitigation trajectories.",
  props: z.object({
    scenarioName: z.string().describe("Scenario display name"),
    disruptionType: z.string().describe("Disruption category"),
    baselineRunwayDays: z.number().describe("Baseline stock runway"),
    shockRunwayDays: z.number().describe("Disrupted stock runway"),
    daysLost: z.number().describe("Days of runway lost"),
    stockoutOccurred: z.boolean().describe("Whether a stockout occurs"),
    estimatedStockoutDay: z.number().nullable().optional().describe("Day index of stockout"),
    projectedShortfallUnits: z.number().describe("Cumulative shortfall"),
    facilitiesAffectedCount: z.number().describe("Affected facilities count"),
    dailyProjections: z.array(z.any()).optional().describe("30-day projection series"),
    recommendedMitigation: z.string().describe("Evidence-backed mitigation strategy"),
    mitigationEffectivenessScore: z.number().default(0.9).describe("Mitigation score"),
    simulatedNotice: z.string().default("SIMULATION ONLY - NOT LIVE OPERATIONAL DATA").describe("Simulation notice"),
  }),
  component: (props) => {
    return React.createElement(SupplyShockScenarioBuilder, {
      data: props.props as unknown as SupplyShockScenarioData,
    });
  },
});

// ─── Phase 05 Archetype P: NationalSupplyExchangeDashboard ──────────────────

export const OpenUINationalSupplyExchangeDashboard = defineComponent({
  name: "NationalSupplyExchangeDashboard",
  description: "Cross-organisation supply visibility dashboard showing participating facilities, surplus offers, and trends.",
  props: z.object({
    totalParticipatingFacilities: z.number().describe("Count of network facilities"),
    activeSurplusOffersCount: z.number().describe("Surplus lots count"),
    activeShortageAlertsCount: z.number().describe("Active shortages count"),
    regionalRedistributionVelocity: z.number().describe("Redistribution SLA score"),
    topSurplusMedicines: z.array(z.string()).default([]).describe("Top surplus medicines"),
    topShortageMedicines: z.array(z.string()).default([]).describe("Top shortage medicines"),
    surplusOffers: z.array(z.any()).optional().describe("Published surplus lots"),
  }),
  component: (props) => {
    return React.createElement(NationalSupplyExchangeDashboard, {
      data: props.props as unknown as NationalSupplyExchangeData,
    });
  },
});

export const aseronaOpenUILibrary = createLibrary({
  components: [
    OpenUIMedicineStockCard,
    OpenUIMultiFacilityCatalogueView,
    OpenUITransferLiveMap,
    OpenUIDualSignatureModal,
    OpenUIExpiryBatchTable,
    OpenUIContextualFollowUps,
    OpenUIExpiryRescueRecommendationCard,
    OpenUISafetyStockAnalysisPanel,
    OpenUIColdChainAlertCard,
    OpenUIMultiStopRoutePlanner,
    OpenUIReceivingVerificationPanel,
    OpenUIProactiveRiskCard,
    OpenUIOperationalAlertTimeline,
    OpenUINextBestActionPanel,
    OpenUISupplyShockScenarioBuilder,
    OpenUINationalSupplyExchangeDashboard,
  ],
});
