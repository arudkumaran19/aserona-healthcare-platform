"""Aserona Specialist Tools Catalogue.

Provides deterministic mathematical models, cold-chain kinetic evaluators,
reverse-logistics containment manifests, supplier concentration risk analyzers,
ATC formulary mapping, and GLEC v3.0 sustainability calculators.
"""

from aserona_agents.tools.cold_chain_tools import (
    ColdChainEvidenceReport,
    ColdChainExcursionAnalysis,
    ProductStorageProfile,
    TemperatureSeriesValidationResult,
    ThermalExcursionEvent,
    ThermalReadingSummary,
    calculate_mean_kinetic_temperature,
    evaluate_thermal_excursion,
    generate_cold_chain_evidence_report,
    summarize_thermal_telemetry,
    validate_temperature_series,
)
from aserona_agents.tools.epidemic_tools import (
    EpidemicSurgeProjection,
    HistoricalDemandAnalysis,
    PrepositioningTransferProposal,
    analyze_historical_demand,
    formulate_surge_prepositioning_plan,
    project_epidemic_surge_demand,
)
from aserona_agents.tools.formulary_tools import (
    AtcClassificationHierarchy,
    FormularySearchResponse,
    FormulationLogisticsComparison,
    GenericEquivalentCandidate,
    calculate_dosage_form_conversion,
    compare_formulation_logistics,
    get_atc_classification,
    lookup_generic_equivalents,
    NON_CLINICAL_DISCLAIMER,
)
from aserona_agents.tools.recall_tools import (
    BatchSerialValidationResult,
    FacilityLotExposure,
    GtinValidationResult,
    InTransitExposure,
    RecallContainmentResult,
    ReverseLogisticsLeg,
    ReverseLogisticsManifest,
    analyze_recall_blast_radius,
    formulate_reverse_logistics_manifest,
    interpret_epcis_event,
    validate_gs1_batch_and_serial,
    validate_gs1_gtin,
)
from aserona_agents.tools.supplier_risk_tools import (
    DualSourcingSplitScenario,
    OtifResult,
    PurchaseOrderFulfillmentRecord,
    SupplierConcentrationResult,
    SupplierPerformanceMetrics,
    analyze_dual_sourcing_split,
    calculate_otif,
    calculate_supplier_concentration,
    calculate_supplier_performance,
)
from aserona_agents.tools.sustainability_tools import (
    CarbonFootprintResult,
    ConsolidatedMilkRunLeg,
    TransferLegInput,
    calculate_freight_emissions_iso14083,
    calculate_transport_carbon_emissions,
    optimize_route_milk_run,
)

__all__ = [
    # Cold chain tools
    "calculate_mean_kinetic_temperature",
    "summarize_thermal_telemetry",
    "evaluate_thermal_excursion",
    "validate_temperature_series",
    "generate_cold_chain_evidence_report",
    "ColdChainExcursionAnalysis",
    "ThermalReadingSummary",
    "ColdChainEvidenceReport",
    "ThermalExcursionEvent",
    "ProductStorageProfile",
    # Recall tools
    "analyze_recall_blast_radius",
    "formulate_reverse_logistics_manifest",
    "validate_gs1_gtin",
    "validate_gs1_batch_and_serial",
    "interpret_epcis_event",
    "RecallContainmentResult",
    "FacilityLotExposure",
    "InTransitExposure",
    "ReverseLogisticsLeg",
    "ReverseLogisticsManifest",
    "GtinValidationResult",
    "BatchSerialValidationResult",
    # Formulary tools
    "lookup_generic_equivalents",
    "calculate_dosage_form_conversion",
    "get_atc_classification",
    "compare_formulation_logistics",
    "GenericEquivalentCandidate",
    "FormularySearchResponse",
    "AtcClassificationHierarchy",
    "FormulationLogisticsComparison",
    "NON_CLINICAL_DISCLAIMER",
    # Epidemic tools
    "project_epidemic_surge_demand",
    "formulate_surge_prepositioning_plan",
    "analyze_historical_demand",
    "EpidemicSurgeProjection",
    "PrepositioningTransferProposal",
    "HistoricalDemandAnalysis",
    # Supplier risk tools
    "calculate_otif",
    "calculate_supplier_concentration",
    "analyze_dual_sourcing_split",
    "calculate_supplier_performance",
    "SupplierPerformanceMetrics",
    "OtifResult",
    "SupplierConcentrationResult",
    "DualSourcingSplitScenario",
    "PurchaseOrderFulfillmentRecord",
    # Sustainability tools
    "calculate_transport_carbon_emissions",
    "optimize_route_milk_run",
    "calculate_freight_emissions_iso14083",
    "CarbonFootprintResult",
    "ConsolidatedMilkRunLeg",
    "TransferLegInput",
]
