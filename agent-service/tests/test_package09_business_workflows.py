"""Package 09 Integration Suite: Enterprise Supply Intelligence Business Workflow Integration.

Covers:
1. Recommendation-to-Execution Lifecycle State Machine
2. Workflow A: Cold-Chain Incident Management
3. Workflow B: Recall Containment
4. Workflow C: Epidemic Surge Prepositioning
5. Workflow D: Supplier Risk & Dual Sourcing
6. Workflow E: Product Availability & Formulary Logistics
7. Workflow F: Sustainable Redistribution
8. Authoritative Business KPI Framework & Operational Metadata

Zero Unicode Dash Policy: Only ASCII hyphens, colons, or pipes.
"""

from __future__ import annotations

import pytest

from aserona_agents.workflows.lifecycle import (
    LifecycleManager,
    LifecycleState,
    RecommendationEnvelope,
)
from aserona_agents.workflows.business_workflows import (
    ColdChainIncidentWorkflowRunner,
    RecallContainmentWorkflowRunner,
    EpidemicSurgeWorkflowRunner,
    SupplierRiskWorkflowRunner,
    FormularyLogisticsWorkflowRunner,
    SustainableRedistributionWorkflowRunner,
)
from aserona_agents.workflows.kpi_framework import (
    BusinessKpiRegistry,
    KpiMetricMetadata,
)


@pytest.fixture
def lifecycle_manager():
    return LifecycleManager()


# ---------------------------------------------------------------------------
# 1. Recommendation-to-Execution Lifecycle State Machine Tests
# ---------------------------------------------------------------------------

def test_lifecycle_happy_path_progression(lifecycle_manager):
    """Verifies complete deterministic 8-step lifecycle progression."""
    # 1. Create Draft
    envelope = lifecycle_manager.create_recommendation(
        recommendation_id="REC-TEST-001",
        workflow_type="ShortageMitigation",
        payload={"medicine": "Amoxicillin 500mg", "quantity": 1000},
    )
    assert envelope.current_state == LifecycleState.DRAFT

    # 2. Evidence Validation
    envelope = lifecycle_manager.transition_to_evidence_validation(
        envelope=envelope,
        evidence=[{"source": "INVENTORY_LEDGER", "stock": 200}],
        actor_id="AGENT-DEMAND-01",
        actor_role="ForecastingSystem",
        justification="Verified consumption ledger.",
    )
    assert envelope.current_state == LifecycleState.EVIDENCE_VALIDATION

    # 3. Constraint Validation
    envelope = lifecycle_manager.transition_to_constraint_validation(
        envelope=envelope,
        constraint_results=[{"constraint_name": "MinRetention", "satisfied": True}],
        actor_id="AGENT-DEMAND-01",
        actor_role="ForecastingSystem",
        justification="Verified minimum stock levels.",
    )
    assert envelope.current_state == LifecycleState.CONSTRAINT_VALIDATION

    # 4. Human Review
    envelope = lifecycle_manager.transition_to_human_review(
        envelope=envelope,
        reviewer_id="USR-PHARM-01",
        reviewer_role="FacilityManager",
        justification="Pharmacist reviewed proposal.",
    )
    assert envelope.current_state == LifecycleState.HUMAN_REVIEW

    # 5. Authorization
    envelope = lifecycle_manager.transition_to_authorization(
        envelope=envelope,
        authorizer_id="USR-PHARM-01",
        authorizer_role="FacilityManager",
        justification="Authorized transfer.",
    )
    assert envelope.current_state == LifecycleState.AUTHORIZATION

    # 6. Backend Execution
    envelope = lifecycle_manager.transition_to_backend_execution(
        envelope=envelope,
        execution_id="EXEC-TX-999",
        actor_id="USR-PHARM-01",
        actor_role="FacilityManager",
        justification="Executing backend transfer.",
    )
    assert envelope.current_state == LifecycleState.BACKEND_EXECUTION

    # 7. Result Verification
    envelope = lifecycle_manager.transition_to_result_verification(
        envelope=envelope,
        verification_details={"verified": True, "created": True},
        actor_id="USR-PHARM-01",
        actor_role="FacilityManager",
        justification="Verified created transfer ID.",
    )
    assert envelope.current_state == LifecycleState.RESULT_VERIFICATION

    # 8. Audit Closure
    envelope = lifecycle_manager.transition_to_audit_closure(
        envelope=envelope,
        closure_notes="Workflow sealed.",
        actor_id="USR-PHARM-01",
        actor_role="FacilityManager",
    )
    assert envelope.current_state == LifecycleState.AUDIT_CLOSURE
    assert len(envelope.audit_trail) == 7


