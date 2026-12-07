"""Skill: Epidemiological Surge Projection & SEIR Scenario Modeling (skill_sir_surge_projection).

Provides numerical differential equation integration (RK4) for SIR and SEIR models:
1. Deterministic Runge-Kutta 4th order (RK4) trajectory integration.
2. Clinical pharmaceutical consumption translation from active infection waves.
3. Multi-scenario comparisons (Mild, Expected, Severe) with forecast uncertainty bounds.
4. Transparent distinction between verified public health observations and hypothetical scenarios.
"""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


class SurveillanceSignal(BaseModel):
    """External public health observation or surveillance input with mandatory provenance."""
    signal_id: str
    disease_identifier: str
    surveillance_source: str = Field(..., description="Reporting authority (e.g. WHO, MoH Epidemiology Unit)")
    observation_timestamp_utc: str = Field(..., description="Timestamp when observation was confirmed")
    observed_new_cases_7d: int = Field(..., ge=0)
    estimated_r0: Optional[float] = Field(None, gt=0.0, le=15.0)
    is_verified_signal: bool = Field(False, description="Whether signal has been verified by health authority")
    confidence_level: str = Field("PRELIMINARY", description="UNVERIFIED, PRELIMINARY, or VERIFIED")


class SeirParameters(BaseModel):
    """Epidemiological parameter specification for SEIR numerical modeling."""
    population: int = Field(..., gt=100)
    initial_exposed: int = Field(..., ge=0)
    initial_infected: int = Field(..., gt=0)
    initial_recovered: int = Field(0, ge=0)
    transmission_rate_beta: float = Field(..., gt=0.0, le=5.0)
    incubation_rate_sigma: float = Field(..., gt=0.0, le=2.0, description="1 / incubation_period_days")
    recovery_rate_gamma: float = Field(..., gt=0.0, le=2.0, description="1 / infectious_period_days")
    simulation_horizon_days: int = Field(14, gt=1, le=180)
    hospitalization_rate: float = Field(0.08, ge=0.001, le=1.0)
    daily_units_per_hospitalized_patient: float = Field(2.0, gt=0.0)

    @field_validator("initial_infected")
    @classmethod
    def validate_initial_infected(cls, v: int, info) -> int:
        pop = info.data.get("population", 1000000)
        if v >= pop:
            raise ValueError(f"Initial infected ({v}) cannot equal or exceed total population ({pop})")
        return v


class SeirDailyTrajectoryPoint(BaseModel):
    """Single day in an SEIR simulation trajectory."""
    day: int
    susceptible: float
    exposed: float
    infected: float
    recovered: float
    active_hospitalized: float
    projected_daily_medicine_demand: float
    cumulative_medicine_demand: float


class SurgeScenarioResult(BaseModel):
    """Model output for a specific surge scenario with uncertainty bounds."""
    scenario_name: str  # e.g. MILD, NOMINAL, SEVERE
    reproduction_number_r0: float
    peak_day: int
    peak_active_infected: int
    peak_daily_medicine_demand: float
    total_horizon_demand_units: int
    days_until_stockout: Optional[float]
    projected_deficit_units: int
    trajectory: List[SeirDailyTrajectoryPoint]


