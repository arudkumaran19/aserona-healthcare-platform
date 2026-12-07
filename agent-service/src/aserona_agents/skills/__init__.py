"""Aserona Reusable Mathematical Skills Library.

Houses validated operations research, epidemiological, thermodynamic,
cryptographic, and sustainability mathematical routines.
"""

from aserona_agents.skills.skill_mkt_arrhenius import (
    calculate_mkt,
    evaluate_product_arrhenius_stability,
    ProductStorageProfile,
    ArrheniusDegradationAssessment,
    TemperatureTelemetryPoint,
)
from aserona_agents.skills.skill_meio_buffer import (
    optimize_multi_echelon_buffers,
    calculate_lead_time_demand_std,
    FacilityDemandProfile,
    MeioOptimizationRequest,
    MeioOptimizationResult,
    FacilitySafetyStockAllocation,
)
from aserona_agents.skills.skill_epcis_merkle_audit import (
    build_epcis_merkle_tree,
    generate_merkle_proof,
    verify_merkle_proof,
    verify_epcis_event_stream_integrity,
    calculate_epcis_event_hash,
    MerkleProof,
    MerkleTreeResult,
    EpcisEventIntegrityReport,
)
from aserona_agents.skills.skill_sir_surge_projection import (
    simulate_seir_trajectory,
    compare_surge_scenarios,
    SeirParameters,
    SurveillanceSignal,
    SurgeScenarioResult,
    EpidemicScenarioComparison,
)
from aserona_agents.skills.skill_lead_time_monte_carlo import (
    simulate_lead_time_distribution,
    MonteCarloSimulationConfig,
    MonteCarloLeadTimeResult,
    MonteCarloQuantiles,
)
from aserona_agents.skills.skill_carbon_freight_accounting import (
    calculate_freight_carbon_iso14083,
    FreightCalculationInput,
    CarbonFreightResult,
)

__all__ = [
    # MKT and Arrhenius
    "calculate_mkt",
    "evaluate_product_arrhenius_stability",
    "ProductStorageProfile",
    "ArrheniusDegradationAssessment",
    "TemperatureTelemetryPoint",
    # MEIO Buffer Allocation
    "optimize_multi_echelon_buffers",
    "calculate_lead_time_demand_std",
    "FacilityDemandProfile",
    "MeioOptimizationRequest",
    "MeioOptimizationResult",
    "FacilitySafetyStockAllocation",
    # EPCIS Merkle Audit
    "build_epcis_merkle_tree",
    "generate_merkle_proof",
    "verify_merkle_proof",
    "verify_epcis_event_stream_integrity",
    "calculate_epcis_event_hash",
    "MerkleProof",
    "MerkleTreeResult",
    "EpcisEventIntegrityReport",
    # SIR / SEIR Surge Projection
    "simulate_seir_trajectory",
    "compare_surge_scenarios",
    "SeirParameters",
    "SurveillanceSignal",
    "SurgeScenarioResult",
    "EpidemicScenarioComparison",
    # Lead-Time Monte Carlo
    "simulate_lead_time_distribution",
    "MonteCarloSimulationConfig",
    "MonteCarloLeadTimeResult",
    "MonteCarloQuantiles",
    # Carbon Freight Accounting
    "calculate_freight_carbon_iso14083",
    "FreightCalculationInput",
    "CarbonFreightResult",
]

