"""Independent Mathematical Reference Tests for Domain Skills (Package 04).

Validates:
1. MKT and product-specific Arrhenius kinetics (skill_mkt_arrhenius).
2. Multi-Echelon Inventory Optimization and buffer allocation (skill_meio_buffer).
3. EPCIS 2.0 Merkle tree audit and cryptographic proof verification (skill_epcis_merkle_audit).
4. Epidemiological SEIR numerical integration (skill_sir_surge_projection).
5. Stochastic lead-time Monte Carlo simulation (skill_lead_time_monte_carlo).
6. Carbon freight accounting under GLEC v3.0 / ISO 14083 (skill_carbon_freight_accounting).
"""

from __future__ import annotations

import math
import pytest

from aserona_agents.skills.skill_mkt_arrhenius import (
    calculate_mkt,
    evaluate_product_arrhenius_stability,
    ProductStorageProfile,
    TemperatureTelemetryPoint,
    R_GAS_CONSTANT_KJ_MOL,
)
from aserona_agents.skills.skill_meio_buffer import (
    calculate_lead_time_demand_std,
    optimize_multi_echelon_buffers,
    FacilityDemandProfile,
    MeioOptimizationRequest,
)
from aserona_agents.skills.skill_epcis_merkle_audit import (
    calculate_epcis_event_hash,
    build_epcis_merkle_tree,
    generate_merkle_proof,
    verify_merkle_proof,
    verify_epcis_event_stream_integrity,
)
from aserona_agents.skills.skill_sir_surge_projection import (
    simulate_seir_trajectory,
    compare_surge_scenarios,
    SeirParameters,
    SurveillanceSignal,
)
from aserona_agents.skills.skill_lead_time_monte_carlo import (
    simulate_lead_time_distribution,
    MonteCarloSimulationConfig,
)
from aserona_agents.skills.skill_carbon_freight_accounting import (
    calculate_freight_carbon_iso14083,
    FreightCalculationInput,
)


# ==============================================================================
# 1. MKT and Arrhenius Mathematical Reference Tests
# ==============================================================================

def test_mkt_haynes_equation_reference() -> None:
    """Verify Haynes equation MKT calculation against independent hand-calculated values.

    For T1 = 20 C (293.15 K) and T2 = 30 C (303.15 K) with Ea = 83.14 kJ/mol:
    exp(-Ea / (R * T1)) = exp(-83.14 / (0.00831446 * 293.15)) = exp(-34.1123) = 1.5318e-15
    exp(-Ea / (R * T2)) = exp(-83.14 / (0.00831446 * 303.15)) = exp(-32.9873) = 4.7176e-15
    mean_exp = (1.5318e-15 + 4.7176e-15) / 2 = 3.1247e-15
    -ln(mean_exp) = 33.3998
    T_MKT_K = (83.14 / 0.00831446) / 33.3998 = 299.39 K -> 26.24 C.
    Notice arithmetic mean is 25.0 C, while MKT is 26.24 C (weights higher temps).
    """
    temps = [20.0, 30.0]
    ea = 83.14
    calculated_mkt = calculate_mkt(temps, ea)

    assert calculated_mkt > 25.0
    assert abs(calculated_mkt - 26.24) <= 0.15


def test_mkt_rejects_non_positive_activation_energy() -> None:
    """Prohibits non-positive activation energies (must be strictly positive)."""
    with pytest.raises(ValueError, match="Activation energy must be strictly positive"):
        calculate_mkt([4.0, 5.0], activation_energy_kj_mol=0.0)

    with pytest.raises(ValueError, match="Activation energy must be strictly positive"):
        calculate_mkt([4.0, 5.0], activation_energy_kj_mol=-50.0)


def test_mkt_rejects_empty_series() -> None:
    """Rejects empty temperature series."""
    with pytest.raises(ValueError, match="Cannot calculate MKT on an empty temperature series"):
        calculate_mkt([], activation_energy_kj_mol=83.14)


def test_product_storage_profile_validation() -> None:
    """Product profile validates that max_temp is strictly greater than min_temp."""
    with pytest.raises(ValueError, match="must be strictly greater than min_allowed_celsius"):
        ProductStorageProfile(
            product_code="MED-INVALID",
            product_name="Invalid Range",
            min_allowed_celsius=8.0,
            max_allowed_celsius=2.0,
            freeze_sensitive=True,
            validated_activation_energy_kj_mol=75.0,
            stability_evidence_source="ICH-Q1A-Test",
            approved_shelf_life_months=24,
        )


