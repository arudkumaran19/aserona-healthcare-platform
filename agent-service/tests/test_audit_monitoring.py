"""Tests for Phase 5B: Security & Audit Monitoring Coordinator Integration."""

from __future__ import annotations

import pytest
from unittest.mock import AsyncMock, patch, MagicMock

from aserona_agents.tools.audit_tools import AuditToolClient, AuditStatsData, AuditToolResult
from aserona_agents.orchestration.graph import CoordinatorWorkflow


@pytest.mark.asyncio
async def test_audit_tool_client_rejects_unauthorized_roles():
    """Verify non-admin roles are rejected server-side without network calls."""
    client = AuditToolClient()

    for unauthorized_role in ["StoreOfficer", "SupplierOfficer", "Pharmacist", "", None]:
        res = await client.get_audit_stats(user_role=unauthorized_role)
        assert res.authorized is False
        assert res.data is None
        assert "Administrator privileges" in (res.error or "")


@pytest.mark.asyncio
async def test_audit_tool_client_authorized_success():
    """Verify admin role parses valid backend stats correctly."""
    mock_payload = {
        "data": {
            "totalEvents": 1420,
            "securityDenials": 8,
            "mutationsCount": 350,
            "shortageWorkflowEvents": 45,
            "aiCoordinatorEvents": 128,
            "lastEventAt": "2026-10-24T18:00:00Z",
        }
    }

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = mock_payload

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_resp
        client = AuditToolClient(base_url="http://test-api")
        res = await client.get_audit_stats(auth_token="admin-token", user_role="Admin")

        assert res.authorized is True
        assert res.error is None
        assert res.data is not None
        assert res.data.total_events == 1420
        assert res.data.security_denials == 8
        assert res.data.mutations_count == 350


@pytest.mark.asyncio
async def test_audit_tool_client_backend_forbidden():
    """Verify backend 403 returns unauthorized error safely."""
    mock_resp = MagicMock()
    mock_resp.status_code = 403

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_resp
        client = AuditToolClient(base_url="http://test-api")
        res = await client.get_audit_stats(auth_token="token", user_role="Admin")

        assert res.authorized is False
        assert "Administrator access required" in (res.error or "")


@pytest.mark.asyncio
async def test_coordinator_audit_flow_unauthorized_user():
    """Verify coordinator refuses audit queries when user is not Administrator."""
    wf = CoordinatorWorkflow()
    graph = wf.build_graph()

    state = {
        "objective": "Show me the security audit logs and denial statistics",
        "task_id": "test-task-1",
        "user_role": "StoreOfficer",  # Non-admin
    }

    res = await graph.ainvoke(state, config={"configurable": {"thread_id": "test-task-1"}})
    assert res["intent"] == "AuditTrailQuery"
    assert "Access Denied" in res["final_recommendation"]
    assert res["status"] == "SUCCESS"


@pytest.mark.asyncio
async def test_coordinator_audit_flow_authorized_admin():
    """Verify coordinator synthesizes audit summary for authorized Administrator."""
    mock_stats = AuditStatsData(
        total_events=500,
        security_denials=3,
        mutations_count=120,
        shortage_workflow_events=25,
        ai_coordinator_events=60,
        last_event_at="2026-10-24T19:30:00Z",
    )

    with patch.object(
        AuditToolClient,
        "get_audit_stats",
        new_callable=AsyncMock,
        return_value=AuditToolResult(authorized=True, data=mock_stats),
    ):
        wf = CoordinatorWorkflow()
        graph = wf.build_graph()

        state = {
            "objective": "Show me the security audit logs and stats",
            "task_id": "test-task-2",
            "user_role": "Admin",
        }

        res = await graph.ainvoke(state, config={"configurable": {"thread_id": "test-task-1"}})
        assert res["intent"] == "AuditTrailQuery"
        assert res["status"] == "SUCCESS"
        assert "**Total System Audit Events**: 500" in res["final_recommendation"]
        assert "**Security Denials Recorded**: 3" in res["final_recommendation"]
        assert "redacted" in res["final_recommendation"]
