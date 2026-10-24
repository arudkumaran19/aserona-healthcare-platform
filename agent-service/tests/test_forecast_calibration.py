"""Unit and integration tests for Forecast Calibration in Agent Service (Phase 5A)."""

import pytest
import httpx
from aserona_agents.tools.calibration_tools import (
    ForecastCalibrationClient,
    ForecastCalibrationData,
)
from aserona_agents.orchestration.confidence_engine import (
    ConfidenceEngine,
    ConfidenceBand,
    EvidenceRecord,
)
from aserona_agents.models.coordinator_contracts import EvidenceFreshnessStatus


def test_forecast_calibration_data_parsing_valid():
    raw = {
        "brierScore": 0.05,
        "calibratedAgentReliability": 0.95,
        "evaluatedForecastCount": 12,
        "meanAbsoluteError": 4.2,
        "status": "CALIBRATED",
    }
    data = ForecastCalibrationData.from_dict(raw)
    assert data is not None
    assert data.brier_score == 0.05
    assert data.calibrated_agent_reliability == 0.95
    assert data.evaluated_forecast_count == 12
    assert data.mean_absolute_error == 4.2
    assert data.status == "CALIBRATED"


def test_forecast_calibration_clamping_bounds():
    # Test values outside physical/probabilistic bounds
    raw = {
        "brierScore": 2.5,  # Exceeds max 1.0
        "calibratedAgentReliability": 1.5,  # Exceeds max 0.99
        "evaluatedForecastCount": 5,
        "meanAbsoluteError": 10.0,
        "status": "CALIBRATED",
    }
    data = ForecastCalibrationData.from_dict(raw)
    assert data is not None
    assert data.brier_score == 1.0
    assert data.calibrated_agent_reliability == 0.99


def test_forecast_calibration_parsing_invalid():
    raw = {"brierScore": "not-a-number"}
    data = ForecastCalibrationData.from_dict(raw)
    assert data is None


@pytest.mark.asyncio
async def test_forecast_calibration_client_success(monkeypatch):
    client = ForecastCalibrationClient(base_url="http://mock-backend")

    class MockResponse:
        status_code = 200

        def json(self):
            return {
                "success": True,
                "data": {
                    "brierScore": 0.06,
                    "calibratedAgentReliability": 0.94,
                    "evaluatedForecastCount": 20,
                    "meanAbsoluteError": 3.5,
                    "status": "CALIBRATED",
                },
            }

    async def mock_get(*args, **kwargs):
        return MockResponse()

    monkeypatch.setattr(httpx.AsyncClient, "get", mock_get)

    result = await client.get_latest_calibration()
    assert result is not None
    assert result.brier_score == 0.06
    assert result.calibrated_agent_reliability == 0.94
    assert result.evaluated_forecast_count == 20


@pytest.mark.asyncio
async def test_forecast_calibration_client_server_error(monkeypatch):
    client = ForecastCalibrationClient(base_url="http://mock-backend")

    class MockErrorResponse:
        status_code = 500
        text = "Internal Server Error"

    async def mock_get(*args, **kwargs):
        return MockErrorResponse()

    monkeypatch.setattr(httpx.AsyncClient, "get", mock_get)

    result = await client.get_latest_calibration()
    assert result is None  # Safe fail-closed / fallback to baseline


def test_confidence_engine_incorporates_calibrated_reliability():
    records = [
        EvidenceRecord(
            claim_value="Stockout in 1.5 days",
            source_record_ref="dem-001",
            source_type="AuthoritativeDatabase",
            data_quality_score=0.95,
            specialist_responsible="DemandForecast",
            confidence_estimate=0.90,
            freshness_status=EvidenceFreshnessStatus.FRESH,
        )
    ]

    # Without empirical calibration (uses capability defaults)
    assessment_default = ConfidenceEngine.calculate_assessment(
        evidence_records=records,
        specialist_types=["DemandForecast"],
    )
    assert assessment_default.agent_reliability == 0.88

    # With empirical calibration from ForecastCalibrationService
    assessment_calibrated = ConfidenceEngine.calculate_assessment(
        evidence_records=records,
        specialist_types=["DemandForecast"],
        calibrated_agent_reliability=0.96,
    )
    assert assessment_calibrated.agent_reliability == 0.96
    assert assessment_calibrated.confidence_band == ConfidenceBand.HIGH_CONFIDENCE
