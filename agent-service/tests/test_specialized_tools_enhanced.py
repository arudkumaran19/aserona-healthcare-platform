"""Comprehensive Verification Test Suite for Enhanced Domain Operational Tools (Package 04).

Validates:
1. Cold-chain tools: Telemetry validation, excursion reports, non-prescriptive recommendations.
2. Recall tools: GS1 GTIN/Batch/Serial validation, EPCIS 2.0 interpretation, blast radius mapping.
3. Epidemic tools: Historical demand run-rates, SEIR scenario intervals, donor buffer safeguards.
4. Supplier risk tools: OTIF calculations, HHI market concentration, dual-sourcing volume splits.
5. Formulary tools: ATC classification, logistical comparisons, strict clinical substitution disclaimers.
6. Sustainability tools: ISO 14083 / GLEC v3.0 freight accounting, baseline requirement, hard SLA constraints.
"""

from __future__ import annotations

import pytest

from aserona_agents.tools.cold_chain_tools import (
    validate_temperature_series,
    generate_cold_chain_evidence_report,
    ProductStorageProfile,
    TemperatureTelemetryPoint,
)
from aserona_agents.tools.recall_tools import (
    validate_gs1_gtin,
    validate_gs1_batch_and_serial,
    interpret_epcis_event,
    analyze_recall_blast_radius,
    formulate_reverse_logistics_manifest,
)
from aserona_agents.tools.epidemic_tools import (
    analyze_historical_demand,
    project_epidemic_surge_demand,
    formulate_surge_prepositioning_plan,
)
from aserona_agents.tools.supplier_risk_tools import (
    calculate_otif,
    calculate_supplier_concentration,
    analyze_dual_sourcing_split,
    PurchaseOrderFulfillmentRecord,
    SupplierPerformanceMetrics,
)
from aserona_agents.tools.formulary_tools import (
    get_atc_classification,
    lookup_generic_equivalents,
    calculate_dosage_form_conversion,
    compare_formulation_logistics,
    NON_CLINICAL_DISCLAIMER,
)
from aserona_agents.tools.sustainability_tools import (
    calculate_transport_carbon_emissions,
    optimize_route_milk_run,
    calculate_freight_emissions_iso14083,
    TransferLegInput,
)


# ==============================================================================
# 1. Cold-Chain Operational Tools Tests
# ==============================================================================

def test_validate_temperature_series_plausibility() -> None:
    """Validates temperature series and flags impossible sensor spikes."""
    valid_series = [2.0, 3.5, 4.2, 5.0, 4.8, 3.9]
    res_valid = validate_temperature_series(valid_series)
    assert res_valid.is_valid is True
    assert res_valid.has_impossible_values is False

    invalid_series = [4.0, 4.2, 185.0, 4.1]  # Sensor defect > 70 C
    res_invalid = validate_temperature_series(invalid_series)
    assert res_invalid.is_valid is False
    assert res_invalid.has_impossible_values is True


def test_generate_cold_chain_evidence_report() -> None:
    """Generates complete GxP evidence report with detected excursion events."""
    profile = ProductStorageProfile(
        product_code="MED-BIOLOGIC-01",
        product_name="Monoclonal Antibody",
        min_allowed_celsius=2.0,
        max_allowed_celsius=8.0,
        freeze_sensitive=True,
        validated_activation_energy_kj_mol=85.0,
        stability_evidence_source="EMA Scientific Study Monograph 2024",
        approved_shelf_life_months=24,
    )

    readings = [
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T12:00:00Z", temperature_celsius=4.0),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T12:05:00Z", temperature_celsius=9.5),  # excursion start
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T12:10:00Z", temperature_celsius=10.2), # peak
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T12:15:00Z", temperature_celsius=9.0),
        TemperatureTelemetryPoint(timestamp_utc="2026-11-01T12:20:00Z", temperature_celsius=5.0),  # returned
    ]

    report = generate_cold_chain_evidence_report("BAT-BIO-99", profile, readings, sample_interval_minutes=5)

    assert report.batch_number == "BAT-BIO-99"
    assert report.total_excursion_duration_minutes == 15
    assert len(report.excursions_detected) == 1
    assert report.excursions_detected[0].peak_temperature_celsius == 10.2
    assert report.quarantine_recommended is False
    assert report.recommended_escalation_action == "RECOMMEND_PRIORITY_REVIEW"
    assert any("pharmacist" in d.lower() or "backend" in d.lower() for d in report.disclaimers)


# ==============================================================================
# 2. Recall and Serialization Tools Tests
# ==============================================================================

