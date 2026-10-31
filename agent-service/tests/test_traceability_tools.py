"""Tests for Phase 09: Agentic AI Traceability & Compliance Integration."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from aserona_agents.tools.traceability_tools import (
    TraceabilityToolClient,
    SerializedVerificationResult,
    AuditIntegritySummary,
)


@pytest.mark.asyncio
async def test_verify_serialized_unit_success():
    """Verify authorized query correctly parses verified serialized product."""
    mock_payload = {
        "data": {
            "isValid": True,
            "status": "COMMISSIONED",
            "gtin": "00300010000018",
            "serialNumber": "SN991002",
            "batchNumber": "BATCH-2026A",
            "expiryDate": "2028-12-31",
            "currentDisposition": "Active Inventory",
            "verificationMessage": "Product successfully verified in commissioning registry.",
        }
    }

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = mock_payload

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_resp
        client = TraceabilityToolClient(base_url="http://test-api")
        result = await client.verify_serialized_unit(
            gtin="00300010000018",
            serial_number="SN991002",
            auth_token="jwt-token",
        )

        assert result.authorized is True
        assert result.success is True
        assert isinstance(result.data, SerializedVerificationResult)
        assert result.data.is_valid is True
        assert result.data.status == "COMMISSIONED"
        assert result.data.serial_number == "SN991002"
        assert "supply chain interoperability" in result.disclaimer
        assert "clinical decisions" in result.disclaimer


@pytest.mark.asyncio
async def test_verify_serialized_unit_unregistered_flags_suspect():
    """Verify unknown serial numbers (404) are flagged as suspect and routed to physical inspection."""
    mock_resp = MagicMock()
    mock_resp.status_code = 404

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_resp
        client = TraceabilityToolClient(base_url="http://test-api")
        result = await client.verify_serialized_unit(
            gtin="00300010000018",
            serial_number="UNKNOWN-99",
            auth_token="jwt-token",
        )

        assert result.authorized is True
        assert result.success is False
        assert isinstance(result.data, SerializedVerificationResult)
        assert result.data.status == "SUSPECT"
        assert "Suspect" in result.data.disposition
        assert "inspection" in result.data.message


@pytest.mark.asyncio
async def test_verify_audit_hash_chain_success():
    """Verify SHA-256 audit hash chain summary retrieval."""
    mock_payload = {
        "data": {
            "isValid": True,
            "totalRecordsChecked": 420,
            "lastSequenceNumber": 420,
            "expectedMerkleRoot": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            "discrepancyDetails": None,
        }
    }

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = mock_payload

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_resp
        client = TraceabilityToolClient(base_url="http://test-api")
        result = await client.verify_audit_hash_chain(auth_token="jwt-token")

        assert result.authorized is True
        assert result.success is True
        assert isinstance(result.data, AuditIntegritySummary)
        assert result.data.is_valid is True
        assert result.data.total_records_checked == 420
        assert result.data.merkle_root.startswith("e3b0c44")
        assert "does not constitute legal or regulatory certification" in result.disclaimer