class EpidemicScenarioComparison(BaseModel):
    """Comparative analysis across scenarios with confidence intervals and assumptions."""
    medicine_code: str
    current_stock_on_hand: int
    baseline_daily_consumption: float
    surveillance_signal_provenance: Optional[SurveillanceSignal]
    scenarios: Dict[str, SurgeScenarioResult]
    recommended_preposition_range: Dict[str, int]
    distinction_statement: str
    model_assumptions: List[str]
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def _rk4_seir_step(
    s: float, e: float, i: float, r: float,
    beta: float, sigma: float, gamma: float, n: float,
    dt: float,
) -> tuple[float, float, float, float]:
    """Single step of 4th-order Runge-Kutta numerical integration for SEIR equations."""
    def derivatives(s_val: float, e_val: float, i_val: float, r_val: float):
        ds = -beta * s_val * i_val / n
        de = (beta * s_val * i_val / n) - (sigma * e_val)
        di = (sigma * e_val) - (gamma * i_val)
        dr = gamma * i_val
        return ds, de, di, dr

    k1_s, k1_e, k1_i, k1_r = derivatives(s, e, i, r)

    k2_s, k2_e, k2_i, k2_r = derivatives(
        s + 0.5 * dt * k1_s,
        e + 0.5 * dt * k1_e,
        i + 0.5 * dt * k1_i,
        r + 0.5 * dt * k1_r
    )

    k3_s, k3_e, k3_i, k3_r = derivatives(
        s + 0.5 * dt * k2_s,
        e + 0.5 * dt * k2_e,
        i + 0.5 * dt * k2_i,
        r + 0.5 * dt * k2_r
    )

    k4_s, k4_e, k4_i, k4_r = derivatives(
        s + dt * k3_s,
        e + dt * k3_e,
        i + dt * k3_i,
        r + dt * k3_r
    )

    new_s = s + (dt / 6.0) * (k1_s + 2.0 * k2_s + 2.0 * k3_s + k4_s)
    new_e = e + (dt / 6.0) * (k1_e + 2.0 * k2_e + 2.0 * k3_e + k4_e)
    new_i = i + (dt / 6.0) * (k1_i + 2.0 * k2_i + 2.0 * k3_i + k4_i)
    new_r = r + (dt / 6.0) * (k1_r + 2.0 * k2_r + 2.0 * k3_r + k4_r)

    # Clamping physical bounds
    new_s = max(0.0, min(n, new_s))
    new_e = max(0.0, min(n, new_e))
    new_i = max(0.0, min(n, new_i))
    new_r = max(0.0, min(n, new_r))

    return new_s, new_e, new_i, new_r


def simulate_seir_trajectory(
    params: SeirParameters,
    current_stock_on_hand: int,
    sub_steps_per_day: int = 10,
) -> SurgeScenarioResult:
    """Simulate complete deterministic SEIR disease wave and medicine demand trajectory."""
    n = float(params.population)
    s = float(n - params.initial_exposed - params.initial_infected - params.initial_recovered)
    e = float(params.initial_exposed)
    i = float(params.initial_infected)
    r = float(params.initial_recovered)

    dt = 1.0 / sub_steps_per_day
    r0 = round(params.transmission_rate_beta / params.recovery_rate_gamma, 2)

    trajectory: List[SeirDailyTrajectoryPoint] = []
    cumulative_demand = 0.0
    peak_infected = i
    peak_day = 0
    peak_daily_demand = 0.0
    stockout_day: Optional[float] = None
    remaining_stock = float(current_stock_on_hand)

    # Day 0 initial state
    hosp_0 = i * params.hospitalization_rate
    dem_0 = hosp_0 * params.daily_units_per_hospitalized_patient
    cumulative_demand += dem_0
    remaining_stock -= dem_0

    trajectory.append(
        SeirDailyTrajectoryPoint(
            day=0,
            susceptible=round(s, 1),
            exposed=round(e, 1),
            infected=round(i, 1),
            recovered=round(r, 1),
            active_hospitalized=round(hosp_0, 1),
            projected_daily_medicine_demand=round(dem_0, 1),
            cumulative_medicine_demand=round(cumulative_demand, 1),
        )
    )

    for current_day in range(1, params.simulation_horizon_days + 1):
        for _ in range(sub_steps_per_day):
            s, e, i, r = _rk4_seir_step(
                s, e, i, r,
                params.transmission_rate_beta,
                params.incubation_rate_sigma,
                params.recovery_rate_gamma,
                n,
                dt,
            )

        active_hosp = i * params.hospitalization_rate
        daily_dem = active_hosp * params.daily_units_per_hospitalized_patient
        cumulative_demand += daily_dem

        if i > peak_infected:
            peak_infected = i
            peak_day = current_day
        if daily_dem > peak_daily_demand:
            peak_daily_demand = daily_dem

        if stockout_day is None:
            if remaining_stock <= daily_dem:
                # Fractional day interpolation
                fraction = max(0.0, remaining_stock) / max(0.1, daily_dem)
                stockout_day = round((current_day - 1) + fraction, 1)
            remaining_stock -= daily_dem

        trajectory.append(
            SeirDailyTrajectoryPoint(
                day=current_day,
                susceptible=round(s, 1),
                exposed=round(e, 1),
                infected=round(i, 1),
                recovered=round(r, 1),
                active_hospitalized=round(active_hosp, 1),
                projected_daily_medicine_demand=round(daily_dem, 1),
                cumulative_medicine_demand=round(cumulative_demand, 1),
            )
        )

    total_demand_int = int(math.ceil(cumulative_demand))
    deficit = max(0, total_demand_int - current_stock_on_hand)

    return SurgeScenarioResult(
        scenario_name="NOMINAL",
        reproduction_number_r0=r0,
        peak_day=peak_day,
        peak_active_infected=int(round(peak_infected)),
        peak_daily_medicine_demand=round(peak_daily_demand, 1),
        total_horizon_demand_units=total_demand_int,
        days_until_stockout=stockout_day,
        projected_deficit_units=deficit,
        trajectory=trajectory,
    )


