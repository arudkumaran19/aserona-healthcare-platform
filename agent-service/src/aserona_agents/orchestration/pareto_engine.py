"""Multi-Objective Pareto Trade-Off Optimization Engine for Aserona Agentic AI.

Evaluates candidate operational supply-chain pathways across 10 clinical, operational, and ESG dimensions:
1. Critical Stockout Risk (minimized)
2. Expiry Risk / Shelf-Life Longevity (minimized / maximized)
3. Cold-Chain Excursion Urgency & Thermal Protection (minimized transit risk / prioritized burn)
4. Facility Retention Stock / Donor Buffer (maximized network resilience)
5. Delivery Urgency / Lead Time (minimized transit hours)
6. Transport Cost / Financial Efficiency (minimized LKR cost)
7. Supplier Reliability / OTIF Score (maximized fulfillment reliability)
8. Lead-Time Uncertainty / Variance (minimized delivery uncertainty)
9. Transport Carbon Emissions & Green Milk-Run Efficiency (minimized kg CO2e)
10. Operational Feasibility & Logistical Readiness (maximized execution feasibility)

Applies hard business constraints prior to optimization to exclude invalid operational choices.
Determines mathematical Pareto-dominance frontier and synthesizes explainable trade-off summaries.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from uuid import uuid4
from pydantic import BaseModel, ConfigDict, Field


class PathwayStrategyType(str, Enum):
    """Operational strategy archetypes."""
    REDISTRIBUTION = "REDISTRIBUTION"
    EMERGENCY_PO = "EMERGENCY_PO"
    COMBINED_DUAL_SOURCE = "COMBINED_DUAL_SOURCE"
    LOCAL_STOCKPILE_SALVAGE = "LOCAL_STOCKPILE_SALVAGE"


class OperationalPathway(BaseModel):
    """Candidate operational strategy for resolving a medicine deficit across 10 dimensions."""
    model_config = ConfigDict(populate_by_name=True)

    pathway_id: str = Field(..., description="Unique strategy identifier")
    name: str = Field(..., description="Human-readable strategy name")
    strategy_type: PathwayStrategyType = Field(..., description="Strategy category")

    # 1. Delivery Urgency (hours)
    delivery_hours: float = Field(..., ge=0.0, description="Estimated time of arrival in hours")

    # 2. Transport Cost / Financial Cost (LKR)
    financial_cost_lkr: float = Field(..., ge=0.0, description="Total operational cost in LKR")

    # 3. Expiry Risk & Shelf Life (days)
    shelf_life_days: float = Field(180.0, ge=0.0, description="Remaining shelf life of allocated units in days")
    expiry_risk: float = Field(
        0.0,
        ge=0.0,
        le=1.0,
        description="Probability of medicine batch expiring before consumption (0.0 = zero risk, 1.0 = expired)",
    )

    # 4. Facility Retention Stock / Donor Buffer (0.0 to 100.0%)
    donor_retained_buffer_pct: float = Field(
        100.0,
        ge=0.0,
        le=100.0,
        description="Percentage of safety buffer remaining at donor facility post-transfer",
    )

    # 5. Cold-Chain Excursion Urgency & Thermal Transit Risk
    cold_chain_transit_risk: float = Field(
        0.0,
        ge=0.0,
        le=1.0,
        description="Cold-chain temperature excursion risk (0.0 = zero risk, 1.0 = extreme risk)",
    )
    cold_chain_urgency: float = Field(
        0.0,
        ge=0.0,
        le=1.0,
        description="Thermal excursion urgency or priority burn index (0.0 = stable, 1.0 = critical excursion)",
    )

    # 6. Critical Stockout Risk
    critical_stockout_risk: float = Field(
        0.0,
        ge=0.0,
        le=1.0,
        description="Probability or severity of stockout before arrival (0.0 = zero risk, 1.0 = guaranteed stockout)",
    )

    # 7. Supplier Reliability
    supplier_reliability: float = Field(
        1.0,
        ge=0.0,
        le=1.0,
        description="Historical supplier OTIF and fulfillment score (1.0 = 100% reliable)",
    )

    # 8. Lead-Time Uncertainty (hours)
    lead_time_uncertainty_hours: float = Field(
        0.0,
        ge=0.0,
        description="Standard deviation or variance in delivery hours",
    )

    # 9. Carbon Emissions & Green Logistics (kg CO2e)
    carbon_emissions_kg: float = Field(
        0.0,
        ge=0.0,
        description="Vehicle transport carbon footprint in kg CO2e",
    )

    # 10. Operational Feasibility
    operational_feasibility: float = Field(
        1.0,
        ge=0.0,
        le=1.0,
        description="Logistical, regulatory, and fleet feasibility index (1.0 = completely feasible)",
    )

    # Contextual attributes
    epidemic_surge_coverage_pct: float = Field(
        100.0,
        ge=0.0,
        le=100.0,
        description="Percentage of projected 14-day epidemic surge demand covered",
    )
    units_supplied: int = Field(..., gt=0, description="Total units delivered by this pathway")
    donor_facility_name: Optional[str] = Field(None, description="Donor hospital if redistribution")
    supplier_name: Optional[str] = Field(None, description="Supplier if procurement")
    details: Dict[str, Any] = Field(default_factory=dict, description="Metadata and breakdown")


class ObjectiveWeights(BaseModel):
    """Configurable weights for multi-attribute utility calculation across dimensions."""
    model_config = ConfigDict(populate_by_name=True)

    weight_speed: float = Field(0.20, ge=0.0, le=1.0, description="Weight for delivery velocity")
    weight_cost: float = Field(0.15, ge=0.0, le=1.0, description="Weight for financial efficiency")
    weight_shelf_life: float = Field(0.10, ge=0.0, le=1.0, description="Weight for shelf-life longevity")
    weight_donor_equity: float = Field(0.10, ge=0.0, le=1.0, description="Weight for donor network health")
    weight_cold_chain_urgency: float = Field(0.10, ge=0.0, le=1.0, description="Weight for cold-chain excursion mitigation")
    weight_epidemic_surge: float = Field(0.05, ge=0.0, le=1.0, description="Weight for epidemic surge coverage")
    weight_carbon_efficiency: float = Field(0.05, ge=0.0, le=1.0, description="Weight for transport carbon reduction")
    weight_stockout_risk: float = Field(0.10, ge=0.0, le=1.0, description="Weight for preventing immediate stockouts")
    weight_supplier_reliability: float = Field(0.05, ge=0.0, le=1.0, description="Weight for supplier OTIF fulfillment")
    weight_lead_time_uncertainty: float = Field(0.05, ge=0.0, le=1.0, description="Weight for minimizing lead-time variance")
    weight_operational_feasibility: float = Field(0.05, ge=0.0, le=1.0, description="Weight for execution feasibility")

    def normalized_weights(self) -> Dict[str, float]:
        """Returns dictionary of weights normalized to sum to exactly 1.0."""
        raw = {
            "speed": self.weight_speed,
            "cost": self.weight_cost,
            "shelf_life": self.weight_shelf_life,
            "donor_equity": self.weight_donor_equity,
            "cold_chain_urgency": self.weight_cold_chain_urgency,
            "epidemic_surge": self.weight_epidemic_surge,
            "carbon_efficiency": self.weight_carbon_efficiency,
            "stockout_risk": self.weight_stockout_risk,
            "supplier_reliability": self.weight_supplier_reliability,
            "lead_time_uncertainty": self.weight_lead_time_uncertainty,
            "operational_feasibility": self.weight_operational_feasibility,
        }
        total = sum(raw.values())
        if total <= 0:
            count = len(raw)
            return {k: 1.0 / count for k in raw}
        return {k: v / total for k, v in raw.items()}


class ConstraintViolation(BaseModel):
    """Specific violation of a hard business constraint by an operational pathway."""
    model_config = ConfigDict(populate_by_name=True)

    constraint_id: str
    name: str
    dimension: str
    operator: str
    threshold: float
    actual_value: float
    reason: str


class HardConstraint(BaseModel):
    """Hard operational or clinical business constraint applied BEFORE optimization."""
    model_config = ConfigDict(populate_by_name=True)

    constraint_id: str = Field(default_factory=lambda: f"HC-{uuid4().hex[:6]}")
    name: str = Field(..., description="Descriptive constraint name")
    dimension: str = Field(..., description="Attribute being constrained (e.g. donor_retained_buffer_pct)")
    operator: str = Field(..., description="Comparison operator: '<=', '>=', '<', '>', '=='")
    threshold: float = Field(..., description="Numeric boundary threshold")
    description: str = Field("", description="Clinical or regulatory rationale")

    def check(self, pathway: OperationalPathway) -> Optional[ConstraintViolation]:
        val = getattr(pathway, self.dimension, None)
        if val is None:
            return None
        val_float = float(val)
        violated = False

        if self.operator == ">=" and val_float < self.threshold:
            violated = True
        elif self.operator == "<=" and val_float > self.threshold:
            violated = True
        elif self.operator == ">" and val_float <= self.threshold:
            violated = True
        elif self.operator == "<" and val_float >= self.threshold:
            violated = True
        elif self.operator == "==" and val_float != self.threshold:
            violated = True

        if violated:
            return ConstraintViolation(
                constraint_id=self.constraint_id,
                name=self.name,
                dimension=self.dimension,
                operator=self.operator,
                threshold=self.threshold,
                actual_value=val_float,
                reason=(
                    f"Hard constraint '{self.name}' violated on {pathway.pathway_id}: "
                    f"{self.dimension}={val_float} fails {self.operator} {self.threshold}. "
                    f"{self.description}"
                ).strip(),
            )
        return None


class ExcludedPathway(BaseModel):
    """An operational option excluded before Pareto optimization due to hard constraint breaches."""
    model_config = ConfigDict(populate_by_name=True)

    pathway: OperationalPathway
    violations: List[ConstraintViolation]
    reason: str


class EvaluatedStrategy(BaseModel):
    """Outcome of Pareto multi-objective ranking for a feasible operational pathway."""
    model_config = ConfigDict(populate_by_name=True)

    pathway: OperationalPathway
    composite_score: float = Field(..., ge=0.0, le=100.0, description="Composite utility score out of 100")
    speed_score: float = Field(..., ge=0.0, le=100.0)
    cost_score: float = Field(..., ge=0.0, le=100.0)
    shelf_life_score: float = Field(..., ge=0.0, le=100.0)
    donor_equity_score: float = Field(..., ge=0.0, le=100.0)
    cold_chain_urgency_score: float = Field(100.0, ge=0.0, le=100.0)
    epidemic_surge_score: float = Field(100.0, ge=0.0, le=100.0)
    carbon_efficiency_score: float = Field(100.0, ge=0.0, le=100.0)
    stockout_risk_score: float = Field(100.0, ge=0.0, le=100.0)
    supplier_reliability_score: float = Field(100.0, ge=0.0, le=100.0)
    lead_time_uncertainty_score: float = Field(100.0, ge=0.0, le=100.0)
    operational_feasibility_score: float = Field(100.0, ge=0.0, le=100.0)
    is_pareto_optimal: bool = Field(False, description="True if non-dominated on the multi-objective frontier")
    rank: int = Field(..., ge=1, description="Ranking among evaluated options (1 = highest score)")
    tradeoff_summary: str = Field(..., description="Executive explanation of trade-offs made")
    dimension_scores: Dict[str, float] = Field(default_factory=dict, description="Normalized score map per dimension")


class ParetoOptimizationResult(BaseModel):
    """Comprehensive outcome of multi-objective Pareto optimization."""
    model_config = ConfigDict(populate_by_name=True)

    feasible_alternatives: List[EvaluatedStrategy] = Field(
        default_factory=list,
        description="Ranked feasible options that met all hard constraints",
    )
    dominated_alternatives: List[EvaluatedStrategy] = Field(
        default_factory=list,
        description="Feasible options that are Pareto-dominated by at least one superior option",
    )
    pareto_frontier: List[EvaluatedStrategy] = Field(
        default_factory=list,
        description="The non-dominated Pareto frontier options",
    )
    excluded_alternatives: List[ExcludedPathway] = Field(
        default_factory=list,
        description="Options filtered out before optimization due to hard constraint breaches",
    )
    excluded_by_constraint: Dict[str, List[str]] = Field(
        default_factory=dict,
        description="Map of pathway_id to list of constraint failure reasons",
    )
    tradeoffs: List[str] = Field(
        default_factory=list,
        description="Synthesized trade-off rationales across the candidate set",
    )
    constraints_applied: List[HardConstraint] = Field(
        default_factory=list,
        description="Hard business constraints enforced during pre-filtering",
    )
    data_sources: List[str] = Field(
        default_factory=list,
        description="Auditable data sources backing the evaluation attributes",
    )
    sensitivity_notes: List[str] = Field(
        default_factory=list,
        description="Sensitivity analysis notes regarding weights and thresholds",
    )


class ParetoOptimizationEngine:
    """Computes hard-constraint filtering, Pareto dominance, and multi-criteria utility rankings."""

    def __init__(self, default_weights: Optional[ObjectiveWeights] = None):
        self.weights = default_weights or ObjectiveWeights()
        self.last_result: Optional[ParetoOptimizationResult] = None

    def optimize(
        self,
        pathways: List[OperationalPathway],
        weights: Optional[ObjectiveWeights] = None,
        hard_constraints: Optional[List[HardConstraint]] = None,
        data_sources: Optional[List[str]] = None,
    ) -> ParetoOptimizationResult:
        """Full optimization pipeline with hard pre-filtering, Pareto dominance, and ranking."""
        if not pathways:
            empty_res = ParetoOptimizationResult()
            self.last_result = empty_res
            return empty_res

        w = weights or self.weights
        applied_constraints = hard_constraints or []
        sources = list(data_sources or ["Aserona.Api/InventoryController", "RoutingEngine/GLEC-v3", "SensorTelemetry"])

        # 1. Pre-filter by hard business constraints BEFORE optimization
        feasible_pathways: List[OperationalPathway] = []
        excluded_pathways: List[ExcludedPathway] = []
        excluded_reasons_map: Dict[str, List[str]] = {}

        for p in pathways:
            violations: List[ConstraintViolation] = []
            for constraint in applied_constraints:
                viol = constraint.check(p)
                if viol:
                    violations.append(viol)

            if violations:
                reasons = [v.reason for v in violations]
                excluded_reasons_map[p.pathway_id] = reasons
                summary_reason = "; ".join(reasons)
                excluded_pathways.append(
                    ExcludedPathway(
                        pathway=p,
                        violations=violations,
                        reason=summary_reason,
                    )
                )
            else:
                feasible_pathways.append(p)

        if not feasible_pathways:
            result = ParetoOptimizationResult(
                feasible_alternatives=[],
                dominated_alternatives=[],
                pareto_frontier=[],
                excluded_alternatives=excluded_pathways,
                excluded_by_constraint=excluded_reasons_map,
                tradeoffs=["All candidate pathways violated hard business constraints."],
                constraints_applied=applied_constraints,
                data_sources=sources,
                sensitivity_notes=["Zero pathways survived hard constraint pre-filtering. Relax constraints to expand solution space."],
            )
            self.last_result = result
            return result

        # 2. Determine min/max ranges across feasible set for normalization
        min_hours = min(p.delivery_hours for p in feasible_pathways)
        max_hours = max(p.delivery_hours for p in feasible_pathways)
        min_cost = min(p.financial_cost_lkr for p in feasible_pathways)
        max_cost = max(p.financial_cost_lkr for p in feasible_pathways)
        min_shelf = min(p.shelf_life_days for p in feasible_pathways)
        max_shelf = max(p.shelf_life_days for p in feasible_pathways)
        min_buffer = min(p.donor_retained_buffer_pct for p in feasible_pathways)
        max_buffer = max(p.donor_retained_buffer_pct for p in feasible_pathways)
        min_carbon = min(p.carbon_emissions_kg for p in feasible_pathways)
        max_carbon = max(p.carbon_emissions_kg for p in feasible_pathways)
        min_surge = min(p.epidemic_surge_coverage_pct for p in feasible_pathways)
        max_surge = max(p.epidemic_surge_coverage_pct for p in feasible_pathways)
        min_uncertainty = min(p.lead_time_uncertainty_hours for p in feasible_pathways)
        max_uncertainty = max(p.lead_time_uncertainty_hours for p in feasible_pathways)

        nw = w.normalized_weights()

        # 3. Compute individual dimension scores (0 to 100)
        scored: List[Dict[str, Any]] = []
        for p in feasible_pathways:
            # Speed score: 100 if min_hours == max_hours
            if max_hours == min_hours:
                speed_score = 100.0
            else:
                speed_score = 100.0 * (1.0 - (p.delivery_hours - min_hours) / (max_hours - min_hours))

            # Cost score: 100 if min_cost == max_cost
            if max_cost == min_cost:
                cost_score = 100.0
            else:
                cost_score = 100.0 * (1.0 - (p.financial_cost_lkr - min_cost) / (max_cost - min_cost))

            # Shelf life score
            if max_shelf == min_shelf:
                shelf_score = 100.0
            else:
                shelf_score = 100.0 * ((p.shelf_life_days - min_shelf) / (max_shelf - min_shelf))

            # Donor equity score
            if max_buffer == min_buffer:
                equity_score = 100.0
            else:
                equity_score = 100.0 * ((p.donor_retained_buffer_pct - min_buffer) / (max_buffer - min_buffer))

            # Cold chain urgency score
            if p.cold_chain_urgency > 0.0:
                lead_factor = 1.0 if max_hours == min_hours else (1.0 - (p.delivery_hours - min_hours) / (max_hours - min_hours))
                cold_score = max(0.0, min(100.0, 100.0 * (1.0 - p.cold_chain_transit_risk) * lead_factor))
            else:
                cold_score = max(0.0, min(100.0, 100.0 * (1.0 - p.cold_chain_transit_risk)))

            # Epidemic surge coverage score
            if max_surge == min_surge:
                surge_score = min(100.0, max(0.0, p.epidemic_surge_coverage_pct))
            else:
                surge_score = 100.0 * ((p.epidemic_surge_coverage_pct - min_surge) / (max_surge - min_surge))

            # Green carbon efficiency score
            if max_carbon == min_carbon:
                carbon_score = 100.0
            else:
                carbon_score = 100.0 * (1.0 - (p.carbon_emissions_kg - min_carbon) / (max_carbon - min_carbon))

            # Stockout risk score (0 risk = 100 score)
            stockout_score = max(0.0, min(100.0, 100.0 * (1.0 - p.critical_stockout_risk)))

            # Supplier reliability score
            supplier_score = max(0.0, min(100.0, 100.0 * p.supplier_reliability))

            # Lead-time uncertainty score
            if max_uncertainty == min_uncertainty:
                uncertainty_score = max(0.0, 100.0 - p.lead_time_uncertainty_hours * 5.0)
            else:
                uncertainty_score = 100.0 * (1.0 - (p.lead_time_uncertainty_hours - min_uncertainty) / (max_uncertainty - min_uncertainty))

            # Operational feasibility score
            feasibility_score = max(0.0, min(100.0, 100.0 * p.operational_feasibility))

            # Cold chain penalty for elevated transit risk
            cold_chain_penalty = p.cold_chain_transit_risk * 15.0

            raw_composite = (
                nw["speed"] * speed_score
                + nw["cost"] * cost_score
                + nw["shelf_life"] * shelf_score
                + nw["donor_equity"] * equity_score
                + nw["cold_chain_urgency"] * cold_score
                + nw["epidemic_surge"] * surge_score
                + nw["carbon_efficiency"] * carbon_score
                + nw["stockout_risk"] * stockout_score
                + nw["supplier_reliability"] * supplier_score
                + nw["lead_time_uncertainty"] * uncertainty_score
                + nw["operational_feasibility"] * feasibility_score
            ) - cold_chain_penalty

            composite = max(0.0, min(100.0, raw_composite))

            dimension_scores_map = {
                "speed": round(speed_score, 1),
                "cost": round(cost_score, 1),
                "shelf_life": round(shelf_score, 1),
                "donor_equity": round(equity_score, 1),
                "cold_chain_urgency": round(cold_score, 1),
                "epidemic_surge": round(surge_score, 1),
                "carbon_efficiency": round(carbon_score, 1),
                "stockout_risk": round(stockout_score, 1),
                "supplier_reliability": round(supplier_score, 1),
                "lead_time_uncertainty": round(uncertainty_score, 1),
                "operational_feasibility": round(feasibility_score, 1),
            }

            scored.append({
                "pathway": p,
                "speed_score": round(speed_score, 1),
                "cost_score": round(cost_score, 1),
                "shelf_life_score": round(shelf_score, 1),
                "donor_equity_score": round(equity_score, 1),
                "cold_chain_urgency_score": round(cold_score, 1),
                "epidemic_surge_score": round(surge_score, 1),
                "carbon_efficiency_score": round(carbon_score, 1),
                "stockout_risk_score": round(stockout_score, 1),
                "supplier_reliability_score": round(supplier_score, 1),
                "lead_time_uncertainty_score": round(uncertainty_score, 1),
                "operational_feasibility_score": round(feasibility_score, 1),
                "composite_score": round(composite, 1),
                "dimension_scores": dimension_scores_map,
            })

        # 4. Determine Pareto Dominance across all evaluated dimensions
        for i, item_a in enumerate(scored):
            pa = item_a["pathway"]
            is_dominated = False
            for j, item_b in enumerate(scored):
                if i == j:
                    continue
                pb = item_b["pathway"]

                b_better_hours = pb.delivery_hours < pa.delivery_hours
                b_same_hours = pb.delivery_hours == pa.delivery_hours

                b_better_cost = pb.financial_cost_lkr < pa.financial_cost_lkr
                b_same_cost = pb.financial_cost_lkr == pa.financial_cost_lkr

                b_better_shelf = pb.shelf_life_days > pa.shelf_life_days
                b_same_shelf = pb.shelf_life_days == pa.shelf_life_days

                b_better_buff = pb.donor_retained_buffer_pct > pa.donor_retained_buffer_pct
                b_same_buff = pb.donor_retained_buffer_pct == pa.donor_retained_buffer_pct

                b_better_carbon = pb.carbon_emissions_kg < pa.carbon_emissions_kg
                b_same_carbon = pb.carbon_emissions_kg == pa.carbon_emissions_kg

                b_better_surge = pb.epidemic_surge_coverage_pct > pa.epidemic_surge_coverage_pct
                b_same_surge = pb.epidemic_surge_coverage_pct == pa.epidemic_surge_coverage_pct

                b_better_cold = pb.cold_chain_transit_risk < pa.cold_chain_transit_risk
                b_same_cold = pb.cold_chain_transit_risk == pa.cold_chain_transit_risk

                b_better_stockout = pb.critical_stockout_risk < pa.critical_stockout_risk
                b_same_stockout = pb.critical_stockout_risk == pa.critical_stockout_risk

                b_better_supplier = pb.supplier_reliability > pa.supplier_reliability
                b_same_supplier = pb.supplier_reliability == pa.supplier_reliability

                b_better_uncert = pb.lead_time_uncertainty_hours < pa.lead_time_uncertainty_hours
                b_same_uncert = pb.lead_time_uncertainty_hours == pa.lead_time_uncertainty_hours

                b_better_feas = pb.operational_feasibility > pa.operational_feasibility
                b_same_feas = pb.operational_feasibility == pa.operational_feasibility

                no_worse = (
                    (b_better_hours or b_same_hours)
                    and (b_better_cost or b_same_cost)
                    and (b_better_shelf or b_same_shelf)
                    and (b_better_buff or b_same_buff)
                    and (b_better_carbon or b_same_carbon)
                    and (b_better_surge or b_same_surge)
                    and (b_better_cold or b_same_cold)
                    and (b_better_stockout or b_same_stockout)
                    and (b_better_supplier or b_same_supplier)
                    and (b_better_uncert or b_same_uncert)
                    and (b_better_feas or b_same_feas)
                )

                strictly_better = (
                    b_better_hours
                    or b_better_cost
                    or b_better_shelf
                    or b_better_buff
                    or b_better_carbon
                    or b_better_surge
                    or b_better_cold
                    or b_better_stockout
                    or b_better_supplier
                    or b_better_uncert
                    or b_better_feas
                )

                if no_worse and strictly_better:
                    is_dominated = True
                    break

            item_a["is_pareto_optimal"] = not is_dominated

        # 5. Sort by composite score descending
        scored.sort(key=lambda x: x["composite_score"], reverse=True)

        # 6. Build output models with trade-off rationale
        evaluated_all: List[EvaluatedStrategy] = []
        tradeoff_summaries: List[str] = []

        for idx, item in enumerate(scored, start=1):
            p = item["pathway"]
            rationale = self._generate_tradeoff_summary(p, item, idx)
            tradeoff_summaries.append(rationale)

            evaluated_all.append(
                EvaluatedStrategy(
                    pathway=p,
                    composite_score=item["composite_score"],
                    speed_score=item["speed_score"],
                    cost_score=item["cost_score"],
                    shelf_life_score=item["shelf_life_score"],
                    donor_equity_score=item["donor_equity_score"],
                    cold_chain_urgency_score=item["cold_chain_urgency_score"],
                    epidemic_surge_score=item["epidemic_surge_score"],
                    carbon_efficiency_score=item["carbon_efficiency_score"],
                    stockout_risk_score=item["stockout_risk_score"],
                    supplier_reliability_score=item["supplier_reliability_score"],
                    lead_time_uncertainty_score=item["lead_time_uncertainty_score"],
                    operational_feasibility_score=item["operational_feasibility_score"],
                    is_pareto_optimal=item["is_pareto_optimal"],
                    rank=idx,
                    tradeoff_summary=rationale,
                    dimension_scores=item["dimension_scores"],
                )
            )

        pareto_frontier = [e for e in evaluated_all if e.is_pareto_optimal]
        dominated_options = [e for e in evaluated_all if not e.is_pareto_optimal]

        # 7. Generate sensitivity notes
        sensitivity_notes = self._generate_sensitivity_notes(w, nw, evaluated_all, excluded_pathways)

        result = ParetoOptimizationResult(
            feasible_alternatives=evaluated_all,
            dominated_alternatives=dominated_options,
            pareto_frontier=pareto_frontier,
            excluded_alternatives=excluded_pathways,
            excluded_by_constraint=excluded_reasons_map,
            tradeoffs=tradeoff_summaries,
            constraints_applied=applied_constraints,
            data_sources=sources,
            sensitivity_notes=sensitivity_notes,
        )
        self.last_result = result
        return result

    def evaluate_pathways(
        self,
        pathways: List[OperationalPathway],
        weights: Optional[ObjectiveWeights] = None,
        hard_constraints: Optional[List[HardConstraint]] = None,
    ) -> List[EvaluatedStrategy]:
        """Evaluates and ranks candidate pathways, returning the ranked feasible options."""
        result = self.optimize(
            pathways=pathways,
            weights=weights,
            hard_constraints=hard_constraints,
        )
        return result.feasible_alternatives

    def _generate_tradeoff_summary(self, p: OperationalPathway, scored_item: Dict[str, Any], rank: int) -> str:
        """Synthesizes human-interpretable trade-off explanation."""
        type_str = p.strategy_type.value.replace("_", " ").title()
        lead_time = f"{p.delivery_hours:.1f}h"
        cost = f"LKR {p.financial_cost_lkr:,.0f}"
        buffer_info = f"{p.donor_retained_buffer_pct:.0f}% safety stock retained"
        carbon_info = f"{p.carbon_emissions_kg:.1f}kg CO2e" if p.carbon_emissions_kg > 0 else ""

        if rank == 1:
            if scored_item["is_pareto_optimal"]:
                details = [lead_time, cost, buffer_info]
                if carbon_info:
                    details.append(carbon_info)
                return (
                    f"Optimal Strategy (Rank 1 - Pareto Efficient): Delivers {p.units_supplied} units in {lead_time} "
                    f"at {cost}. Maintains highest composite balance across clinical urgency, network resilience, "
                    f"and logistics efficiency ({', '.join(details)})."
                )
            return (
                f"Rank 1 Choice: Delivers {p.units_supplied} units in {lead_time} at {cost} "
                f"with highest weighted utility ({scored_item['composite_score']}/100)."
            )

        # Secondary options - highlight specific trade-offs
        reasons = []
        if p.delivery_hours > 24.0:
            reasons.append(f"longer lead time ({lead_time})")
        if p.donor_retained_buffer_pct < 50.0:
            reasons.append(f"significantly lowers donor safety buffer ({buffer_info})")
        if p.cold_chain_transit_risk > 0.2:
            reasons.append(f"heightened thermal transit risk ({p.cold_chain_transit_risk*100:.0f}%)")
        if p.cold_chain_urgency > 0.5 and p.delivery_hours > 12.0:
            reasons.append("delayed burn risk under thermal excursion")
        if p.epidemic_surge_coverage_pct < 80.0:
            reasons.append(f"insufficient surge coverage ({p.epidemic_surge_coverage_pct:.0f}%)")
        if p.carbon_emissions_kg > 100.0:
            reasons.append(f"high transport emissions ({carbon_info})")
        if p.supplier_reliability < 0.85:
            reasons.append(f"lower supplier reliability ({p.supplier_reliability*100:.0f}% OTIF)")
        if p.lead_time_uncertainty_hours > 6.0:
            reasons.append(f"high lead-time variance (+/-{p.lead_time_uncertainty_hours:.1f}h)")
        if p.operational_feasibility < 0.70:
            reasons.append(f"logistical feasibility constraints ({p.operational_feasibility*100:.0f}%)")

        critique = f" Trade-off: {', '.join(reasons)}." if reasons else ""
        return (
            f"Alternative Option (Rank {rank}): {type_str} delivering {p.units_supplied} units in {lead_time} "
            f"at {cost}.{critique}"
        )

    def _generate_sensitivity_notes(
        self,
        weights: ObjectiveWeights,
        nw: Dict[str, float],
        feasible: List[EvaluatedStrategy],
        excluded: List[ExcludedPathway],
    ) -> List[str]:
        """Produces sensitivity and assumption analysis notes."""
        notes: List[str] = []

        if nw.get("speed", 0) >= 0.25:
            notes.append("Delivery Velocity Sensitivity: Speed weight >= 25% strongly favors rapid local transfers over lower-cost bulk orders.")
        if nw.get("carbon_efficiency", 0) >= 0.10:
            notes.append("Sustainability Sensitivity: Carbon weighting >= 10% elevates consolidated milk-run routes above direct dispatch.")
        if nw.get("stockout_risk", 0) >= 0.15:
            notes.append("Clinical Risk Sensitivity: High stockout penalty suppresses options with extended lead times.")
        if excluded:
            notes.append(f"Constraint Enforcement: {len(excluded)} candidate option(s) pre-filtered to preserve hard clinical/operational thresholds.")

        if feasible:
            top = feasible[0]
            if top.is_pareto_optimal:
                notes.append(f"Frontier Robustness: Top strategy '{top.pathway.name}' is non-dominated across all 10 evaluated dimensions.")

        return notes
