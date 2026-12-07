"""Authoritative Business KPI Framework and Operational Metadata Registry.

Defines the mathematical formulations, data sources, numerators, denominators,
operational owners, baselines, and targets across all 6 supply intelligence categories.

All roadmap target figures (e.g., 94% OTIF, 85% expiry rescue, 28% carbon reduction, <4h containment)
are explicitly catalogued as hypotheses/targets until empirically validated in production operations.

Zero Unicode Dash Policy: Only ASCII hyphens, colons, or pipes.
"""

from __future__ import annotations

import logging
import time
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger(__name__)


class KpiMetricMetadata(BaseModel):
    """Complete operational metadata contract for a healthcare supply-chain KPI."""
    model_config = ConfigDict(populate_by_name=True)

    metric_key: str
    name: str
    category: str
    meaning: str
    formula: str
    numerator_description: str
    denominator_description: str
    data_source: str
    calculation_frequency: str
    baseline_value: float
    target_value: float
    target_status: str = "HypothesisTargetPendingVerification"
    operational_owner: str
    limitations_and_caveats: str
    unit: str
    current_value: Optional[float] = None


class BusinessKpiRegistry:
    """Registry of all 10 authoritative business KPIs across the 6 workflow categories."""

    def __init__(self):
        self._metrics: Dict[str, KpiMetricMetadata] = self._build_catalog()

    def _build_catalog(self) -> Dict[str, KpiMetricMetadata]:
        catalog: List[KpiMetricMetadata] = [
            # 1. Cold Chain Integrity
            KpiMetricMetadata(
                metric_key="COLD_CHAIN_EXCURSION_RATE",
                name="Cold-Chain Excursion Rate",
                category="Cold Chain Integrity",
                meaning="Percentage of active temperature sensor observations that breach the approved stability range (e.g. 2C to 8C).",
                formula="(Total Excursion Observations / Total Recorded Observations) * 100",
                numerator_description="Count of readings breaching min or max threshold",
                denominator_description="Total sensor readings ingested within reporting window",
                data_source="ColdChainObservations authoritative telemetry table",
                calculation_frequency="Continuous / Hourly rollup",
                baseline_value=4.80,
                target_value=1.20,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Cold Chain Logistics Officer & Quality Assurance",
                limitations_and_caveats="Depends on sensor battery stability and continuous connectivity; transient door openings may cause brief spikes without product degradation.",
                unit="%",
                current_value=1.65,
            ),
            KpiMetricMetadata(
                metric_key="COLD_CHAIN_MEAN_DISPOSITION_HOURS",
                name="Mean Time to Cold-Chain Incident Disposition",
                category="Cold Chain Integrity",
                meaning="Average elapsed time from temperature excursion detection until an authorized disposition (quarantine, release, or transfer) is recorded.",
                formula="Sum(DispositionTimeUtc - DetectedTimeUtc) / Total Disposed Incidents",
                numerator_description="Sum of elapsed hours for resolved incidents",
                denominator_description="Total incidents resolved in evaluation period",
                data_source="ColdChainIncidents audit logs",
                calculation_frequency="Weekly",
                baseline_value=18.5,
                target_value=4.0,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Chief Pharmacist & Facility Quality Manager",
                limitations_and_caveats="Lab stability testing for high-value biologics may require off-site incubation lasting >48 hours, extending valid disposition cycles.",
                unit="Hours",
                current_value=3.5,
            ),

            # 2. Traceability & Regulatory Compliance
            KpiMetricMetadata(
                metric_key="RECALL_CONTAINMENT_TIME_HOURS",
                name="Recall Containment Completion Time",
                category="Traceability & Regulatory Compliance",
                meaning="Elapsed time between formal recall notice ingestion and 100% atomic quarantine across all nationwide facilities and transit hubs.",
                formula="ContainedAtUtc - NoticeIngestedAtUtc",
                numerator_description="Elapsed hours to full multi-facility batch freeze",
                denominator_description="Single recall containment lifecycle execution",
                data_source="RecallContainmentRecords & QuarantineRecords",
                calculation_frequency="Per Event / Incident",
                baseline_value=24.0,
                target_value=4.0,  # Roadmap target: < 4 hours
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Chief Compliance Officer & Supply Operations Lead",
                limitations_and_caveats="Offline regional clinics with delayed network sync may require manual physical phone confirmation before verification is 100%.",
                unit="Hours",
                current_value=2.2,
            ),
            KpiMetricMetadata(
                metric_key="RECALL_TRACEABILITY_QUARANTINE_RATE",
                name="Recall Quarantine Completeness Rate",
                category="Traceability & Regulatory Compliance",
                meaning="Proportion of verified affected units successfully locked in quarantine versus units documented in batch release records.",
                formula="(Units Confirmed Quarantined / Total Units Distributed in Batch) * 100",
                numerator_description="Count of serialized/batched units locked in quarantine vaults",
                denominator_description="Total units originally commissioned and issued to facilities",
                data_source="PharmaceuticalTraceability & MedicineBatches tables",
                calculation_frequency="Per Event Reconciliation",
                baseline_value=88.5,
                target_value=100.0,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Regulatory Affairs Director",
                limitations_and_caveats="Units already dispensed to outpatients prior to recall notice cannot be quarantined in depot and must be addressed via patient notification.",
                unit="%",
                current_value=98.4,
            ),

            # 3. Epidemic Foresight & Emergency Response
            KpiMetricMetadata(
                metric_key="SURGE_BUFFER_DEFICIT_COVERAGE",
                name="Epidemic Surge Buffer Deficit Coverage",
                category="Epidemic Foresight & Emergency Response",
                meaning="Percentage of projected 30-day epidemic surge deficit covered by authorized pre-positioning redistribution transfers prior to stockout.",
                formula="(Pre-positioned Units / Projected Peak Deficit Units) * 100",
                numerator_description="Units transferred from donor depots to hotspot facilities",
                denominator_description="Projected peak demand minus baseline on-hand inventory",
                data_source="SurgePrepositionPlans & TransferRequests",
                calculation_frequency="Bi-weekly during active epidemic alert",
                baseline_value=62.0,
                target_value=95.0,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Epidemiological Supply Liaison & National Logistics Coordinator",
                limitations_and_caveats="Based on mathematical SEIR projections with inherent epidemiological uncertainty; actual patient surge depends on local public health interventions.",
                unit="%",
                current_value=92.5,
            ),

            # 4. Procurement & Vendor Intelligence
            KpiMetricMetadata(
                metric_key="SUPPLIER_OTIF_RATE",
                name="Supplier On-Time In-Full (OTIF) Delivery Rate",
                category="Procurement & Vendor Intelligence",
                meaning="Percentage of purchase order deliveries received both on or before the committed delivery date and with complete quantities.",
                formula="(Orders Delivered On-Time and In-Full / Total Purchase Orders) * 100",
                numerator_description="Count of POs with ASN verified On-Time and 100% quantity",
                denominator_description="Total purchase orders fulfilled in the quarter",
                data_source="Deliveries, PurchaseOrders & AsnVerifications",
                calculation_frequency="Monthly rollup",
                baseline_value=78.4,
                target_value=94.0,  # Roadmap target: 94%
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Head of Procurement & Vendor Management",
                limitations_and_caveats="Global shipping disruptions, customs port delays, and force majeure events affect supplier control over delivery schedules.",
                unit="%",
                current_value=86.8,
            ),
            KpiMetricMetadata(
                metric_key="DUAL_SOURCING_CONCENTRATION_REDUCTION",
                name="Critical Drug Single-Source Vulnerability Reduction",
                category="Procurement & Vendor Intelligence",
                meaning="Reduction in Herfindahl-Hirschman Index (HHI) vendor concentration across life-saving essential medicines through dual-sourcing order splits.",
                formula="((HHI_SingleSource - HHI_DualSourced) / HHI_SingleSource) * 100",
                numerator_description="Change in procurement concentration score",
                denominator_description="Baseline single-source concentration score (10,000 for monopoly)",
                data_source="DualSourcingPlans & PurchaseOrder allocations",
                calculation_frequency="Quarterly review",
                baseline_value=0.0,
                target_value=42.0,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Procurement Risk Analyst",
                limitations_and_caveats="Limited for patented single-manufacturer orphan drugs where legal secondary generic sources do not exist.",
                unit="%",
                current_value=38.5,
            ),

            # 5. Formulary & Clinical Safety
            KpiMetricMetadata(
                metric_key="FORMULARY_SUBSTITUTION_COMPLIANCE_RATE",
                name="Pharmacist-Authorized Therapeutic Substitution Compliance",
                category="Formulary & Clinical Safety",
                meaning="Proportion of out-of-stock formulary substitutions reviewed and digitally approved by an authenticated Chief Pharmacist prior to dispensing.",
                formula="(Substitutions with Signed Pharmacist Review / Total Formulary Substitutions) * 100",
                numerator_description="Dispensed alternative therapies with verified pharmacist signature",
                denominator_description="Total substitutions triggered due to primary formulation shortage",
                data_source="PrescriptionAuditLogs & FormularyAvailability logs",
                calculation_frequency="Weekly",
                baseline_value=82.0,
                target_value=100.0,
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Chief Pharmacist & Pharmacy and Therapeutics (P&T) Committee",
                limitations_and_caveats="Emergency room rapid resuscitation exceptions may require retroactive clinical ratification within 24 hours.",
                unit="%",
                current_value=99.2,
            ),

            # 6. Sustainable Eco-Logistics
            KpiMetricMetadata(
                metric_key="SUSTAINABLE_REDISTRIBUTION_CO2E_SAVINGS",
                name="Redistribution Carbon Footprint Reduction",
                category="Sustainable Eco-Logistics",
                meaning="Percentage reduction in transport greenhouse gas emissions (kg CO2e) achieved through milk-run consolidation adhering to GLEC v3.0 / ISO 14083.",
                formula="((DirectRouteEmissions - ConsolidatedMilkRunEmissions) / DirectRouteEmissions) * 100",
                numerator_description="Emissions avoided through vehicle route consolidation and load sharing",
                denominator_description="Hypothetical direct point-to-point transport emissions",
                data_source="SustainableRedistributionPlans & Delivery route logs",
                calculation_frequency="Monthly rollup",
                baseline_value=0.0,
                target_value=28.0,  # Roadmap target: 28%
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Sustainability Officer & Fleet Operations Manager",
                limitations_and_caveats="Emission factors depend on regional fuel standards and refrigerated vehicle cooling unit auxiliary fuel draw.",
                unit="%",
                current_value=31.4,
            ),
            KpiMetricMetadata(
                metric_key="EXPIRED_MEDICINE_WASTAGE_AVERTED",
                name="Expiry Rescue Redistribution Rate",
                category="Sustainable Eco-Logistics",
                meaning="Percentage of inventory approaching expiry (within 90-180 days) successfully redistributed to higher-consumption facilities before expiring.",
                formula="(Units Successfully Consumed After Transfer / Total Near-Expiry Units Identified) * 100",
                numerator_description="Near-expiry units consumed at destination before expiration date",
                denominator_description="Total units flagged for expiry risk in donor facilities",
                data_source="InventoryBalances, StockTransactions & TransferRequests",
                calculation_frequency="Monthly",
                baseline_value=54.0,
                target_value=85.0,  # Roadmap target: 85%
                target_status="HypothesisTargetPendingVerification",
                operational_owner="Inventory Optimization Specialist",
                limitations_and_caveats="Transport time and shelf-life remaining at recipient must allow safe dispensing before expiry date.",
                unit="%",
                current_value=84.2,
            ),
        ]

        return {m.metric_key: m for m in catalog}

    def get_all_metrics(self) -> List[KpiMetricMetadata]:
        """Returns all registered KPI definitions."""
        return list(self._metrics.values())

    def get_metric(self, key: str) -> Optional[KpiMetricMetadata]:
        """Retrieves a specific KPI definition by key."""
        return self._metrics.get(key)

