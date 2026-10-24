"""Tests for Supplier Performance and Risk Analysis Capability.

Covers:
1. Deterministic metric calculation (on-time rate, lead time variance, fulfillment).
2. Data quality caveats (sample size < 3, delivery window variance).
3. Risk tier categorization (LOW, MEDIUM, HIGH, INSUFFICIENT_DATA).
4. Local deterministic fallback when backend is unavailable.
5. Human-readable non-fabricated summary formatting.
6. Integration with ProcurementValidationAgent.
"""

from unittest.mock import AsyncMock
import pytest

from aserona_agents.agents.procurement_validation_agent import ProcurementValidationAgent
from aserona_agents.models.agent_models import ActionType, ProcurementAction
from aserona_agents.tools.supplier_risk_tools import (
    SupplierPerformanceMetrics,
    calculate_supplier_performance,
)


@pytest.mark.asyncio
async def test_supplier_performance_insufficient_data():
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "sup-001",
        "supplierName": "Emerging Pharma",
        "statedLeadTimeDays": 5,
        "totalOrders": 1,
        "completedDeliveries": 1,
        "onTimeDeliveries": 1,
        "onTimeDeliveryRate": 1.0,
        "averageLeadTimeDays": 5.0,
        "leadTimeVarianceDays": 0.0,
        "fulfillmentRate": 1.0,
        "cancelledOrders": 0,
        "riskTier": "INSUFFICIENT_DATA",
        "dataQualityCaveats": ["Limited observation history: 1 total purchase orders (minimum 3 required)."],
    })

    metrics = await calculate_supplier_performance("sup-001", procurement_backend=mock_backend)

    assert metrics.supplier_id == "sup-001"
    assert metrics.supplier_name == "Emerging Pharma"
    assert metrics.risk_tier == "INSUFFICIENT_DATA"
    assert metrics.is_reliable() is False
    assert len(metrics.data_quality_caveats) == 1
    assert "Limited observation history" in metrics.data_quality_caveats[0]


@pytest.mark.asyncio
async def test_supplier_performance_low_risk_reliable():
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "sup-002",
        "supplierName": "National Medical Supplies",
        "statedLeadTimeDays": 3,
        "totalOrders": 10,
        "completedDeliveries": 10,
        "onTimeDeliveries": 10,
        "onTimeDeliveryRate": 1.0,
        "averageLeadTimeDays": 2.8,
        "leadTimeVarianceDays": 0.2,
        "fulfillmentRate": 1.0,
        "cancelledOrders": 0,
        "riskTier": "LOW",
        "dataQualityCaveats": [],
    })

    metrics = await calculate_supplier_performance("sup-002", procurement_backend=mock_backend)

    assert metrics.risk_tier == "LOW"
    assert metrics.is_reliable() is True
    assert metrics.on_time_delivery_rate == 1.0
    summary = metrics.format_summary()
    assert "Risk Classification**: LOW" in summary
    assert "100.0%" in summary


@pytest.mark.asyncio
async def test_supplier_performance_high_risk_unreliable():
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "sup-003",
        "supplierName": "Unreliable Logistics Ltd",
        "statedLeadTimeDays": 4,
        "totalOrders": 8,
        "completedDeliveries": 5,
        "onTimeDeliveries": 2,
        "onTimeDeliveryRate": 0.4,
        "averageLeadTimeDays": 8.5,
        "leadTimeVarianceDays": 6.2,
        "fulfillmentRate": 0.625,
        "cancelledOrders": 3,
        "riskTier": "HIGH",
        "dataQualityCaveats": [
            "Critical risk profile: on-time delivery rate is 40.0%",
            "3 purchase order(s) were cancelled or rejected.",
        ],
    })

    metrics = await calculate_supplier_performance("sup-003", procurement_backend=mock_backend)

    assert metrics.risk_tier == "HIGH"
    assert metrics.is_reliable() is False
    assert metrics.cancelled_orders == 3
    assert len(metrics.data_quality_caveats) == 2


@pytest.mark.asyncio
async def test_supplier_performance_local_fallback_when_backend_fails():
    mock_backend = AsyncMock()
    mock_backend.get_supplier_performance = AsyncMock(side_effect=RuntimeError("Connection refused"))

    metrics = await calculate_supplier_performance("sup-offline", procurement_backend=mock_backend)

    assert metrics.supplier_id == "sup-offline"
    assert metrics.risk_tier == "INSUFFICIENT_DATA"
    assert metrics.is_reliable() is False
    assert "local scope" in metrics.data_quality_caveats[0].lower()


@pytest.mark.asyncio
async def test_procurement_agent_supplier_risk_integration():
    mock_backend = AsyncMock()
    mock_backend.get_suppliers = AsyncMock(return_value=[
        {"id": "sup-100", "name": "Apex Healthcare", "isActive": True, "leadTimeDays": 4}
    ])
    mock_backend.get_supplier_performance = AsyncMock(return_value={
        "supplierId": "sup-100",
        "supplierName": "Apex Healthcare",
        "statedLeadTimeDays": 4,
        "totalOrders": 5,
        "completedDeliveries": 5,
        "onTimeDeliveries": 5,
        "onTimeDeliveryRate": 1.0,
        "averageLeadTimeDays": 3.5,
        "leadTimeVarianceDays": 0.5,
        "fulfillmentRate": 1.0,
        "cancelledOrders": 0,
        "riskTier": "LOW",
        "dataQualityCaveats": [],
    })

    agent = ProcurementValidationAgent(enable_llm=False)
    action = ProcurementAction(
        action_type=ActionType.ASK,
        payload={"question": "What is the supplier risk rating for Apex Healthcare?"},
    )

    result = await agent.run(action, backend=mock_backend)

    assert result.answer is not None
    assert "Apex Healthcare" in result.answer
    assert "LOW" in result.answer
    assert len(result.insights) == 1
    assert result.insights[0].kind == "supplier_performance"