def test_evaluate_product_arrhenius_freezing_denaturation() -> None:
    """Detects irreversible freezing below approved freeze threshold."""
    profile = ProductStorageProfile(
        product_code="MED-INS-GLARGINE",
        product_name="Insulin Glargine",
        min_allowed_celsius=2.0,
        max_allowed_celsius=8.0,
        freeze_sensitive=True,
        freeze_threshold_celsius=0.0,
        validated_activation_energy_kj_mol=78.5,
        stability_evidence_source="EMEA/H/C/000284 Study 2021-A",
        approved_shelf_life_months=36,
    )

    readings = [
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T10:00:00Z", temperature_celsius=4.0),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T10:05:00Z", temperature_celsius=-1.5),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T10:10:00Z", temperature_celsius=-2.0),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T10:15:00Z", temperature_celsius=-1.8),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T10:20:00Z", temperature_celsius=-1.5),
    ]

    result = evaluate_product_arrhenius_stability(profile, readings, sample_interval_minutes=5)

    assert result.is_freeze_denatured is True
    assert result.requires_quarantine_escalation is True
    assert result.recommended_review_action == "RECOMMEND_QUARANTINE_INSPECTION"
    assert "freeze-denaturation" in result.calculation_assumptions[-1].lower()


# ==============================================================================
# 2. Multi-Echelon Inventory Optimization (MEIO) Tests
# ==============================================================================

def test_lead_time_demand_std_formula() -> None:
    """Verify stochastic lead-time demand variance formula: sqrt(L * sigma_D^2 + D^2 * sigma_L^2)."""
    d = 100.0   # mean daily demand
    s_d = 20.0  # std daily demand
    l = 4.0     # mean lead time days
    s_l = 1.0   # std lead time days

    # Variance = 4 * 400 + 10000 * 1 = 1600 + 10000 = 11600
    # Std = sqrt(11600) = 107.703296...
    expected = math.sqrt((4.0 * (20.0 ** 2)) + ((100.0 ** 2) * (1.0 ** 2)))
    calculated = calculate_lead_time_demand_std(d, s_d, l, s_l)
    assert abs(calculated - expected) < 1e-6


def test_meio_rejects_unmeasured_99_5_service_level() -> None:
    """Rejects promising 99.5% service level when historical observation window is insufficient."""
    fac = FacilityDemandProfile(
        facility_id="fac-colombo-1",
        facility_name="Colombo Base",
        mean_daily_demand=50.0,
        std_daily_demand=25.0,  # CoV = 0.5
        replenishment_lead_time_days=3.0,
        lead_time_std_days=0.5,
        sample_size_days=20,     # Insufficient sample: < 90 days required for 99.5%
        current_stock_on_hand=300,
    )

    req = MeioOptimizationRequest(
        medicine_code="MED-AMX-500",
        target_service_level=0.995,
        central_supplier_lead_time_days=10.0,
        central_supplier_lead_time_std_days=2.0,
        central_stock_on_hand=2000,
        central_retention_buffer_ratio=0.30,
        facility_profiles=[fac],
    )

    result = optimize_multi_echelon_buffers(req)

    # Must refuse 99.5% and cap at 95.0%
    assert result.service_level_fully_supported is False
    assert result.effective_achievable_service_level == 0.95
    assert any("rejected" in note.lower() for note in result.data_adequacy_notes)


def test_meio_accepts_supported_service_level() -> None:
    """Approves 95.0% service level with adequate sample size."""
    fac = FacilityDemandProfile(
        facility_id="fac-kandy-1",
        facility_name="Kandy Regional",
        mean_daily_demand=40.0,
        std_daily_demand=10.0,
        replenishment_lead_time_days=4.0,
        lead_time_std_days=0.5,
        sample_size_days=60,
        current_stock_on_hand=250,
    )

    req = MeioOptimizationRequest(
        medicine_code="MED-PCM-500",
        target_service_level=0.95,
        central_supplier_lead_time_days=8.0,
        central_supplier_lead_time_std_days=1.0,
        central_stock_on_hand=1500,
        central_retention_buffer_ratio=0.25,
        facility_profiles=[fac],
    )

    result = optimize_multi_echelon_buffers(req)

    assert result.service_level_fully_supported is True
    assert result.effective_achievable_service_level == 0.95
    assert result.central_available_dispatch_surplus > 0
    assert len(result.facility_allocations) == 1


# ==============================================================================
# 3. EPCIS 2.0 and Merkle Audit Tests
# ==============================================================================