def test_lifecycle_illegal_jump_prevention(lifecycle_manager):
    """Guards against illegal skipping of evidence or human review gates."""
    envelope = lifecycle_manager.create_recommendation(
        recommendation_id="REC-TEST-002",
        workflow_type="Redistribution",
        payload={"quantity": 500},
    )

    # Attempting to jump directly from DRAFT to AUTHORIZATION must raise ValueError
    with pytest.raises(ValueError, match="Illegal lifecycle transition"):
        lifecycle_manager.transition_to_authorization(
            envelope=envelope,
            authorizer_id="USR-01",
            authorizer_role="FacilityManager",
            justification="Premature approval bypass.",
        )


def test_lifecycle_role_authorization_enforcement(lifecycle_manager):
    """Unauthorized operational roles cannot grant approval."""
    envelope = lifecycle_manager.create_recommendation("REC-003", "Procurement", {})
    envelope.current_state = LifecycleState.HUMAN_REVIEW

    # StoreOfficer is not an authorized execution role
    with pytest.raises(PermissionError, match="not authorized to grant operational approval"):
        lifecycle_manager.transition_to_authorization(
            envelope=envelope,
            authorizer_id="USR-STORE-01",
            authorizer_role="StoreOfficer",
            justification="Attempted unpermitted approval.",
        )


# ---------------------------------------------------------------------------
# 2. Workflow A: Cold-Chain Incident Management Tests
# ---------------------------------------------------------------------------

def test_cold_chain_incident_workflow():
    """Telemetry excursion triggers incident, MKT calculation, and pharmacist disposition."""
    runner = ColdChainIncidentWorkflowRunner()

    # Temperature series with excursion (spikes to 12.5C for 45 mins)
    readings = [4.2, 4.5, 4.8, 12.5, 12.8, 12.2, 4.3]

    envelope = runner.process_incident(
        incident_id="INC-CC-2026-001",
        facility_id="FAC-COLOMBO-01",
        medicine_id="MED-INSULIN-01",
        medicine_name="Insulin Glargine 100 IU/mL",
        batch_number="LOT-INS-99",
        temperature_readings=readings,
    )

    assert envelope.payload["is_excursion"] is True
    assert envelope.payload["recommended_action"] == "QUARANTINE_FOR_REVIEW"
    assert envelope.current_state == LifecycleState.CONSTRAINT_VALIDATION

    # Pharmacist resolves disposition
    resolved = runner.resolve_disposition(
        envelope=envelope,
        disposition_action="QuarantineBatch",
        reviewer_id="CHIEF-PHARM-01",
        reviewer_role="ChiefPharmacist",
        justification="Excursion duration exceeded stability buffer. Quarantine for assay.",
    )

    assert resolved.current_state == LifecycleState.AUDIT_CLOSURE


# ---------------------------------------------------------------------------
# 3. Workflow B: Recall Containment Tests
# ---------------------------------------------------------------------------

def test_recall_containment_workflow():
    """Recall notice ingestion, GS1 validation, atomic batch quarantine across facilities."""
    runner = RecallContainmentWorkflowRunner()

    facility_stock = [
        {"facility_id": "FAC-01", "name": "Hospital North", "quantity_on_hand": 300},
        {"facility_id": "FAC-02", "name": "Hospital South", "quantity_on_hand": 200},
    ]

    envelope = runner.process_recall_notice(
        recall_notice_id="REC-WHO-2026-09",
        gtin="6291041500213",  # Valid GTIN-13
        batch_number="LOT-HEP-442",
        medicine_id="MED-HEPARIN",
        medicine_name="Heparin Sodium Injection",
        reason="Sub-potent active ingredient detected in benchmark batch.",
        facility_stock=facility_stock,
    )

    assert envelope.payload["total_units_affected"] == 500
    assert envelope.payload["facilities_affected_count"] == 2

    contained = runner.execute_and_contain(
        envelope=envelope,
        authorized_by_id="DIR-COMPLIANCE-01",
        authorized_by_role="ChiefComplianceOfficer",
    )

    assert contained.current_state == LifecycleState.AUDIT_CLOSURE


