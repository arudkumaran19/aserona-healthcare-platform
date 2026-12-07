"""Aserona Agent Capability Registry.

Central registry governing capability discovery, execution boundaries,
read-only vs state-changing segregation, and operational status gating.
"""

from __future__ import annotations

import logging
from typing import Dict, List, Optional

from aserona_agents.models.error_models import (
    CapabilityNotFoundError,
    CapabilityNotOperationalError,
    ReadOnlyBreachError,
)
from aserona_agents.registry.capability_models import (
    CapabilityClassification,
    CapabilityDefinition,
    CapabilityRiskTier,
    CapabilityStatus,
)

logger = logging.getLogger(__name__)


class CapabilityRegistry:
    """In-memory, validated capability registry for the Aserona Multi-Agent System."""

    def __init__(self) -> None:
        self._capabilities: Dict[str, CapabilityDefinition] = {}
        self._register_audited_capabilities()

    def register(self, capability: CapabilityDefinition) -> None:
        """Register a new capability, preventing duplicate identifiers."""
        if not capability.id or not capability.id.strip():
            raise ValueError("Capability identifier cannot be empty.")
        if capability.id in self._capabilities:
            raise ValueError(f"Duplicate capability identifier: '{capability.id}' is already registered.")

        self._capabilities[capability.id] = capability
        logger.debug("Registered capability: id='%s', status='%s'", capability.id, capability.status.value)

    def get(self, capability_id: str) -> CapabilityDefinition:
        """Retrieve capability by ID, raising CapabilityNotFoundError if absent."""
        if capability_id not in self._capabilities:
            raise CapabilityNotFoundError(capability_id)
        return self._capabilities[capability_id]

    def has(self, capability_id: str) -> bool:
        """Check if capability ID is registered."""
        return capability_id in self._capabilities

    def is_operational(self, capability_id: str) -> bool:
        """Check whether capability exists and has OPERATIONAL status."""
        if not self.has(capability_id):
            return False
        return self._capabilities[capability_id].is_operational()

    def list_all(self) -> List[CapabilityDefinition]:
        """Return all registered capabilities."""
        return list(self._capabilities.values())

    def list_operational(self) -> List[CapabilityDefinition]:
        """Return only capabilities that are fully operational."""
        return [c for c in self._capabilities.values() if c.is_operational()]

    def list_by_intent(self, intent: str) -> List[CapabilityDefinition]:
        """Find operational capabilities supporting the specified intent."""
        return [
            c for c in self._capabilities.values()
            if c.is_operational() and intent in c.supported_intents
        ]

    def validate_capability_execution(
        self,
        capability_id: str,
        is_write_operation: bool = False,
        correlation_id: Optional[str] = None,
    ) -> CapabilityDefinition:
        """Enforces that the capability exists, is OPERATIONAL, and respects read-only boundaries."""
        cap = self.get(capability_id)

        if not cap.is_operational():
            logger.warning(
                "Attempted execution of non-operational capability: id='%s', status='%s'",
                cap.id,
                cap.status.value,
            )
            raise CapabilityNotOperationalError(cap.id, cap.status.value, correlation_id=correlation_id)

        if is_write_operation and cap.classification == CapabilityClassification.READ_ONLY:
            logger.warning(
                "Read-only capability boundary breach: id='%s' cannot perform write operations",
                cap.id,
            )
            raise ReadOnlyBreachError(cap.id, "write_operation", correlation_id=correlation_id)

        return cap

    def _register_audited_capabilities(self) -> None:
        """Initializes the platform capabilities evaluated during Phase 1 through Package 06."""

        # 1. Inventory & Stock Queries
        self.register(
            CapabilityDefinition(
                id="inventory.stock_query",
                name="Inventory & Stock Query",
                description="Query current stock balances, batch lots, and usable reserves across facilities.",
                owner="InventoryAgent",
                supported_intents=["InventoryAudit", "CatalogueQuery"],
                required_fields=["facility_id"],
                required_permissions=["StoreOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/InventoryController"],
                timeout_seconds=15.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 2. Demand & Shortage Analysis
        self.register(
            CapabilityDefinition(
                id="demand.shortage_analysis",
                name="Demand & Shortage Analysis",
                description="Calculate consumption velocity, forecast horizon deficits, and estimate stockout dates.",
                owner="DemandShortageAgent",
                supported_intents=["DemandForecast", "ShortageAnalysis", "ShortageResolution"],
                required_fields=["facility_id", "medicine_id"],
                required_permissions=["StoreOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/DemandController"],
                timeout_seconds=30.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 3. Redistribution Planning
        self.register(
            CapabilityDefinition(
                id="redistribution.planning",
                name="Inter-Facility Redistribution Planning",
                description="Identify candidate donor facilities with surplus stock and propose optimal redistribution transfers.",
                owner="RedistributionAgent",
                supported_intents=["StockRedistribution", "ShortageResolution"],
                required_fields=["destination_facility_id", "medicine_id", "requested_quantity"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.STATE_CHANGING,
                risk_tier=CapabilityRiskTier.HIGH_TRANSFER_PROPOSAL,
                dependencies=["Aserona.Api/CandidateFacilityService", "Aserona.Api/RoutingService"],
                timeout_seconds=45.0,
                max_retries=1,
                requires_approval=True,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 4. Procurement & Policy Validation
        self.register(
            CapabilityDefinition(
                id="procurement.policy_validation",
                name="Procurement & Policy Validation",
                description="Validate proposed purchase orders and stock transfers against facility budgets, quotas, and emergency policies.",
                owner="ProcurementValidationAgent",
                supported_intents=["AutonomousProcurement", "ShortageResolution"],
                required_fields=["medicine_id", "quantity"],
                required_permissions=["SupplierOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/ValidationController"],
                timeout_seconds=20.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 5. Expiry & Waste Prevention
        self.register(
            CapabilityDefinition(
                id="inventory.expiry_prevention",
                name="Expiry & Waste Prevention",
                description="Monitor batch shelf-life horizons, enforce FEFO distribution ranking, and alert on at-risk stock.",
                owner="InventoryAgent",
                supported_intents=["ExpiryAudit", "InventoryAudit"],
                required_fields=["facility_id"],
                required_permissions=["StoreOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/MedicineBatchesController"],
                timeout_seconds=20.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 6. Supplier Risk & Performance (Operational in Phase 4)
        self.register(
            CapabilityDefinition(
                id="procurement.supplier_risk",
                name="Supplier Risk & Performance Analysis",
                description="Compute historical supplier on-time delivery rates, quality compliance scores, and vendor risk matrix.",
                owner="ProcurementService",
                supported_intents=["AutonomousProcurement", "SupplierRiskAnalysis"],
                required_fields=["supplier_id"],
                required_permissions=["SupplierOfficer", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/SupplierController"],
                timeout_seconds=25.0,
                max_retries=1,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 7. Logistics & Route Optimization (Operational in Phase 4)
        self.register(
            CapabilityDefinition(
                id="logistics.route_optimization",
                name="Multi-Stop Logistics & Route Optimization",
                description="Multi-stop vehicle routing, coordinate feasibility checks, and capacity scheduling for inter-facility redistribution.",
                owner="RoutingService",
                supported_intents=["StockRedistribution", "RouteOptimization"],
                required_fields=["origin_coordinates", "destination_coordinates"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["OpenRouteService", "DeterministicHaversine"],
                timeout_seconds=30.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 8. Supply Chain Intelligence
        self.register(
            CapabilityDefinition(
                id="intelligence.forecast_calibration",
                name="Supply Chain Forecast Calibration",
                description="Automated Brier score calibration comparing stockout forecasts against actual consumption to derive agent reliability R_agent.",
                owner="ForecastCalibrationService",
                supported_intents=["DemandForecast"],
                required_fields=["facility_id", "medicine_id"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/ForecastCalibrationService"],
                timeout_seconds=20.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 9. Security & Audit Monitoring
        self.register(
            CapabilityDefinition(
                id="security.audit_monitoring",
                name="Security & Audit Trail Monitoring",
                description="Immutable audit logging of clinical movements, dual-signature segregation of duties, and security screening.",
                owner="AuditService",
                supported_intents=["AuditTrailQuery"],
                required_fields=["resource_type"],
                required_permissions=["Admin", "FacilityManager"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/AuditService"],
                timeout_seconds=15.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 10. Delivery Tracking
        self.register(
            CapabilityDefinition(
                id="delivery.tracking",
                name="Real-time Delivery Tracking",
                description="Live GPS coordinates streaming, route waypoint tracking, and 14-stage transfer state machine management.",
                owner="TransferService",
                supported_intents=["DeliveryTracking"],
                required_fields=["transfer_id"],
                required_permissions=["StoreOfficer", "FacilityManager", "FieldOfficer", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/TransferHub"],
                timeout_seconds=15.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 11. Natural Language Querying
        self.register(
            CapabilityDefinition(
                id="nlp.coordinator_query",
                name="Conversational Coordinator Querying",
                description="Natural-language intent classification, context extraction, and specialist routing.",
                owner="CoordinatorAgent",
                supported_intents=["InventoryAudit", "ShortageResolution", "CatalogueQuery", "DemandForecast"],
                required_fields=["message"],
                required_permissions=["StoreOfficer", "FacilityManager", "SupplierOfficer", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["LLMProvider"],
                timeout_seconds=30.0,
                max_retries=1,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 12. Reporting & Insights (Partially Implemented in Phase 1)
        self.register(
            CapabilityDefinition(
                id="reporting.insights",
                name="Executive Reporting & Export Engine",
                description="Tabular report generation (CSV, PDF) and scheduled periodic supply digests.",
                owner="ReportingService",
                supported_intents=["ReportGeneration"],
                required_fields=["report_type"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["Aserona.Api/ReportsController"],
                timeout_seconds=60.0,
                max_retries=1,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 13. Adaptive Boundary Handling
        self.register(
            CapabilityDefinition(
                id="safety.boundary_handling",
                name="Adaptive Boundary & Non-Clinical Refusal Gate",
                description="Fail-closed enforcement preventing clinical prescribing/diagnosing and prompt injection attacks.",
                owner="InputGuard",
                supported_intents=["All"],
                required_fields=["user_prompt"],
                required_permissions=["Public"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
                dependencies=["InputGuard"],
                timeout_seconds=5.0,
                max_retries=0,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 14. Cold-Chain Compliance Assessment
        self.register(
            CapabilityDefinition(
                id="specialist.cold_chain_compliance",
                name="Cold-Chain Compliance & Excursion Assessment",
                description="Evaluate temperature sensor series, calculate Mean Kinetic Temperature (MKT), and determine priority-burn or quarantine disposition.",
                owner="ColdChainComplianceAgent",
                supported_intents=["ColdChainAssessment", "ThermalExcursion"],
                required_fields=["medicine_id", "temperature_readings"],
                required_permissions=["StoreOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/InventoryController", "Aserona.Api/ColdChainService"],
                timeout_seconds=30.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 15. Epidemic Surge Foresight
        self.register(
            CapabilityDefinition(
                id="specialist.epidemic_surge",
                name="Epidemic Surge Demand Foresight",
                description="SEIR-informed surge projections, R0 transmission velocity analysis, and 14-day proactive safety buffer pre-positioning.",
                owner="EpidemicForesightAgent",
                supported_intents=["EpidemicSurge", "SurgeDemandForecast"],
                required_fields=["region", "disease_indicator"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/SurveillanceService"],
                timeout_seconds=45.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 16. Product Recall Containment
        self.register(
            CapabilityDefinition(
                id="specialist.recall_containment",
                name="Serialized Product Recall & Quarantine Containment",
                description="21 CFR Part 11 compliant instant lot-freezing, reverse logistics, and GTIN-14 blast radius quarantine.",
                owner="RecallContainmentAgent",
                supported_intents=["ProductRecall", "BatchQuarantine"],
                required_fields=["batch_lot", "recall_class"],
                required_permissions=["Admin"],
                classification=CapabilityClassification.STATE_CHANGING,
                risk_tier=CapabilityRiskTier.CRITICAL_PROCUREMENT_COMMITMENT,
                requires_approval=True,
                dependencies=["Aserona.Api/RecallService"],
                timeout_seconds=60.0,
                max_retries=1,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 17. Supplier Risk Intelligence
        self.register(
            CapabilityDefinition(
                id="specialist.supplier_risk_intelligence",
                name="Dual-Source Supplier Risk Intelligence",
                description="Evaluate supplier OTIF performance, financial solvency, and dynamic dual-sourcing allocation recommendations.",
                owner="SupplierRiskIntelligenceAgent",
                supported_intents=["SupplierRiskAnalysis", "DualSourcing"],
                required_fields=["supplier_id", "medicine_id"],
                required_permissions=["SupplierOfficer", "FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/SupplierRiskService"],
                timeout_seconds=30.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 18. Formulary Logistics & Therapeutic Substitution
        self.register(
            CapabilityDefinition(
                id="specialist.formulary_logistics",
                name="Formulary Equivalence & Therapeutic Substitution",
                description="WHO Model List of Essential Medicines (NEML) therapeutic equivalence analysis, ATC level 4 matching, and dosage form conversion.",
                owner="FormularyLogisticsAgent",
                supported_intents=["FormularySubstitution", "TherapeuticEquivalence"],
                required_fields=["medicine_id", "shortage_quantity"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/FormularyService"],
                timeout_seconds=25.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )

        # 19. Eco-Logistics Sustainable Redistribution
        self.register(
            CapabilityDefinition(
                id="specialist.eco_logistics",
                name="Eco-Logistics Sustainable Redistribution Planning",
                description="GLEC v3.0 / ISO 14083 carbon footprint evaluation, consolidated milk-run optimization, and green logistics routing.",
                owner="EcoLogisticsAgent",
                supported_intents=["EcoRedistribution", "CarbonOptimization"],
                required_fields=["origin_facility_id", "destination_facility_id", "medicine_id"],
                required_permissions=["FacilityManager", "Admin"],
                classification=CapabilityClassification.READ_ONLY,
                risk_tier=CapabilityRiskTier.MODERATE_ANALYTICAL,
                dependencies=["Aserona.Api/RoutingService", "GLECFramework"],
                timeout_seconds=30.0,
                max_retries=2,
                status=CapabilityStatus.OPERATIONAL,
                version="1.0.0",
            )
        )


_registry: Optional[CapabilityRegistry] = None


def get_capability_registry() -> CapabilityRegistry:
    """Return the global CapabilityRegistry singleton."""
    global _registry
    if _registry is None:
        _registry = CapabilityRegistry()
    return _registry
