"""Tests for Stage D: Multi-Tenant AI Agent Isolation & Tool Boundaries."""

import pytest
from aserona_agents.safety.rbac import extract_tenant_context, create_signed_jwt
from aserona_agents.safety.tool_guard import (
    ToolGuard,
    ToolNotAllowedError,
    ToolParameterError,
    SUPPLIER_PROHIBITED_TOOLS,
)


def test_extract_tenant_context_supplier():
    claims = {
        "sub": "user-123",
        "email": "supplier@aserona.com",
        "role": "SupplierOfficer",
        "tenant_type": "Supplier",
        "supplier_id": "d1000001-0000-4000-8000-000000000001",
    }
    ctx = extract_tenant_context(claims)
    assert ctx["tenant_type"] == "Supplier"
    assert ctx["supplier_id"] == "d1000001-0000-4000-8000-000000000001"
    assert ctx["facility_id"] is None
    assert ctx["is_global"] is False


def test_extract_tenant_context_hospital():
    claims = {
        "sub": "user-456",
        "email": "manager@aserona.com",
        "role": "FacilityManager",
        "tenant_type": "Hospital",
        "facility_id": "11111111-1111-1111-1111-111111111111",
        "facility_scope": ["11111111-1111-1111-1111-111111111111", "88888888-8888-8888-8888-888888888888"],
    }
    ctx = extract_tenant_context(claims)
    assert ctx["tenant_type"] == "Hospital"
    assert ctx["facility_id"] == "11111111-1111-1111-1111-111111111111"
    assert "88888888-8888-8888-8888-888888888888" in ctx["facility_scope"]
    assert ctx["is_global"] is False


def test_supplier_tenant_prohibited_from_internal_tools():
    supplier_ctx = {
        "tenant_type": "Supplier",
        "supplier_id": "d1000001-0000-4000-8000-000000000001",
        "facility_id": None,
        "is_global": False,
    }
    guard = ToolGuard("inventory_audit", tenant_context=supplier_ctx)

    for prohibited_tool in ["getInventory", "getBatchDetails", "getExpiringBatches", "auditFacilityStock"]:
        assert not guard.is_allowed(prohibited_tool)
        with pytest.raises(ToolNotAllowedError) as exc_info:
            guard.enforce(prohibited_tool)
        assert "Suppliers are strictly prohibited" in str(exc_info.value)


def test_supplier_tenant_cross_tenant_parameter_rejected():
    supplier_ctx = {
        "tenant_type": "Supplier",
        "supplier_id": "d1000001-0000-4000-8000-000000000001",
        "facility_id": None,
        "is_global": False,
    }
    guard = ToolGuard("procurement_validation", tenant_context=supplier_ctx)

    # Valid matching supplier_id passes
    guard.validate_parameters("getSupplierQuotes", {"supplier_id": "d1000001-0000-4000-8000-000000000001"})

    # Mismatched cross-tenant supplier_id fails closed
    with pytest.raises(ToolParameterError) as exc_info:
        guard.validate_parameters("getSupplierQuotes", {"supplier_id": "d1000002-0000-4000-8000-000000000002"})
    assert "Cross-tenant access violation: supplier_id mismatch" in str(exc_info.value)


def test_hospital_tenant_cross_facility_parameter_rejected():
    hospital_ctx = {
        "tenant_type": "Hospital",
        "facility_id": "11111111-1111-1111-1111-111111111111",
        "facility_scope": ["11111111-1111-1111-1111-111111111111"],
        "supplier_id": None,
        "is_global": False,
    }
    guard = ToolGuard("inventory_audit", tenant_context=hospital_ctx)

    # Authorized facility passes
    guard.validate_parameters("getInventory", {"facility_id": "11111111-1111-1111-1111-111111111111"})

    # Unauthorized facility fails closed
    with pytest.raises(ToolParameterError) as exc_info:
        guard.validate_parameters("getInventory", {"facility_id": "99999999-9999-9999-9999-999999999999"})
    assert "Cross-facility access violation" in str(exc_info.value)


def test_admin_global_scope_bypasses_tenant_parameter_clamps():
    admin_ctx = {
        "tenant_type": "RegulatoryAuthority",
        "facility_id": None,
        "supplier_id": None,
        "facility_scope": [],
        "is_global": True,
    }
    guard = ToolGuard("inventory_audit", tenant_context=admin_ctx)

    # Admin can audit any facility without restriction
    guard.validate_parameters("getInventory", {"facility_id": "99999999-9999-9999-9999-999999999999"})
    guard.validate_parameters("getSupplierQuotes", {"supplier_id": "d1000002-0000-4000-8000-000000000002"})