# ---------------------------------------------------------------------------
# 4. Workflow C: Epidemic Surge Prepositioning Tests
# ---------------------------------------------------------------------------

def test_epidemic_surge_workflow():
    """SEIR simulation generates buffer deficit and pre-positions stock respecting donor retention."""
    runner = EpidemicSurgeWorkflowRunner()

    donor_depots = [
        {
            "depot_id": "DEPOT-ALPHA",
            "depot_name": "Regional Buffer Depot Alpha",
            "available_stock": 5000,
            "daily_consumption": 20.0,
            "distance_km": 30.0,
        },
    ]

    envelope = runner.simulate_and_propose(
        signal_id="SURV-DENGUE-2026",
        pathogen="Dengue Serotype 2",
        r0=2.2,
        duration_days=30,
        daily_unit_consumption_per_patient=4.0,
        target_facility_id="CLINIC-HOTSPOT-01",
        current_on_hand=200,
        donor_depots=donor_depots,
    )

    assert envelope.payload["buffer_deficit"] > 0
    assert envelope.payload["proposed_transfer_quantity"] > 0
    assert "Preparedness scenario" in envelope.payload["caveat"]

    executed = runner.authorize_and_execute(
        envelope=envelope,
        authorizer_id="EPIDEMIC-COORD-01",
        authorizer_role="FacilityManager",
    )

    assert executed.current_state == LifecycleState.AUDIT_CLOSURE


# ---------------------------------------------------------------------------
# 5. Workflow D: Supplier Risk & Dual Sourcing Tests
# ---------------------------------------------------------------------------

def test_supplier_risk_dual_sourcing_workflow():
    """70/30 dual-sourcing allocation and dual authorization for orders exceeding $10,000."""
    runner = SupplierRiskWorkflowRunner()

    otif_history = [True, True, False, True, True, True, True, True, True, True]
    lead_times = [7.0, 8.0, 7.5, 9.0, 7.0, 8.5]

    envelope = runner.evaluate_and_split(
        procurement_request_id="PR-2026-881",
        medicine_id="MED-AMOXICILLIN",
        total_quantity=2000,  # 2000 units @ ~$10 = ~$20,000 -> exceeds $10,000 threshold
        primary_supplier_id="SUPPLIER-ALPHA",
        primary_otif_history=otif_history,
        primary_lead_times=lead_times,
        secondary_supplier_id="SUPPLIER-BETA",
    )

    assert envelope.payload["primary_allocated_quantity"] == 1400
    assert envelope.payload["secondary_allocated_quantity"] == 600
    assert envelope.payload["requires_dual_approval"] is True

    # Single approver must fail dual approval invariant
    with pytest.raises(ValueError, match="Dual approval invariant violation"):
        runner.authorize_and_execute(
            envelope=envelope,
            first_approver_id="MGR-PROC-01",
            first_approver_role="ProcurementManager",
            second_approver_id=None,
        )

    # Legitimate dual approval
    executed = runner.authorize_and_execute(
        envelope=envelope,
        first_approver_id="MGR-PROC-01",
        first_approver_role="ProcurementManager",
        second_approver_id="DIR-EXEC-02",
    )

    assert executed.current_state == LifecycleState.AUDIT_CLOSURE


# ---------------------------------------------------------------------------
# 6. Workflow E: Formulary Logistics Tests
# ---------------------------------------------------------------------------

def test_formulary_logistics_workflow():
    """ATC classification and multi-facility availability with pharmacist review requirement."""
    runner = FormularyLogisticsWorkflowRunner()

    network_stock = [
        {"facility_id": "FAC-01", "available_quantity": 400},
        {"facility_id": "FAC-02", "available_quantity": 150},
    ]

    envelope = runner.query_availability_and_alternatives(
        query_id="QRY-FORM-01",
        medicine_code="MED-CIPRO-500",
        generic_name="Ciprofloxacin",
        atc_code="J01MA02",
        network_inventory=network_stock,
    )

    assert envelope.payload["total_network_stock"] == 550
    assert envelope.payload["is_in_stock"] is True
    assert envelope.payload["pharmacist_approval_mandatory"] is True


