"""Automated tests for Aserona Capability Registry (Phase 2)."""

import pytest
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
from aserona_agents.registry.capability_registry import (
    CapabilityRegistry,
    get_capability_registry,
)


def test_registry_contains_thirteen_audited_capabilities():
    """Verify all 13 capabilities from Phase 1 audit and specialist capabilities are registered."""
    registry = get_capability_registry()
    all_caps = registry.list_all()
    assert len(all_caps) >= 13

    expected_ids = {
        "inventory.stock_query",
        "demand.shortage_analysis",
        "redistribution.planning",
        "procurement.policy_validation",
        "inventory.expiry_prevention",
        "procurement.supplier_risk",
        "logistics.route_optimization",
        "intelligence.forecast_calibration",
        "security.audit_monitoring",
        "delivery.tracking",
        "nlp.coordinator_query",
        "reporting.insights",
        "safety.boundary_handling",
    }
    registered_ids = {c.id for c in all_caps}
    assert expected_ids.issubset(registered_ids)


def test_registry_prevents_duplicate_identifiers():
    """Verify registry rejects duplicate capability registration."""
    registry = CapabilityRegistry()
    duplicate_cap = CapabilityDefinition(
        id="inventory.stock_query",
        name="Duplicate Stock Query",
        description="Duplicate description",
        owner="TestOwner",
    )
    with pytest.raises(ValueError, match="Duplicate capability identifier"):
        registry.register(duplicate_cap)


def test_registry_rejects_empty_identifier():
    """Verify registry rejects empty capability ID."""
    registry = CapabilityRegistry()
    invalid_cap = CapabilityDefinition(
        id="",
        name="Empty ID",
        description="Description",
        owner="TestOwner",
    )
    with pytest.raises(ValueError, match="cannot be empty"):
        registry.register(invalid_cap)


def test_operational_status_grading():
    """Verify operational vs partially implemented capabilities match Phase 1 findings."""
    registry = get_capability_registry()

    # Fully operational capabilities
    assert registry.is_operational("inventory.stock_query") is True
    assert registry.is_operational("demand.shortage_analysis") is True
    assert registry.is_operational("redistribution.planning") is True
    assert registry.is_operational("procurement.policy_validation") is True
    assert registry.is_operational("inventory.expiry_prevention") is True
    assert registry.is_operational("intelligence.forecast_calibration") is True
    assert registry.is_operational("security.audit_monitoring") is True
    assert registry.is_operational("delivery.tracking") is True
    assert registry.is_operational("nlp.coordinator_query") is True
    assert registry.is_operational("safety.boundary_handling") is True

    # Operational capabilities promoted in Phase 4
    assert registry.is_operational("procurement.supplier_risk") is True
    assert registry.is_operational("logistics.route_optimization") is True

    # Operational capabilities promoted in Phase 5
    assert registry.is_operational("reporting.insights") is True

    # Specialist capabilities added in Package 06
    assert registry.is_operational("specialist.cold_chain_compliance") is True
    assert registry.is_operational("specialist.epidemic_surge") is True
    assert registry.is_operational("specialist.recall_containment") is True
    assert registry.is_operational("specialist.supplier_risk_intelligence") is True
    assert registry.is_operational("specialist.formulary_logistics") is True
    assert registry.is_operational("specialist.eco_logistics") is True

    operational_caps = registry.list_operational()
    assert len(operational_caps) == 19


def test_missing_capability_fails_safely():
    """Verify querying an unregistered capability raises CapabilityNotFoundError."""
    registry = get_capability_registry()
    with pytest.raises(CapabilityNotFoundError) as exc_info:
        registry.get("nonexistent.capability")
    assert "nonexistent.capability" in str(exc_info.value)
    assert exc_info.value.code == "CAPABILITY_NOT_FOUND"


def test_non_operational_capability_execution_rejected():
    """Verify attempting to execute a partially implemented capability fails closed."""
    registry = get_capability_registry()
    from aserona_agents.registry.capability_models import (
        CapabilityClassification,
        CapabilityDefinition,
        CapabilityRiskTier,
        CapabilityStatus,
    )
    partial_cap = CapabilityDefinition(
        id="experimental.synthetic_trial",
        name="Experimental Synthetic Trial",
        description="Non-operational preview capability.",
        owner="TestingAgent",
        supported_intents=["TestIntent"],
        required_fields=[],
        required_permissions=["Admin"],
        classification=CapabilityClassification.READ_ONLY,
        risk_tier=CapabilityRiskTier.LOW_READ_ONLY,
        dependencies=[],
        status=CapabilityStatus.PARTIALLY_IMPLEMENTED,
        version="0.1.0",
    )
    registry.register(partial_cap)
    with pytest.raises(CapabilityNotOperationalError) as exc_info:
        registry.validate_capability_execution("experimental.synthetic_trial")
    assert exc_info.value.code == "CAPABILITY_NOT_OPERATIONAL"
    assert "experimental.synthetic_trial" in str(exc_info.value)


def test_read_only_capability_boundary_enforced():
    """Verify attempting write operations on a read-only capability raises ReadOnlyBreachError."""
    registry = get_capability_registry()
    with pytest.raises(ReadOnlyBreachError) as exc_info:
        registry.validate_capability_execution("inventory.stock_query", is_write_operation=True)
    assert exc_info.value.code == "READ_ONLY_BREACH"


def test_state_changing_capability_permits_write():
    """Verify state-changing capability (redistribution.planning) permits write proposals."""
    registry = get_capability_registry()
    cap = registry.validate_capability_execution("redistribution.planning", is_write_operation=True)
    assert cap.classification == CapabilityClassification.STATE_CHANGING
    assert cap.requires_approval is True


def test_filter_capabilities_by_intent():
    """Verify filtering capabilities by supported operational intent."""
    registry = get_capability_registry()
    shortage_caps = registry.list_by_intent("ShortageResolution")
    shortage_cap_ids = {c.id for c in shortage_caps}

    assert "demand.shortage_analysis" in shortage_cap_ids
    assert "redistribution.planning" in shortage_cap_ids
    assert "procurement.policy_validation" in shortage_cap_ids