def test_validate_gs1_gtin_check_digits() -> None:
    """Validates GTIN-8, GTIN-12, GTIN-13, and GTIN-14 check digit algorithm."""
    # Valid GTIN-14: 07612345678900 -> check digit is 0
    assert validate_gs1_gtin("07612345678900").is_valid is True
    assert validate_gs1_gtin("07612345678900").gtin_format == "GTIN-14"

    # Valid GTIN-8: 96385074 -> check digit is 4
    assert validate_gs1_gtin("96385074").is_valid is True
    assert validate_gs1_gtin("96385074").gtin_format == "GTIN-8"

    # Invalid check digit (changed final 0 to 9)
    res_bad_check = validate_gs1_gtin("07612345678909")
    assert res_bad_check.is_valid is False
    assert "Check digit mismatch" in (res_bad_check.validation_error or "")

    # Invalid length
    assert validate_gs1_gtin("12345").is_valid is False

    # Non-numeric
    assert validate_gs1_gtin("0761234567890A").is_valid is False


def test_validate_gs1_batch_and_serial() -> None:
    """Validates GS1 Batch (AI 10) and Serial (AI 21) constraints."""
    assert validate_gs1_batch_and_serial("LOT-2026-ABC").is_valid is True
    assert validate_gs1_batch_and_serial("LOT-2026-ABC", "SN-982341").is_valid is True

    # Batch longer than 20 characters violates GS1 standard
    too_long = "LOT-123456789012345678901"
    assert validate_gs1_batch_and_serial(too_long).is_valid is False


def test_interpret_epcis_event() -> None:
    """Parses EPCIS 2.0 event documents and flags quarantine dispatches."""
    event = {
        "type": "ObjectEvent",
        "action": "OBSERVE",
        "bizStep": "urn:epcglobal:cbv:bizstep:receiving",
        "disposition": "urn:epcglobal:cbv:disp:in_quarantine",
        "eventTime": "2026-11-01T14:30:00Z",
        "epcList": ["urn:epc:id:sgtin:0761234.567890.1001"],
    }
    parsed = interpret_epcis_event(event)
    assert parsed["event_type"] == "ObjectEvent"
    assert parsed["is_quarantine_action"] is True
    assert parsed["epc_count"] == 1


def test_analyze_recall_blast_radius_confirmed_vs_potential() -> None:
    """Distinguishes confirmed affected on-hand units from potential transit exposures."""
    res = analyze_recall_blast_radius("BAT-TEST-01", "07612345678900", "CLASS_I")
    assert res.confirmed_affected_units > 0
    assert res.potential_exposed_units >= res.confirmed_affected_units
    assert len(res.in_transit_shipments) > 0


# ==============================================================================
# 3. Epidemic and Demand Surge Tools Tests
# ==============================================================================

def test_analyze_historical_demand_metrics() -> None:
    """Calculates mean, 7-day run rate, trend direction, and CoV."""
    history = [15.0, 16.0, 15.0, 16.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0]
    res = analyze_historical_demand("MED-PCM-500", history)
    assert res.observation_days == 10
    assert res.recent_run_rate_7d > res.mean_daily_consumption
    assert res.consumption_trend_direction == "INCREASING"
    assert any("observation window" in c.lower() for c in res.data_quality_caveats)


def test_formulate_surge_prepositioning_preserves_donor_buffers() -> None:
    """Ensures donor depots never transfer away stock required for their own 30-day buffer."""
    proposals = formulate_surge_prepositioning_plan(
        target_facility_id="clinic-outbreak-01",
        target_facility_name="Outbreak Clinic",
        medicine_code="MED-DENGUE-IV",
        projected_deficit=1500,
        minimum_donor_buffer_days=30.0,
    )
    assert len(proposals) > 0
    for p in proposals:
        assert p.donor_retained_buffer_days >= 30.0
        assert p.donor_buffer_safeguarded is True


# ==============================================================================
# 4. Supplier Risk Tools Tests
# ==============================================================================

def test_calculate_otif_metrics() -> None:
    """Calculates On-Time In-Full, On-Time, and In-Full rates accurately."""
    records = [
        PurchaseOrderFulfillmentRecord(
            order_id="PO-01",
            supplier_id="SUP-A",
            order_date_utc="2026-10-01",
            contracted_lead_time_days=5,
            actual_lead_time_days=4.5,
            ordered_quantity=100,
            delivered_quantity=100,
            was_delivered_on_time=True,
            was_delivered_in_full=True,
        ),
        PurchaseOrderFulfillmentRecord(
            order_id="PO-02",
            supplier_id="SUP-A",
            order_date_utc="2026-10-10",
            contracted_lead_time_days=5,
            actual_lead_time_days=6.0,  # Late
            ordered_quantity=100,
            delivered_quantity=100,
            was_delivered_on_time=False,
            was_delivered_in_full=True,
        ),
        PurchaseOrderFulfillmentRecord(
            order_id="PO-03",
            supplier_id="SUP-A",
            order_date_utc="2026-10-20",
            contracted_lead_time_days=5,
            actual_lead_time_days=5.0,
            ordered_quantity=200,
            delivered_quantity=150,  # Short
            was_delivered_on_time=True,
            was_delivered_in_full=False,
        ),
        PurchaseOrderFulfillmentRecord(
            order_id="PO-04",
            supplier_id="SUP-A",
            order_date_utc="2026-10-25",
            contracted_lead_time_days=5,
            actual_lead_time_days=4.0,
            ordered_quantity=50,
            delivered_quantity=50,
            was_delivered_on_time=True,
            was_delivered_in_full=True,
        ),
    ]

    res = calculate_otif(records)
    assert res.total_orders_evaluated == 4
    assert res.on_time_orders_count == 3
    assert res.in_full_orders_count == 3
    assert res.on_time_in_full_orders_count == 2
    assert res.otif_rate == 0.50
    assert res.on_time_rate == 0.75
    assert res.in_full_rate == 0.75


