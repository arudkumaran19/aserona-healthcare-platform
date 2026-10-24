"""Calibration client for consuming authoritative backend forecast evaluation metrics.

Queries ASP.NET Core endpoint:
    GET /api/demand/forecasts/calibration

Returns validated Brier scores, mean absolute error (MAE), and calibrated agent
reliability (R_agent) for the multi-dimensional confidence engine.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, Optional

import httpx

from aserona_agents.config import get_settings

logger = logging.getLogger(__name__)

DEFAULT_TIMEOUT_SECONDS = 5.0


@dataclass(frozen=True)
class ForecastCalibrationData:
    """Validated forecast calibration metrics from the backend."""
    brier_score: float
    calibrated_agent_reliability: float
    evaluated_forecast_count: int
    mean_absolute_error: float
    status: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Optional[ForecastCalibrationData]:
        try:
            brier = float(data.get("brierScore", data.get("BrierScore", 0.08)))
            reliability = float(
                data.get("calibratedAgentReliability", data.get("CalibratedAgentReliability", 0.92))
            )
            count = int(data.get("evaluatedForecastCount", data.get("EvaluatedForecastCount", 0)))
            mae = float(data.get("meanAbsoluteError", data.get("MeanAbsoluteError", 0.0)))
            status = str(data.get("status", data.get("Status", "UNKNOWN")))

            # Clamping bounds: reliability in [0.10, 0.99], brier in [0.0, 1.0]
            brier = max(0.0, min(1.0, brier))
            reliability = max(0.10, min(0.99, reliability))

            return cls(
                brier_score=round(brier, 4),
                calibrated_agent_reliability=round(reliability, 4),
                evaluated_forecast_count=count,
                mean_absolute_error=round(mae, 4),
                status=status,
            )
        except (ValueError, TypeError) as ex:
            logger.warning("Failed to parse forecast calibration data: %s", ex)
            return None


class ForecastCalibrationClient:
    """Client for retrieving empirical calibration metrics from ASP.NET Core."""

    def __init__(
        self,
        base_url: str | None = None,
        timeout: float = DEFAULT_TIMEOUT_SECONDS,
    ) -> None:
        cfg = get_settings()
        self.base_url = (base_url or cfg.aserona_api_base_url).rstrip("/")
        self.timeout = timeout
        self.internal_token = cfg.internal_service_token

    async def get_latest_calibration(self) -> Optional[ForecastCalibrationData]:
        """Fetch latest empirical forecast calibration from the backend."""
        endpoint = f"{self.base_url}/api/demand/forecasts/calibration"
        headers = {"Accept": "application/json"}
        if self.internal_token:
            headers["X-Internal-Token"] = self.internal_token

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.get(endpoint, headers=headers)
                if response.status_code != 200:
                    logger.warning(
                        "Calibration endpoint returned HTTP %s: %s",
                        response.status_code,
                        response.text[:200],
                    )
                    return None

                payload = response.json()
                data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload
                if not isinstance(data, dict):
                    logger.warning("Unexpected calibration response structure: %s", payload)
                    return None

                return ForecastCalibrationData.from_dict(data)
        except Exception as ex:
            logger.warning("Unable to fetch forecast calibration from backend: %s", ex)
            return None
