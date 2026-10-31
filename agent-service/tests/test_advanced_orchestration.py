"""Unit tests for Advanced Orchestration: Consensus Arbitration, Manifest Engine, and Proactive Foresight (Phase 10)."""

import pytest
from aserona_agents.orchestration.consensus_node import (
    ConsensusArbitrationNode,
    ConflictType,
    SpecialistProposal,
)
from aserona_agents.orchestration.manifest_engine import (
    ManifestBuilder,
    MutationTargetType,
)
from aserona_agents.orchestration.foresight_engine import (
    ProactiveForesightEngine,
    ProactiveEvent,
    ProactiveEventType,
)


def test_consensus_arbitration_detects_donor_depletion_and_synthesizes_split():
    arbitrator = ConsensusArbitrationNode()

    # Redistribution wants 500 units from Kandy, but Kandy only has 200 surplus
    proposals = [
        SpecialistProposal(
            specialist_name="LogisticsSpecialist",
            recommended_action="Redistribute 500 units from Kandy",
            proposed_units=500,
            lead_time_hours=4.0,
            financial_cost_lkr=25000.0,
            donor_facility_id="fac-kandy",
            confidence_score=0.88,
        ),
        SpecialistProposal(
            specialist_name="ProcurementSpecialist",
            recommended_action="Draft SPMC PO for 500 units",
            proposed_units=500,
            lead_time_hours=48.0,
            financial_cost_lkr=75000.0,
            supplier_id="SPMC",
            confidence_score=0.90,
        ),
    ]

    resolution = arbitrator.arbitrate(
        proposals=proposals,
        target_deficit_units=500,
        donor_available_surplus=200,
    )

    assert resolution.has_conflict is True
    assert resolution.conflict_type == ConflictType.DONOR_DEPLETION_RISK
    assert resolution.synthesized_strategy == "COMBINED_DUAL_SOURCED"
    assert resolution.allocated_redistribution_units == 200
    assert resolution.allocated_procurement_units == 300
    assert "Dual-Sourced Resolution" in resolution.arbitration_rationale


def test_manifest_builder_creates_staged_ocm_with_cryptographic_hash():
    before_state = {
        "status": "DRAFT",
        "quantity": 100,
        "facility_id": "fac-colombo",
        "is_dispatched": False,
    }
    after_state = {
        "status": "APPROVED_STAGE_2",
        "quantity": 250,
        "facility_id": "fac-colombo",
        "is_dispatched": True,
    }

    manifest = ManifestBuilder.create_manifest(
        target_type=MutationTargetType.STOCK_TRANSFER,
        entity_id="TR-9001",
        summary="Emergency reallocation of 250 units Paracetamol",
        before_state=before_state,
        after_state=after_state,
        required_roles=["FacilityManager", "PharmacistInCharge"],
        jurisdiction="SL_NMRA",
    )

    assert manifest.manifest_id.startswith("ocm-")
    assert manifest.requires_dual_signature is True
    assert len(manifest.sha256_hash) == 64  # valid SHA-256 hex string
    assert len(manifest.field_deltas) == 3  # status, quantity, is_dispatched changed

    # Verify field delta values
    qty_delta = next(d for d in manifest.field_deltas if d.field_name == "quantity")
    assert qty_delta.previous_value == 100
    assert qty_delta.proposed_value == 250


def test_foresight_engine_handles_ble_cold_chain_excursion():
    engine = ProactiveForesightEngine()

    event = ProactiveEvent(
        event_id="evt-ble-1",
        event_type=ProactiveEventType.BLE_COLD_CHAIN_EXCURSION,
        source="SensorTag-BLE-Van4",
        timestamp_utc=1700000000.0,
        payload={
            "transit_id": "TR-VAN-4",
            "medicine_name": "Insulin Regular 100IU",
            "current_temp_c": 11.8,
            "max_threshold_c": 8.0,
        },
    )

    action = engine.evaluate_realtime_event(event)
    assert action is not None
    assert action.urgency == "CRITICAL_IMMEDIATE"
    assert action.action_type == "EMERGENCY_COLD_CHAIN_SALVAGE"
    assert "11.8°C" in action.rationale


def test_foresight_engine_runs_monte_carlo_stress_test():
    engine = ProactiveForesightEngine()

    # Facility with 100 units on hand, 20 units/day mean demand, 5 units std dev
    # Disruption: 10 days of zero inbound supply
    result = engine.run_monte_carlo_stress_test(
        medicine_name="Salbutamol Inhaler",
        facility_name="Galle Hospital",
        current_usable_stock=100,
        mean_daily_demand=20.0,
        demand_std_dev=5.0,
        disruption_duration_days=10,
        iterations=500,
        random_seed=123,
    )

    assert result.medicine_name == "Salbutamol Inhaler"
    assert result.iterations == 500
    # Expected demand over 10 days is ~200 units, but stock is only 100 -> high stockout probability
    assert result.probability_of_stockout > 0.90
    assert result.risk_level == "CRITICAL"
    assert result.recommended_contingency_buffer_units > 0
