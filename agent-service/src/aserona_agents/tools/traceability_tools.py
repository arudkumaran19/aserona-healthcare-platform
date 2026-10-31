"""Traceability and Compliance tools client for querying backend GS1, EPCIS, and compliance governance.

Queries ASP.NET Core endpoints:
    GET /api/traceability/products/verify
    GET /api/epcis/v2/events
    GET /api/compliance/audit/integrity/verify
    GET /api/compliance/policies/effective

Enforces:
    1. Read-only operation: No AI agent can mutate inventory, receiving, or compliance state.
    2. Non-Clinical Invariant: No clinical decision support, dosage, or medicine substitution.
    3. No Autonomous Certification: Explains readiness without claiming official regulatory certification.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, Optional

import httpx

from aserona_agents.config import get_settings

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 5.0
LEGAL_DISCLAIMER = (
    "Aserona provides technical capabilities and verifiable records for supply chain interoperability. "
    "This explanation does not constitute legal or regulatory certification (such as FDA DSCSA or 21 CFR Part 11). "
    "Aserona strictly governs logistics, batches, and serialized items, and does not provide clinical decisions or prescribing advice."
)


@dataclass(frozen=True)
class SerializedVerificationResult:
    is_valid: bool
    status: str
    gtin: str
    serial_number: str
    batch_number: Optional[str]
    expiry_date: Optional[str]
    disposition: Optional[str]
    message: str
    disclaimer: str = LEGAL_DISCLAIMER


@dataclass(frozen=True)
class AuditIntegritySummary:
    is_valid: bool
    total_records_checked: int
    last_sequence_number: int
    merkle_root: str
    discrepancy_details: Optional[str]
    disclaimer: str = LEGAL_DISCLAIMER


@dataclass(frozen=True)
class TraceabilityToolResult:
    authorized: bool
    success: bool
    data: Optional[Any] = None
    error: Optional[str] = None
    disclaimer: str = LEGAL_DISCLAIMER


class TraceabilityToolClient:
    """Client for querying traceability, EPCIS, and compliance data from ASP.NET Core."""

    def __init__(
        self,
        base_url: str | None = None,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        cfg = get_settings()
        self.base_url = (base_url or cfg.aserona_api_base_url).rstrip("/")
        self.timeout = timeout
        self.internal_token = cfg.internal_service_token

    async def verify_serialized_unit(
        self,
        gtin: str,
        serial_number: str,
        auth_token: str | None = None,
    ) -> TraceabilityToolResult:
        """Verify a serialized medicine unit against backend pharmaceutical traceability ledger."""
        endpoint = f"{self.base_url}/api/traceability/products/verify"
        params = {"gtin": gtin, "serialNumber": serial_number}
        headers = {"Accept": "application/json"}
        if auth_token:
            headers["Authorization"] = f"Bearer {auth_token}"
        if self.internal_token:
            headers["X-Internal-Token"] = self.internal_token

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(endpoint, params=params, headers=headers)
                if response.status_code in (401, 403):
                    return TraceabilityToolResult(
                        authorized=False,
                        success=False,
                        error="Unauthorized: Access denied for traceability verification.",
                    )

                if response.status_code == 404:
                    return TraceabilityToolResult(
                        authorized=True,
                        success=False,
                        data=SerializedVerificationResult(
                            is_valid=False,
                            status="SUSPECT",
                            gtin=gtin,
                            serial_number=serial_number,
                            batch_number=None,
                            expiry_date=None,
                            disposition="Suspect / Unregistered",
                            message="Serial number not found in authorized commissioning repository. Route to physical inspection.",
                        ),
                    )

                if response.status_code != 200:
                    return TraceabilityToolResult(
                        authorized=True,
                        success=False,
                        error=f"Traceability service returned HTTP {response.status_code}.",
                    )

                payload = response.json()
                data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload

                res = SerializedVerificationResult(
                    is_valid=bool(data.get("isValid", True)),
                    status=str(data.get("status", "COMMISSIONED")),
                    gtin=str(data.get("gtin", gtin)),
                    serial_number=str(data.get("serialNumber", serial_number)),
                    batch_number=data.get("batchNumber"),
                    expiry_date=data.get("expiryDate"),
                    disposition=data.get("currentDisposition"),
                    message=str(data.get("verificationMessage", "Verified in commissioning database.")),
                )
                return TraceabilityToolResult(authorized=True, success=True, data=res)

        except Exception as ex:
            logger.warning("Traceability verification error: %s", ex)
            return TraceabilityToolResult(
                authorized=True,
                success=False,
                error="Traceability verification service is currently unreachable.",
            )

    async def verify_audit_hash_chain(
        self,
        auth_token: str | None = None,
    ) -> TraceabilityToolResult:
        """Verify the cryptographic integrity of the append-only SHA-256 audit hash chain."""
        endpoint = f"{self.base_url}/api/compliance/audit/integrity/verify"
        headers = {"Accept": "application/json"}
        if auth_token:
            headers["Authorization"] = f"Bearer {auth_token}"
        if self.internal_token:
            headers["X-Internal-Token"] = self.internal_token

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(endpoint, headers=headers)
                if response.status_code in (401, 403):
                    return TraceabilityToolResult(
                        authorized=False,
                        success=False,
                        error="Unauthorized: Access denied for audit chain verification.",
                    )

                if response.status_code != 200:
                    return TraceabilityToolResult(
                        authorized=True,
                        success=False,
                        error=f"Audit integrity service returned HTTP {response.status_code}.",
                    )

                payload = response.json()
                data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload

                summary = AuditIntegritySummary(
                    is_valid=bool(data.get("isValid", False)),
                    total_records_checked=int(data.get("totalRecordsChecked", 0)),
                    last_sequence_number=int(data.get("lastSequenceNumber", 0)),
                    merkle_root=str(data.get("expectedMerkleRoot", "")),
                    discrepancy_details=data.get("discrepancyDetails"),
                )
                return TraceabilityToolResult(authorized=True, success=True, data=summary)

        except Exception as ex:
            logger.warning("Audit chain verification error: %s", ex)
            return TraceabilityToolResult(
                authorized=True,
                success=False,
                error="Audit integrity service is currently unreachable.",
            )

