/**
 * Realistic Overview Fixtures for Milestone 2 Operational Overview Dashboard
 * Comprehensive 10-domain ground-truth telemetry records for development and testing.
 */

export interface OverviewMetricTileData {
  id: string;
  title: string;
  value: string | number;
  unit?: string;
  statusLevel: "OPTIMAL" | "WARNING" | "CRITICAL";
  statusBadge: string;
  subtext: string;
  trendText?: string;
  category: string;
  supportingRecordCount: number;
}

export const MOCK_OVERVIEW_TILES: OverviewMetricTileData[] = [
  {
    id: "metric-stockout",
    title: "Critical Stockout Risks",
    value: 4,
    unit: "items",
    statusLevel: "CRITICAL",
    statusBadge: "CRITICAL BREACH",
    subtext: "2 medicines projected stockout in < 14 days",
    trendText: "+1 from yesterday",
    category: "Essential Medicines",
    supportingRecordCount: 4,
  },
  {
    id: "metric-inventory-health",
    title: "Inventory Health",
    value: "94.2%",
    unit: "buffer cover",
    statusLevel: "OPTIMAL",
    statusBadge: "OPTIMAL BUFFER",
    subtext: "14,820 units on hand across 4 network sites",
    trendText: "+0.8% this week",
    category: "All Categories",
    supportingRecordCount: 148,
  },
  {
    id: "metric-expiry",
    title: "Expiry Exposure",
    value: 3,
    unit: "batches < 30d",
    statusLevel: "WARNING",
    statusBadge: "FEFO ACTION REQ",
    subtext: "$18,400 estimated financial inventory at risk",
    trendText: "2 rescue transfers queued",
    category: "Thermosensitive Biologics",
    supportingRecordCount: 3,
  },
  {
    id: "metric-cold-chain",
    title: "Cold-Chain Incidents",
    value: 1,
    unit: "active excursion",
    statusLevel: "CRITICAL",
    statusBadge: "MKT EXCURSION",
    subtext: "Batch LOT-INS-7712Q quarantined at St. Jude",
    trendText: "USP <1150> assessment active",
    category: "Thermosensitive Biologics",
    supportingRecordCount: 1,
  },
  {
    id: "metric-recalls",
    title: "Active Recalls (GS1)",
    value: 1,
    unit: "Class I notice",
    statusLevel: "CRITICAL",
    statusBadge: "CLASS I ACTIVE",
    subtext: "80 units awaiting quarantine at Hope Clinic",
    trendText: "2 of 3 facilities confirmed",
    category: "Critical Care",
    supportingRecordCount: 3,
  },
  {
    id: "metric-suppliers",
    title: "Supplier Disruptions",
    value: 2,
    unit: "partners at risk",
    statusLevel: "WARNING",
    statusBadge: "LEAD-TIME JITTER",
    subtext: "Apex Pharma OTIF below 85% threshold",
    trendText: "Dual-sourcing recommended",
    category: "All Categories",
    supportingRecordCount: 2,
  },
  {
    id: "metric-surge",
    title: "Demand-Surge Scenarios",
    value: "R0 = 2.4",
    unit: "SEIR projection",
    statusLevel: "WARNING",
    statusBadge: "OUTBREAK MODE",
    subtext: "Dengue surge buffer breach in 8.5 days",
    trendText: "Preposition plan formulated",
    category: "IV Infusions & Critical Care",
    supportingRecordCount: 2,
  },
  {
    id: "metric-approvals",
    title: "Pending Approvals",
    value: 5,
    unit: "requests",
    statusLevel: "WARNING",
    statusBadge: "ACTION REQUIRED",
    subtext: "2 POs >$50k require cryptographic step-up",
    trendText: "Total value: $107,600 USD",
    category: "Procurement & Transfers",
    supportingRecordCount: 5,
  },
  {
    id: "metric-deliveries",
    title: "Delivery Exceptions",
    value: 2,
    unit: "in-transit delayed",
    statusLevel: "WARNING",
    statusBadge: "ETA DELAYED",
    subtext: "Shipment SHP-2026-0813 delayed (+3.5h)",
    trendText: "Thermal corridor safe (18.2°C)",
    category: "Logistics",
    supportingRecordCount: 2,
  },
  {
    id: "metric-agents",
    title: "Agent Task Activity",
    value: 5,
    unit: "specialists live",
    statusLevel: "OPTIMAL",
    statusBadge: "LANGGRAPH ACTIVE",
    subtext: "1,608 tools executed today · RAG verified",
    trendText: "100% checkpointer intact",
    category: "Agent Services",
    supportingRecordCount: 12,
  },
];