def test_epcis_merkle_tree_and_proof_verification() -> None:
    """Builds Merkle tree over EPCIS events, generates proof for leaf, and verifies proof."""
    events = [
        {"type": "ObjectEvent", "action": "OBSERVE", "bizStep": "receiving", "lot": "LOT-01", "qty": 100},
        {"type": "ObjectEvent", "action": "OBSERVE", "bizStep": "storage", "lot": "LOT-01", "qty": 100},
        {"type": "ObjectEvent", "action": "OBSERVE", "bizStep": "shipping", "lot": "LOT-01", "qty": 50},
        {"type": "ObjectEvent", "action": "OBSERVE", "bizStep": "quarantine", "lot": "LOT-01", "qty": 50},
    ]

    leaves = [calculate_epcis_event_hash(e) for e in events]
    tree = build_epcis_merkle_tree(leaves)

    assert tree.leaf_count == 4
    assert tree.tree_depth == 2
    assert len(tree.merkle_root) == 64

    # Generate and verify proof for each leaf
    for i in range(4):
        proof = generate_merkle_proof(leaves, i)
        assert proof.merkle_root == tree.merkle_root
        assert verify_merkle_proof(proof) is True


def test_epcis_merkle_tamper_detection() -> None:
    """Detects tampering in an EPCIS event payload against an expected Merkle root."""
    original_events = [
        {"type": "ObjectEvent", "action": "OBSERVE", "qty": 500, "batch": "BAT-2026-X"},
        {"type": "ObjectEvent", "action": "ADD", "qty": 500, "batch": "BAT-2026-X"},
    ]
    leaves = [calculate_epcis_event_hash(e) for e in original_events]
    tree = build_epcis_merkle_tree(leaves)
    trusted_root = tree.merkle_root

    # Tampered event: quantity altered from 500 to 450
    tampered_events = [
        {"type": "ObjectEvent", "action": "OBSERVE", "qty": 450, "batch": "BAT-2026-X"},
        {"type": "ObjectEvent", "action": "ADD", "qty": 500, "batch": "BAT-2026-X"},
    ]

    report = verify_epcis_event_stream_integrity(tampered_events, expected_merkle_root=trusted_root)
    assert report.is_valid is False
    assert any("integrity breach" in n.lower() for n in report.verification_notes)


# ==============================================================================
# 4. SEIR Numerical Integration & Surge Projection Tests
# ==============================================================================

def test_seir_numerical_trajectory_population_conservation() -> None:
    """SEIR differential equations via RK4 must conserve total population within numerical precision."""
    params = SeirParameters(
        population=100000,
        initial_exposed=50,
        initial_infected=20,
        initial_recovered=0,
        transmission_rate_beta=1.8,
        incubation_rate_sigma=0.2,   # 5-day incubation
        recovery_rate_gamma=0.1,    # 10-day recovery (R0 = 1.8 / 0.1 = 18.0)
        simulation_horizon_days=21,
        hospitalization_rate=0.05,
        daily_units_per_hospitalized_patient=2.0,
    )

    result = simulate_seir_trajectory(params, current_stock_on_hand=500)

    assert len(result.trajectory) == 22  # Day 0 to Day 21
    for pt in result.trajectory:
        total = pt.susceptible + pt.exposed + pt.infected + pt.recovered
        # Total population must remain conserved within 0.1% rounding tolerance
        assert abs(total - params.population) < 5.0

    assert result.peak_active_infected > params.initial_infected
    assert result.total_horizon_demand_units > 0


def test_seir_scenario_comparison_ordering() -> None:
    """Multi-scenario comparison must show Severe > Nominal > Mild peak medicine demand."""
    params = SeirParameters(
        population=50000,
        initial_exposed=30,
        initial_infected=10,
        initial_recovered=0,
        transmission_rate_beta=1.5,
        incubation_rate_sigma=0.25,
        recovery_rate_gamma=0.125,
        simulation_horizon_days=14,
        hospitalization_rate=0.06,
        daily_units_per_hospitalized_patient=2.0,
    )

    signal = SurveillanceSignal(
        signal_id="SIG-DENGUE-01",
        disease_identifier="DENGUE_SEROTYPE_2",
        surveillance_source="Ministry of Health Epidemiology Unit",
        observation_timestamp_utc="2026-11-01T08:00:00Z",
        observed_new_cases_7d=145,
        is_verified_signal=True,
    )

    comparison = compare_surge_scenarios(
        medicine_code="MED-PCM-IV",
        current_stock_on_hand=300,
        baseline_daily_consumption=20.0,
        base_params=params,
        surveillance_signal=signal,
    )

    mild = comparison.scenarios["MILD"]
    nominal = comparison.scenarios["NOMINAL"]
    severe = comparison.scenarios["SEVERE"]

    assert mild.reproduction_number_r0 < nominal.reproduction_number_r0 < severe.reproduction_number_r0
    assert mild.total_horizon_demand_units <= nominal.total_horizon_demand_units <= severe.total_horizon_demand_units
    assert "DISTINCTION STATEMENT" in comparison.distinction_statement


