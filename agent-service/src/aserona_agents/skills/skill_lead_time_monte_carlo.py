"""Skill: Stochastic Lead-Time Monte Carlo Simulation (skill_lead_time_monte_carlo).

Models stochastic international and regional pharmaceutical supply lead times:
1. Base transit lead-time distribution (lognormal / truncated normal).
2. Probabilistic discrete supply disruptions: customs clearance inspections, port congestion, seasonal weather.
3. Quantile estimates (P50, P90, P95, P99) and probability of breaching contract SLAs.
4. Deterministic reproducibility via explicit PRNG seed control.
"""

from __future__ import annotations

import math
import random
from datetime import datetime, timezone
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


class MonteCarloSimulationConfig(BaseModel):
    """Configuration for stochastic supply lead-time simulation."""
    supplier_id: str
    medicine_code: str
    contracted_lead_time_days: float = Field(..., gt=0.0)
    base_lead_time_mean_days: float = Field(..., gt=0.0)
    base_lead_time_std_days: float = Field(..., ge=0.0)
    customs_delay_probability: float = Field(0.12, ge=0.0, le=1.0)
    customs_delay_mean_days: float = Field(3.5, ge=0.0)
    customs_delay_std_days: float = Field(1.5, ge=0.0)
    port_congestion_probability: float = Field(0.08, ge=0.0, le=1.0)
    port_congestion_mean_days: float = Field(4.0, ge=0.0)
    port_congestion_std_days: float = Field(2.0, ge=0.0)
    seasonal_weather_factor: float = Field(1.0, ge=0.5, le=2.5, description="Seasonal slowdown multiplier")
    iterations: int = Field(2000, ge=100, le=50000)
    seed: Optional[int] = Field(42, description="Random seed for deterministic reference testing")

    @field_validator("iterations")
    @classmethod
    def validate_iterations(cls, v: int) -> int:
        if v < 100:
            raise ValueError("Iterations must be at least 100 for statistically sound quantiles")
        return v


class MonteCarloQuantiles(BaseModel):
    """Lead-time percentiles in days."""
    p50_days: float
    p75_days: float
    p90_days: float
    p95_days: float
    p99_days: float
    min_days: float
    max_days: float
    mean_days: float
    std_days: float


class MonteCarloLeadTimeResult(BaseModel):
    """Results of the stochastic lead-time simulation."""
    supplier_id: str
    medicine_code: str
    iterations: int
    contracted_lead_time_days: float
    quantiles: MonteCarloQuantiles
    probability_exceeding_contract_sla: float
    customs_delay_incident_rate: float
    port_congestion_incident_rate: float
    recommended_planning_lead_time_days: float
    disruption_breakdown_notes: List[str]
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def simulate_lead_time_distribution(
    config: MonteCarloSimulationConfig,
) -> MonteCarloLeadTimeResult:
    """Execute stochastic Monte Carlo lead-time simulation with shock distributions.

    Uses a local isolated random generator instance with config.seed to guarantee
    thread-safe, deterministic results across test runs without mutating global random state.
    """
    rng = random.Random(config.seed) if config.seed is not None else random.Random()

    simulated_days: List[float] = []
    customs_hit_count = 0
    port_hit_count = 0
    sla_breach_count = 0

    # Lognormal parameters derived from base mean and variance for strictly positive transit times
    base_mean = config.base_lead_time_mean_days
    base_var = config.base_lead_time_std_days ** 2

    if base_var > 0 and base_mean > 0:
        mu_log = math.log((base_mean ** 2) / math.sqrt(base_var + base_mean ** 2))
        sigma_log = math.sqrt(math.log(1.0 + (base_var / (base_mean ** 2))))
    else:
        mu_log = math.log(max(0.1, base_mean))
        sigma_log = 0.0

    for _ in range(config.iterations):
        # 1. Base maritime/air transit time
        if sigma_log > 0:
            base_transit = rng.lognormvariate(mu_log, sigma_log)
        else:
            base_transit = base_mean

        # Apply seasonal multiplier
        base_transit *= config.seasonal_weather_factor

        additional_delay = 0.0

        # 2. Customs clearance shock
        if rng.random() < config.customs_delay_probability:
            customs_hit_count += 1
            customs_delay = max(0.5, rng.gauss(config.customs_delay_mean_days, config.customs_delay_std_days))
            additional_delay += customs_delay

        # 3. Port congestion / demurrage shock
        if rng.random() < config.port_congestion_probability:
            port_hit_count += 1
            port_delay = max(0.5, rng.gauss(config.port_congestion_mean_days, config.port_congestion_std_days))
            additional_delay += port_delay

        total_lead_time = round(base_transit + additional_delay, 2)
        simulated_days.append(total_lead_time)

        if total_lead_time > config.contracted_lead_time_days:
            sla_breach_count += 1

    simulated_days.sort()
    n = len(simulated_days)

    def quantile(q: float) -> float:
        idx = min(n - 1, max(0, int(round(q * (n - 1)))))
        return round(simulated_days[idx], 2)

    mean_sim = round(sum(simulated_days) / n, 2)
    var_sim = sum((x - mean_sim) ** 2 for x in simulated_days) / n
    std_sim = round(math.sqrt(var_sim), 2)

    quantiles = MonteCarloQuantiles(
        p50_days=quantile(0.50),
        p75_days=quantile(0.75),
        p90_days=quantile(0.90),
        p95_days=quantile(0.95),
        p99_days=quantile(0.99),
        min_days=round(simulated_days[0], 2),
        max_days=round(simulated_days[-1], 2),
        mean_days=mean_sim,
        std_days=std_sim,
    )

    breach_prob = round(sla_breach_count / n, 4)
    customs_rate = round(customs_hit_count / n, 4)
    port_rate = round(port_hit_count / n, 4)

    # Planning lead time recommended at P95 to cushion 95% of realistic disruption events
    recommended_planning_days = quantiles.p95_days

    notes = [
        f"Simulated {n:,} shipments with seed={config.seed}.",
        f"Contracted SLA: {config.contracted_lead_time_days} days. Empirical breach probability: {breach_prob * 100:.1f}%.",
        f"Customs inspection triggered in {customs_rate * 100:.1f}% of runs (avg delay {config.customs_delay_mean_days} days).",
        f"Port demurrage/congestion occurred in {port_rate * 100:.1f}% of runs (avg delay {config.port_congestion_mean_days} days).",
        f"Recommended operational planning lead time: {recommended_planning_days} days (P95 protection)."
    ]

    return MonteCarloLeadTimeResult(
        supplier_id=config.supplier_id,
        medicine_code=config.medicine_code,
        iterations=n,
        contracted_lead_time_days=config.contracted_lead_time_days,
        quantiles=quantiles,
        probability_exceeding_contract_sla=breach_prob,
        customs_delay_incident_rate=customs_rate,
        port_congestion_incident_rate=port_rate,
        recommended_planning_lead_time_days=recommended_planning_days,
        disruption_breakdown_notes=notes,
    )

