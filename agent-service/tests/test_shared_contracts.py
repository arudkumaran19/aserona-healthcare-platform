"""Automated tests for Aserona Shared Contracts and Error Models (Phase 2)."""

import pytest
from datetime import datetime, timezone
from aserona_agents.models.error_models import (
    AseronaError,
    ErrorCategory,
    FieldValidationError,
    AseronaException,
)
from aserona_agents.models.shared_contracts import (
    CoordinatorRequest,
    CoordinatorResponse,
    TaskResultStatus,
)


def test_coordinator_request_serialization():
    """Verify CoordinatorRequest assigns default IDs and parameters safely."""
    req = CoordinatorRequest(message="Check Amoxicillin stock at Colombo General Hospital")
    assert req.request_id.startswith("req-")
    assert req.locale == "en-US"
    assert req.parameters == {}

    data = req.model_dump()
    assert data["message"] == "Check Amoxicillin stock at Colombo General Hospital"
    assert data["request_id"] == req.request_id


def test_coordinator_response_serialization_with_task_result_status():
    """Verify CoordinatorResponse serializes TaskResultStatus correctly."""
    resp = CoordinatorResponse(
        request_id="req-12345",
        task_id="task-abcdef",
        result_status=TaskResultStatus.SUCCESS,
        message="Stock is sufficient across all wards.",
        verified_facts=["Current on-hand stock: 500 units"],
    )
    assert resp.result_status == TaskResultStatus.SUCCESS
    data = resp.model_dump()
    assert data["result_status"] == "SUCCESS"
    assert len(data["verified_facts"]) == 1


def test_error_models_and_categories():
    """Verify AseronaError captures canonical categories and field errors."""
    err = AseronaError(
        code="INVALID_QUANTITY",
        category=ErrorCategory.INVALID_TOOL_ARGUMENTS,
        message="Requested quantity must be greater than zero.",
        field_errors=[
            FieldValidationError(field="quantity", message="Value cannot be negative", rejected_value=-10)
        ],
        is_retryable=False,
    )
    assert err.category == ErrorCategory.INVALID_TOOL_ARGUMENTS
    assert err.is_retryable is False
    assert len(err.field_errors) == 1
    assert err.field_errors[0].field == "quantity"


def test_custom_exception_to_error_model():
    """Verify AseronaException converts cleanly to public AseronaError model."""
    exc = AseronaException(
        code="RESOURCE_EXHAUSTED",
        category=ErrorCategory.DATA_UNAVAILABLE,
        message="Historical consumption data unavailable for facility.",
        is_retryable=True,
        details={"facility_id": "fac-001"},
    )
    model = exc.to_error_model()
    assert model.code == "RESOURCE_EXHAUSTED"
    assert model.category == ErrorCategory.DATA_UNAVAILABLE
    assert model.is_retryable is True
    assert model.details["facility_id"] == "fac-001"
