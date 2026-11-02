"""Unit and algorithmic verification tests for Sprint 1 Specialized Tools.

Validates Arrhenius degradation kinetics, MKT, reverse-logistics recall containment,
ATC formulary equivalence, epidemic surge modeling, and green logistics emissions.
"""

from __future__ import annotations

import pytest

from aserona_agents.tools.cold_chain_tools import (
    calculate_mean_kinetic_temperature,
    evaluate_thermal_excursion,
    summarize_thermal_telemetry,
)
from aserona_agents.tools.epidemic_tools import (
    formulate_surge_prepositioning_plan,
    project_epidemic_surge_demand,
)
from aserona_agents.tools.formulary_tools import (
    calculate_dosage_form_conversion,
    lookup_generic_equivalents,
)
from aserona_agents.tools.recall_tools import (
    analyze_recall_blast_radius,
    formulate_reverse_logistics_manifest,
)
from aserona_agents.tools.sustainability_tools import (
    calculate_transport_carbon_emissions,
    optimize_route_milk_run,
)


# ==============================================================================
# 1. Cold-Chain & Arrhenius Kinetics Tests
# ==============================================================================

def test_mkt_constant_temperatures() -> None:
    """Constant temperature series must produce identical MKT."""
    readings = [4.0, 4.0, 4.0, 4.0, 4.0]
    mkt = calculate_mean_kinetic_temperature(readings)
    assert mkt == 4.0


def test_mkt_empty_list_fallback() -> None:
    """Empty temperature list must return standard safe midpoint (4.0 C)."""
    assert calculate_mean_kinetic_temperature([]) == 4.0


def test_mkt_varying_temperatures_weighted_higher() -> None:
    """MKT weights higher temperatures exponentially more heavily than arithmetic mean."""
    readings = [2.0, 4.0, 6.0, 8.0, 10.0]
    arithmetic_mean = sum(readings) / len(readings)
    mkt = calculate_mean_kinetic_temperature(readings)
    # Due to exponential Arrhenius weighting, MKT is strictly greater than arithmetic mean
    assert mkt >= arithmetic_mean


def test_evaluate_thermal_excursion_in_band() -> None:
    """Temperatures inside 2.0 C to 8.0 C corridor must be ACCEPTed."""
    result = evaluate_thermal_excursion(
        batch_number="BAT-INS-2026",
        medicine_name="Human Insulin",
        excursion_temp_celsius=5.2,
        duration_minutes=120
    )
    assert result.is_safe is True
    assert result.quarantine_required is False
    assert result.recommended_action == "ACCEPT"


def test_evaluate_thermal_excursion_freezing_denaturing() -> None:
    """Freezing below 0.0 C for >= 15 mins triggers MANDATORY_QUARANTINE."""
    result = evaluate_thermal_excursion(
        batch_number="BAT-VAC-2026",
        medicine_name="Measles Vaccine",
        excursion_temp_celsius=-2.5,
        duration_minutes=30
    )
    assert result.is_safe is False
    assert result.quarantine_required is True
    assert result.recommended_action == "MANDATORY_QUARANTINE"
    assert any("denaturing" in r.lower() for r in result.diagnostic_reasons)


def test_evaluate_thermal_excursion_moderate_priority_consumption() -> None:
    """Minor warm excursion (e.g. 9.5 C for 20 mins) retains potency and allows PRIORITY_CONSUMPTION."""
    result = evaluate_thermal_excursion(
        batch_number="BAT-BIO-2026",
        medicine_name="Monoclonal Antibody",
        excursion_temp_celsius=9.5,
        duration_minutes=20
    )
    assert result.is_safe is True
    assert result.quarantine_required is False
    assert result.recommended_action == "PRIORITY_CONSUMPTION"


def test_summarize_thermal_telemetry() -> None:
    """Telemetry summarizer computes min, max, MKT, and excursion minutes."""
    telemetry = [4.0, 4.2, 8.5, 9.1, 4.1]
    summary = summarize_thermal_telemetry(telemetry, sample_interval_minutes=5)
    assert summary.min_temp_celsius == 4.0
    assert summary.max_temp_celsius == 9.1
    assert summary.total_readings == 5
    assert summary.excursion_readings_count == 2
    assert summary.excursion_minutes == 10


# ==============================================================================
# 2. Recall Containment & Reverse Logistics Tests
# ==============================================================================

def test_analyze_recall_blast_radius() -> None:
    """Recall blast radius isolates units and locks electronic ordering."""
    result = analyze_recall_blast_radius(
        batch_number="BAT-RECALL-99A",
        gtin="07612345678901",
        recall_class="CLASS_I"
    )
    assert result.containment_status == "FULLY_CONTAINED"
    assert result.total_units_quarantined > 0
    assert len(result.facilities_exposed) == 3
    assert all(fac.is_frozen for fac in result.facilities_exposed)