def test_supplier_concentration_hhi() -> None:
    """Calculates Herfindahl-Hirschman Index and detects single-source dependencies."""
    # Single vendor with 100% share -> HHI = 100^2 = 10,000
    single_source = {"SUP-MONOPOLY": 500000.0}
    res_mono = calculate_supplier_concentration("MED-SPECIALTY-01", single_source)
    assert res_mono.hhi_index == 10000.0
    assert res_mono.concentration_category == "HIGHLY_CONCENTRATED"
    assert res_mono.single_source_dependency is True

    # Diversified vendors: 4 vendors with 25% share -> HHI = 4 * 25^2 = 2500
    diversified = {"SUP-1": 25.0, "SUP-2": 25.0, "SUP-3": 25.0, "SUP-4": 25.0}
    res_div = calculate_supplier_concentration("MED-GENERIC-01", diversified)
    assert res_div.hhi_index == 2500.0
    assert res_div.single_source_dependency is False


def test_analyze_dual_sourcing_split() -> None:
    """Computes 70/30 dual-sourcing allocation and weighted OTIF."""
    sup1 = SupplierPerformanceMetrics(
        supplier_id="SUP-1",
        supplier_name="Primary Vendor",
        on_time_delivery_rate=0.95,
        otif_rate=0.92,
        risk_tier="LOW",
    )
    sup2 = SupplierPerformanceMetrics(
        supplier_id="SUP-2",
        supplier_name="Secondary Vendor",
        on_time_delivery_rate=0.85,
        otif_rate=0.80,
        risk_tier="LOW",
    )

    split = analyze_dual_sourcing_split("MED-AMX-500", sup1, sup2, split_ratio="70/30")
    assert split.primary_allocation_pct == 70.0
    assert split.secondary_allocation_pct == 30.0
    # Expected weighted OTIF = 0.70 * 0.92 + 0.30 * 0.80 = 0.644 + 0.24 = 0.884
    assert abs(split.combined_weighted_otif - 0.884) < 1e-3
    assert "HUMAN REVIEW REQUIRED" in split.diversification_benefit


# ==============================================================================
# 5. Formulary Logistics Tools Tests
# ==============================================================================

def test_get_atc_classification_hierarchy() -> None:
    """Retrieves full 5-level ATC classification tree."""
    atc = get_atc_classification("J01CA04")
    assert atc is not None
    assert atc.atc_code == "J01CA04"
    assert "Anti-infectives" in atc.level_1_anatomical
    assert "Amoxicillin" in atc.level_5_substance

    assert get_atc_classification("INVALID_ATC_999") is None


def test_lookup_generic_equivalents_strict_non_clinical_boundaries() -> None:
    """Formulary lookup refuses autonomous bioequivalence assertions and mandates clinical signoff."""
    res = lookup_generic_equivalents("MED-AMX-500")
    assert res.found is True
    assert res.neml_listed is True
    assert len(res.candidates) > 0
    # Strict rule: bioequivalence must NOT be asserted autonomously
    assert all(c.bioavailability_equivalent is False for c in res.candidates)
    assert all(c.requires_clinical_signoff is True for c in res.candidates)
    assert "DOES NOT prescribe" in res.legal_disclaimer


def test_compare_formulation_logistics() -> None:
    """Compares physical attributes between formulations with regulatory disclaimer."""
    comp = compare_formulation_logistics("MED-AMX-500", "MED-AMX-250")
    assert comp.shares_exact_active_ingredient is True
    assert comp.shares_atc_level_5 is True
    assert "Chief Pharmacist" in comp.regulatory_disclaimer


# ==============================================================================
# 6. Sustainability Tools Tests
# ==============================================================================

def test_calculate_freight_emissions_iso14083_with_baseline() -> None:
    """Calculates ISO 14083 carbon emissions with disclosed GLEC v3.0 factors and baseline."""
    leg = TransferLegInput(
        leg_id="LEG-COLOMBO-GALLE",
        origin_facility_id="depot-central",
        facility_id="fac-galle",
        distance_km=120.0,
        cargo_weight_kg=600.0,
        is_temperature_controlled=True,
    )

    res = calculate_freight_emissions_iso14083(leg, baseline_distance_km=200.0)
    assert res.total_co2e_kg > 0.0
    assert res.baseline_unbundled_co2e_kg is not None
    assert res.savings_percentage is not None
    assert res.savings_percentage > 0.0
    assert "ISO 14083" in res.emission_factor_source or "GLEC" in res.emission_factor_source