def compare_surge_scenarios(
    medicine_code: str,
    current_stock_on_hand: int,
    baseline_daily_consumption: float,
    base_params: SeirParameters,
    surveillance_signal: Optional[SurveillanceSignal] = None,
) -> EpidemicScenarioComparison:
    """Compare Mild, Expected (Nominal), and Severe SEIR surge scenarios with forecast bands.

    Enforces clear distinction between verified public health observations and hypothetical projections.
    """
    # 1. Nominal scenario
    nominal = simulate_seir_trajectory(base_params, current_stock_on_hand)
    nominal.scenario_name = "NOMINAL_EXPECTED"

    # 2. Mild scenario: lower beta (-25%)
    mild_params = base_params.model_copy(
        update={"transmission_rate_beta": max(0.1, base_params.transmission_rate_beta * 0.75)}
    )
    mild = simulate_seir_trajectory(mild_params, current_stock_on_hand)
    mild.scenario_name = "MILD_SCENARIO"

    # 3. Severe scenario: higher beta (+35%) and higher hospitalization rate (+20%)
    severe_params = base_params.model_copy(
        update={
            "transmission_rate_beta": min(4.5, base_params.transmission_rate_beta * 1.35),
            "hospitalization_rate": min(0.35, base_params.hospitalization_rate * 1.20)
        }
    )
    severe = simulate_seir_trajectory(severe_params, current_stock_on_hand)
    severe.scenario_name = "SEVERE_STRESS_SCENARIO"

    statement = (
        "DISTINCTION STATEMENT: Modeled epidemiological trajectories represent scenario projections under "
        "explicit SEIR differential assumptions. They must NOT be treated as certain predictions. "
        "Public health interventions, behavioral changes, and reporting delays introduce dynamic uncertainty."
    )

    if surveillance_signal and not surveillance_signal.is_verified_signal:
        statement += " WARNING: External surveillance signal is unverified; scenario is strictly exploratory."

    assumptions = [
        f"Population = {base_params.population:,}; simulation horizon = {base_params.simulation_horizon_days} days.",
        f"Incubation period = {1.0 / base_params.incubation_rate_sigma:.1f} days; infectious period = {1.0 / base_params.recovery_rate_gamma:.1f} days.",
        f"Nominal R0 = {nominal.reproduction_number_r0:.2f}; Mild R0 = {mild.reproduction_number_r0:.2f}; Severe R0 = {severe.reproduction_number_r0:.2f}.",
        f"Baseline non-surge consumption: {baseline_daily_consumption} units/day.",
        "Clinical pre-positioning recommendations reflect buffer deficits across the horizon and require human sign-off."
    ]

    return EpidemicScenarioComparison(
        medicine_code=medicine_code,
        current_stock_on_hand=current_stock_on_hand,
        baseline_daily_consumption=baseline_daily_consumption,
        surveillance_signal_provenance=surveillance_signal,
        scenarios={
            "MILD": mild,
            "NOMINAL": nominal,
            "SEVERE": severe,
        },
        recommended_preposition_range={
            "MILD_MINIMUM": mild.projected_deficit_units,
            "NOMINAL_RECOMMENDED": nominal.projected_deficit_units,
            "SEVERE_MAXIMUM": severe.projected_deficit_units,
        },
        distinction_statement=statement,
        model_assumptions=assumptions,
    )