# ---------------------------------------------------------------------------
# 7. Workflow F: Sustainable Redistribution Tests
# ---------------------------------------------------------------------------

def test_sustainable_redistribution_workflow():
    """GLEC v3.0 / ISO 14083 carbon accounting with donor retention threshold."""
    runner = SustainableRedistributionWorkflowRunner()

    candidate_batches = [
        {"batch_id": "B-01", "batch_number": "LOT-FEFO-1", "expiry_date": "2026-08-01", "quantity": 400, "is_quarantined": False},
        {"batch_id": "B-02", "batch_number": "LOT-FEFO-2", "expiry_date": "2026-12-01", "quantity": 300, "is_quarantined": False},
    ]

    envelope = runner.evaluate_and_propose(
        redistribution_id="REDIST-ECO-01",
        source_facility_id="FAC-DONOR-01",
        destination_facility_id="FAC-RECIPIENT-02",
        medicine_id="MED-PARACETAMOL",
        requested_quantity=200,
        route_distance_km=150.0,
        donor_stock=1000,
        donor_daily_burn=10.0,
        candidate_batches=candidate_batches,
    )

    assert envelope.payload["emissions_savings_co2e_kg"] > 0
    assert envelope.payload["donor_retention_days"] >= 30.0

    executed = runner.authorize_and_execute(
        envelope=envelope,
        authorized_by_id="FAC-MGR-01",
        authorized_by_role="FacilityManager",
    )

    assert executed.current_state == LifecycleState.AUDIT_CLOSURE


def test_sustainable_redistribution_donor_safety_violation():
    """Redistribution rejected if donor retention falls below 30 days buffer."""
    runner = SustainableRedistributionWorkflowRunner()

    candidate_batches = [
        {"batch_id": "B-01", "batch_number": "LOT-1", "expiry_date": "2026-08-01", "quantity": 500, "is_quarantined": False},
    ]

    # Donor has 500 units, burn rate is 20/day -> 25 days initial stock.
    # Transferring 100 would leave 400 units -> 20 days buffer -> violates 30-day minimum
    with pytest.raises(ValueError, match="Donor retention invariant violation"):
        runner.evaluate_and_propose(
            redistribution_id="REDIST-FAIL-01",
            source_facility_id="FAC-DONOR-01",
            destination_facility_id="FAC-RECIPIENT-02",
            medicine_id="MED-PARACETAMOL",
            requested_quantity=100,
            route_distance_km=150.0,
            donor_stock=500,
            donor_daily_burn=20.0,
            candidate_batches=candidate_batches,
        )


# ---------------------------------------------------------------------------
# 8. Business KPI Framework & Operational Metadata Tests
# ---------------------------------------------------------------------------

def test_kpi_registry_contains_complete_metadata():
    """All 10 KPIs define formulas, owners, hypotheses/targets, and caveats."""
    registry = BusinessKpiRegistry()
    metrics = registry.get_all_metrics()

    assert len(metrics) == 10

    for m in metrics:
        assert m.name.strip() != ""
        assert m.category.strip() != ""
        assert m.formula.strip() != ""
        assert m.numerator_description.strip() != ""
        assert m.denominator_description.strip() != ""
        assert m.data_source.strip() != ""
        assert m.operational_owner.strip() != ""
        assert m.limitations_and_caveats.strip() != ""
        assert m.target_status == "HypothesisTargetPendingVerification"

    otif_kpi = registry.get_metric("SUPPLIER_OTIF_RATE")
    assert otif_kpi.target_value == 94.0

    recall_time_kpi = registry.get_metric("RECALL_CONTAINMENT_TIME_HOURS")
    assert recall_time_kpi.target_value == 4.0

    carbon_kpi = registry.get_metric("SUSTAINABLE_REDISTRIBUTION_CO2E_SAVINGS")
    assert carbon_kpi.target_value == 28.0