# ==============================================================================
# 5. Stochastic Lead-Time Monte Carlo Tests
# ==============================================================================

def test_monte_carlo_deterministic_seed_reproducibility() -> None:
    """Identical random seeds must produce identical quantiles and breach rates."""
    cfg = MonteCarloSimulationConfig(
        supplier_id="SUP-GLAXO",
        medicine_code="MED-AMX-500",
        contracted_lead_time_days=10.0,
        base_lead_time_mean_days=7.0,
        base_lead_time_std_days=1.5,
        customs_delay_probability=0.15,
        customs_delay_mean_days=4.0,
        iterations=1000,
        seed=12345,
    )

    run1 = simulate_lead_time_distribution(cfg)
    run2 = simulate_lead_time_distribution(cfg)

    assert run1.quantiles.p50_days == run2.quantiles.p50_days
    assert run1.quantiles.p95_days == run2.quantiles.p95_days
    assert run1.probability_exceeding_contract_sla == run2.probability_exceeding_contract_sla


def test_monte_carlo_quantile_monotonicity() -> None:
    """Quantiles must be monotonically non-decreasing: P50 <= P75 <= P90 <= P95 <= P99."""
    cfg = MonteCarloSimulationConfig(
        supplier_id="SUP-PFIZER",
        medicine_code="MED-INS-HUM",
        contracted_lead_time_days=12.0,
        base_lead_time_mean_days=8.0,
        base_lead_time_std_days=2.0,
        iterations=1500,
        seed=999,
    )

    res = simulate_lead_time_distribution(cfg)
    q = res.quantiles

    assert q.min_days <= q.p50_days <= q.p75_days <= q.p90_days <= q.p95_days <= q.p99_days <= q.max_days


# ==============================================================================
# 6. Carbon Freight Accounting (GLEC v3.0 / ISO 14083) Tests
# ==============================================================================

def test_freight_carbon_iso14083_calculation() -> None:
    """Verifies traction emissions: 1.0 tonne * 100 km * 0.380 kg CO2e/tkm = 38.0 kg CO2e."""
    inp = FreightCalculationInput(
        route_id="ROUTE-TEST-01",
        origin_facility_id="depot-central",
        destination_facility_id="fac-galle",
        distance_km=100.0,
        cargo_weight_kg=1000.0,  # Exactly 1.0 tonne
        vehicle_type="VAN_REFRIGERATED_DIESEL_3_5T",
        is_temperature_controlled=False,  # Exclude TRU for pure traction test
    )

    res = calculate_freight_carbon_iso14083(inp)

    assert res.ton_kilometers == 100.0
    assert res.transport_traction_co2e_kg == 38.0
    assert res.refrigeration_tru_co2e_kg == 0.0
    assert res.total_freight_co2e_kg == 38.0


def test_freight_carbon_tru_refrigeration_added() -> None:
    """Active TRU refrigeration fuel adds auxiliary CO2e to refrigerated freight."""
    inp = FreightCalculationInput(
        route_id="ROUTE-TEST-02",
        origin_facility_id="depot-central",
        destination_facility_id="fac-kandy",
        distance_km=100.0,
        cargo_weight_kg=1000.0,
        vehicle_type="VAN_REFRIGERATED_DIESEL_3_5T",
        is_temperature_controlled=True,
        estimated_transit_hours=3.0,
    )

    res = calculate_freight_carbon_iso14083(inp)

    # TRU = 1.8 L/h * 3.0 h * 3.24 kg CO2e/L = 17.496 kg CO2e
    assert res.refrigeration_tru_co2e_kg > 17.0
    assert res.total_freight_co2e_kg > res.transport_traction_co2e_kg


def test_freight_carbon_baseline_comparison_required_for_savings() -> None:
    """Without baseline distance, reduction percentages cannot be claimed."""
    inp = FreightCalculationInput(
        route_id="ROUTE-TEST-03",
        origin_facility_id="depot-central",
        destination_facility_id="fac-jaffna",
        distance_km=300.0,
        cargo_weight_kg=500.0,
    )

    res_no_base = calculate_freight_carbon_iso14083(inp)
    assert res_no_base.percentage_reduction_vs_baseline is None
    assert any("no baseline" in a.lower() for a in res_no_base.disclosed_assumptions)

    res_with_base = calculate_freight_carbon_iso14083(inp, baseline_unbundled_distance_km=500.0)
    assert res_with_base.percentage_reduction_vs_baseline is not None
    assert res_with_base.percentage_reduction_vs_baseline > 0.0

