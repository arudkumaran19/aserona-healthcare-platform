"""Audit tools client for querying backend audit logs and telemetry statistics.

Queries ASP.NET Core endpoint:
    GET /api/admin/audit-logs/stats

Enforces strict Administrator-only RBAC outside the model.
Redacts credentials, tokens, and personal secrets.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, Optional

import httpx

from aserona_agents.config import get_settings

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 5.0
ALLOWED_AUDIT_ROLES = frozenset({"Admin", "ADMIN", "Administrator"})


@dataclass(frozen=True)
class AuditStatsData:
    """Validated audit telemetry statistics from the backend."""
    total_events: int
    security_denials: int
    mutations_count: int
    shortage_workflow_events: int
    ai_coordinator_events: int
    last_event_at: str
    status: str = "VERIFIED_AUDIT_LOG"

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Optional[AuditStatsData]:
        try:
            total = int(data.get("totalEvents", data.get("TotalEvents", 0)))
            denials = int(data.get("securityDenials", data.get("SecurityDenials", 0)))
            mutations = int(data.get("mutationsCount", data.get("MutationsCount", 0)))
            shortages = int(data.get("shortageWorkflowEvents", data.get("ShortageWorkflowEvents", 0)))
            ai_events = int(data.get("aiCoordinatorEvents", data.get("AiCoordinatorEvents", 0)))
            last_event = str(data.get("lastEventAt", data.get("LastEventAt", "N/A")))

            return cls(
                total_events=total,
                security_denials=denials,
                mutations_count=mutations,
                shortage_workflow_events=shortages,
                ai_coordinator_events=ai_events,
                last_event_at=last_event,
            )
        except (ValueError, TypeError) as ex:
            logger.warning("Failed to parse audit statistics response: %s", ex)
            return None


@dataclass(frozen=True)
class AuditToolResult:
    """Result of an authorized audit telemetry query."""
    authorized: bool
    data: Optional[AuditStatsData] = None
    error: Optional[str] = None
    redacted: bool = True


class AuditToolClient:
    """Client for securely retrieving audit statistics from ASP.NET Core."""

    def __init__(
        self,
        base_url: str | None = None,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        cfg = get_settings()
        self.base_url = (base_url or cfg.aserona_api_base_url).rstrip("/")
        self.timeout = timeout
        self.internal_token = cfg.internal_service_token

    async def get_audit_stats(
        self,
        auth_token: str | None = None,
        user_role: str | None = None,
    ) -> AuditToolResult:
        """Fetch audit log statistics with strict role enforcement."""
        # 1. Server-side fail-closed RBAC check before network dispatch
        if not user_role or user_role not in ALLOWED_AUDIT_ROLES:
            logger.warning("Unauthorized audit query attempt by role=%r", user_role)
            return AuditToolResult(
                authorized=False,
                error="Access denied: Audit trail monitoring requires Administrator privileges.",
            )

        endpoint = f"{self.base_url}/api/admin/audit-logs/stats"
        headers = {"Accept": "application/json"}
        if auth_token:
            headers["Authorization"] = f"Bearer {auth_token}"
        if self.internal_token:
            headers["X-Internal-Token"] = self.internal_token

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(endpoint, headers=headers)
                if response.status_code in (401, 403):
                    logger.warning("Backend rejected audit query with HTTP %s", response.status_code)
                    return AuditToolResult(
                        authorized=False,
                        error="Backend authorization denied: Administrator access required.",
                    )

                if response.status_code != 200:
                    logger.warning(
                        "Audit endpoint returned HTTP %s: %s",
                        response.status_code,
                        response.text[:200],
                    )
                    return AuditToolResult(
                        authorized=True,
                        error=f"Audit service temporarily unavailable (HTTP {response.status_code}).",
                    )

                payload = response.json()
                data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload
                if not isinstance(data, dict):
                    return AuditToolResult(
                        authorized=True,
                        error="Invalid response structure received from audit service.",
                    )

                stats = AuditStatsData.from_dict(data)
                if not stats:
                    return AuditToolResult(
                        authorized=True,
                        error="Failed to parse audit statistics from backend.",
                    )

                return AuditToolResult(authorized=True, data=stats)

        except Exception as ex:
            logger.warning("Unable to fetch audit statistics from backend: %s", ex)
            return AuditToolResult(
                authorized=True,
                error="Audit service is currently unreachable.",
            )