def test_formulate_reverse_logistics_manifest() -> None:
    """Reverse logistics formulation generates valid collection legs and custody hashes."""
    facilities = [
        {"facility_id": "fac-1", "facility_name": "Clinic Alpha", "units": 100, "distance_km": 30.0},
        {"facility_id": "fac-2", "facility_name": "Hospital Beta", "units": 250, "distance_km": 60.0}
    ]
    depot = {"facility_id": "depot-central", "facility_name": "Quarantine Central"}

    manifest = formulate_reverse_logistics_manifest(
        batch_number="BAT-CONTAM-01",
        gtin="08812345678902",
        recalled_units_by_facility=facilities,
        central_quarantine_depot=depot
    )
    assert manifest.reverse_manifest_id is not None
    assert manifest.reverse_manifest_id.startswith("REV-")
    assert manifest.total_units_quarantined == 350
    assert len(manifest.reverse_legs) == 2
    assert all(leg.chain_of_custody_hash.startswith("SHA256-") for leg in manifest.reverse_legs)


# ==============================================================================
# 3. Formulary & ATC Equivalence Tests
# ==============================================================================

def test_lookup_generic_equivalents_found() -> None:
    """Queries for known essential medicine returns bio-equivalent formulations with disclaimer."""
    response = lookup_generic_equivalents("MED-AMX-500")
    assert response.found is True
    assert response.atc_classification == "J01CA04"
    assert len(response.candidates) == 2
    assert all(cand.requires_clinical_signoff is True for cand in response.candidates)
    assert "clinical" in response.legal_disclaimer.lower()


def test_lookup_generic_equivalents_not_found() -> None:
    """Unmapped codes return found=False with diagnostic advice."""
    response = lookup_generic_equivalents("MED-UNKNOWN-999")
    assert response.found is False
    assert len(response.candidates) == 0
    assert any("no direct neml" in note.lower() for note in response.diagnostic_notes)


def test_calculate_dosage_form_conversion() -> None:
    """Calculates physical package unit scaling when substituting formulations."""
    assert calculate_dosage_form_conversion(100, 2.0) == 200
    assert calculate_dosage_form_conversion(50, 4.0) == 200
    assert calculate_dosage_form_conversion(100, 0.0) == 100


# ==============================================================================
# 4. Epidemic Demand Modeling Tests
# ==============================================================================

def test_project_epidemic_surge_demand() -> None:
    """Epidemic surge projection accelerates consumption and calculates forward buffer deficit."""
    projection = project_epidemic_surge_demand(
        baseline_daily_consumption=40.0,
        current_stock=300,
        r0_transmission_rate=2.8,
        outbreak_day=6,
        days_to_peak=14,
        disease_category="VECTOR_BORNE_DENGUE"
    )
    assert projection.surge_multiplier > 1.0
    assert projection.projected_peak_daily_consumption > projection.baseline_daily_consumption
    assert projection.days_to_stockout > 0.0
    assert projection.buffer_deficit_units > 0
    assert projection.recommended_preposition_units == projection.buffer_deficit_units


def test_formulate_surge_prepositioning_plan() -> None:
    """Pre-positioning planner allocates surplus while safeguarding donor depot buffers."""
    proposals = formulate_surge_prepositioning_plan(
        target_facility_id="clinic-rural-1",
        target_facility_name="Rural District Clinic",
        medicine_code="MED-PCM-500",
        projected_deficit=800
    )
    assert len(proposals) > 0
    total_allocated = sum(p.units_to_transfer for p in proposals)
    assert total_allocated == 800
    assert all(p.donor_retained_buffer_days >= 30.0 for p in proposals)


# ==============================================================================
# 5. Sustainability & Green Logistics Tests
# ==============================================================================

def test_calculate_transport_carbon_emissions() -> None:
    """Computes carbon emissions in kg CO2e."""
    emissions_refrig = calculate_transport_carbon_emissions(100.0, 500.0, "REFRIGERATED_VAN_3_5T")
    emissions_ambient = calculate_transport_carbon_emissions(100.0, 500.0, "AMBIENT_VAN_3_5T")
    assert emissions_refrig > emissions_ambient
    assert emissions_refrig > 0.0


def test_optimize_route_milk_run_savings() -> None:
    """Consolidating individual legs into milk run produces measurable CO2e savings."""
    legs = [
        {"facility_id": "fac-a", "distance_km": 30.0, "cargo_weight_kg": 200.0},
        {"facility_id": "fac-b", "distance_km": 40.0, "cargo_weight_kg": 150.0},
        {"facility_id": "fac-c", "distance_km": 25.0, "cargo_weight_kg": 100.0}
    ]
    result = optimize_route_milk_run(legs, "REFRIGERATED_VAN_3_5T")
    assert result.consolidation_applied is True
    assert result.co2e_saved_kg > 0.0
    assert result.savings_percentage > 0.0
    assert len(result.diagnostic_notes) == 3


def test_optimize_route_milk_run_empty() -> None:
    """Empty transfer legs returns zero emissions with clean diagnostic note."""
    result = optimize_route_milk_run([])
    assert result.total_co2e_kg == 0.0
    assert result.consolidation_applied is False

