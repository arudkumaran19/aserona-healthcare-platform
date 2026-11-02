"""Aserona Specialist Tools Catalogue.

Provides deterministic mathematical models, cold-chain kinetic evaluators,
reverse-logistics containment manifests, and sustainability calculators.
"""

from aserona_agents.tools.cold_chain_tools import (
    ColdChainExcursionAnalysis,
    ThermalReadingSummary,
    calculate_mean_kinetic_temperature,
    evaluate_thermal_excursion,
    summarize_thermal_telemetry,
)
from aserona_agents.tools.epidemic_tools import (
    EpidemicSurgeProjection,
    PrepositioningTransferProposal,
    formulate_surge_prepositioning_plan,
    project_epidemic_surge_demand,
)
from aserona_agents.tools.formulary_tools import (
    FormularySearchResponse,
    GenericEquivalentCandidate,
    calculate_dosage_form_conversion,
    lookup_generic_equivalents,
)
from aserona_agents.tools.recall_tools import (
    FacilityLotExposure,
    RecallContainmentResult,
    ReverseLogisticsLeg,
    analyze_recall_blast_radius,
    formulate_reverse_logistics_manifest,
)
from aserona_agents.tools.sustainability_tools import (
    CarbonFootprintResult,
    ConsolidatedMilkRunLeg,
    calculate_transport_carbon_emissions,
    optimize_route_milk_run,
)

__all__ = [
    # Cold chain tools
    "calculate_mean_kinetic_temperature",
    "summarize_thermal_telemetry",
    "evaluate_thermal_excursion",
    "ColdChainExcursionAnalysis",
    "ThermalReadingSummary",
    # Recall tools
    "analyze_recall_blast_radius",
    "formulate_reverse_logistics_manifest",
    "RecallContainmentResult",
    "FacilityLotExposure",
    "ReverseLogisticsLeg",
    # Formulary tools
    "lookup_generic_equivalents",
    "calculate_dosage_form_conversion",
    "GenericEquivalentCandidate",
    "FormularySearchResponse",
    # Epidemic tools
    "project_epidemic_surge_demand",
    "formulate_surge_prepositioning_plan",
    "EpidemicSurgeProjection",
    "PrepositioningTransferProposal",
    # Sustainability tools
    "calculate_transport_carbon_emissions",
    "optimize_route_milk_run",
    "CarbonFootprintResult",
    "ConsolidatedMilkRunLeg",
]