export const MOCK_FILTER_FACILITIES = [
  { id: "ALL", name: "All Authorized Facilities (Network-Wide)" },
  { id: "fac-st-jude", name: "St. Jude Referral Hospital" },
  { id: "fac-central-depot", name: "Central Pharmaceutical Depot" },
  { id: "fac-hope-clinic", name: "Hope District Hospital" },
  { id: "fac-north-clinic", name: "North Gateway Community Clinic" },
];

export const MOCK_FILTER_CATEGORIES = [
  { id: "ALL", name: "All Categories" },
  { id: "essential", name: "Essential Medicines (WHO NEML)" },
  { id: "biologics", name: "Thermosensitive Biologics" },
  { id: "antibiotics", name: "Antibiotics & Anti-Infectives" },
  { id: "critical-care", name: "Critical Care & Emergency" },
  { id: "infusions", name: "IV Infusions & Electrolytes" },
];

export const MOCK_FILTER_SUPPLIERS = [
  { id: "ALL", name: "All Accredited Suppliers" },
  { id: "sup-novartis", name: "Novartis International AG" },
  { id: "sup-cipla", name: "Cipla Medpro" },
  { id: "sup-apex", name: "Apex Pharma Logistics" },
  { id: "sup-monopoly-specialty", name: "Vanguard Rare Diseases Ltd" },
];

export interface SupportingRecordItem {
  id: string;
  metricId: string;
  referenceCode: string;
  headline: string;
  facilityName: string;
  category: string;
  severity: "OPTIMAL" | "WARNING" | "CRITICAL";
  timestampUtc: string;
  metadata: Record<string, string | number | boolean>;
}

export const MOCK_SUPPORTING_RECORDS: SupportingRecordItem[] = [
  // Stockout risks
  {
    id: "sr-stockout-01",
    metricId: "metric-stockout",
    referenceCode: "MED-INS-001",
    headline: "Insulin Regular 100 IU/mL buffer breach in 12 days",
    facilityName: "St. Jude Referral Hospital",
    category: "Essential Medicines",
    severity: "CRITICAL",
    timestampUtc: "2026-11-03T16:00:00Z",
    metadata: { onHand: 350, dailyRunRate: 28, breachDate: "2026-11-16" },
  },
  {
    id: "sr-stockout-02",
    metricId: "metric-stockout",
    referenceCode: "MED-OXY-10",
    headline: "Oxytocin 10 IU/mL Ampoules buffer breach in 10 days",
    facilityName: "St. Jude Referral Hospital",
    category: "Critical Care",
    severity: "CRITICAL",
    timestampUtc: "2026-11-03T16:00:00Z",
    metadata: { onHand: 220, dailyRunRate: 22, breachDate: "2026-11-14" },
  },
  // Expiry
  {
    id: "sr-exp-01",
    metricId: "metric-expiry",
    referenceCode: "LOT-OX-2024A",
    headline: "Oxytocin 10 IU/mL expires in 21 days (90 units)",
    facilityName: "St. Jude Referral Hospital",
    category: "Thermosensitive Biologics",
    severity: "WARNING",
    timestampUtc: "2026-11-03T12:00:00Z",
    metadata: { batchNumber: "LOT-OX-2024A", units: 90, daysLeft: 21, financialRiskUsd: 1450 },
  },
  // Cold Chain
  {
    id: "sr-cc-01",
    metricId: "metric-cold-chain",
    referenceCode: "INC-CC-2026-081",
    headline: "Temperature excursion 9.4°C on Insulin Regular",
    facilityName: "St. Jude Referral Hospital",
    category: "Thermosensitive Biologics",
    severity: "CRITICAL",
    timestampUtc: "2026-11-03T14:00:00Z",
    metadata: { batchNumber: "LOT-INS-7712Q", mktCelsius: 7.2, status: "QUARANTINED" },
  },
  // Recalls
  {
    id: "sr-rec-01",
    metricId: "metric-recalls",
    referenceCode: "REC-2026-08",
    headline: "Class I Recall: Heparin Sodium 5,000 IU/mL",
    facilityName: "Hope District Hospital",
    category: "Critical Care",
    severity: "CRITICAL",
    timestampUtc: "2026-11-02T08:00:00Z",
    metadata: { batchNumber: "LOT-HEP-2026-X", unquarantinedUnits: 80, containment: "PENDING_ACK" },
  },
  // Approvals
  {
    id: "sr-app-01",
    metricId: "metric-approvals",
    referenceCode: "PO-2026-0089",
    headline: "Purchase Order $64,500 requires Dual-Signature Step-Up",
    facilityName: "St. Jude Referral Hospital",
    category: "Procurement & Transfers",
    severity: "WARNING",
    timestampUtc: "2026-11-03T11:15:00Z",
    metadata: { supplierName: "Novartis International AG", amountUsd: 64500, requiresStepUp: true },
  },
];

