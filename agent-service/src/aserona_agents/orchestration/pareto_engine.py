"""Multi-Objective Pareto Trade-Off Optimization Engine for Aserona Agentic AI.

Evaluates competing operational supply-chain pathways across core clinical and ESG dimensions:
1. Speed to Delivery (T_arr)
2. Total Financial Cost (C_tot)
3. Remaining Shelf-Life and FEFO Alignment (R_shelf)
4. Donor Network Equity / Retained Safety Buffer (E_net)
5. Cold-Chain Excursion Urgency & Thermal Transit Risk (U_cold)
6. Epidemic Surge Coverage Multiplier (S_epi)
7. Transport Carbon Emissions & Green Milk-Run Efficiency (C_esg)

Determines the mathematical Pareto frontier and produces ranked trade-off explanations.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class PathwayStrategyType(str, Enum):
    REDISTRIBUTION = "REDISTRIBUTION"
    EMERGENCY_PO = "EMERGENCY_PO"
    COMBINED_DUAL_SOURCE = "COMBINED_DUAL_SOURCE"
    LOCAL_STOCKPILE_SALVAGE = "LOCAL_STOCKPILE_SALVAGE"


class OperationalPathway(BaseModel):
    """Candidate operational strategy for resolving a medicine deficit."""
    pathway_id: str = Field(..., description="Unique strategy identifier")
    name: str = Field(..., description="Human-readable strategy name")
    strategy_type: PathwayStrategyType = Field(..., description="Strategy category")
    
    # 4 Core Dimensions
    delivery_hours: float = Field(..., ge=0.0, description="Estimated time of arrival in hours")
    financial_cost_lkr: float = Field(..., ge=0.0, description="Total operational cost in LKR")
    shelf_life_days: float = Field(..., ge=0.0, description="Remaining shelf life of allocated units in days")
    donor_retained_buffer_pct: float = Field(
        100.0,
        ge=0.0,
        le=100.0,
        description="Percentage of safety buffer remaining at donor facility post-transfer",
    )
    
    # Qualitative & Specialized Domain Attributes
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
    epidemic_surge_coverage_pct: float = Field(
        100.0,
        ge=0.0,
        le=100.0,
        description="Percentage of projected 14-day epidemic surge demand covered",
    )
    carbon_emissions_kg: float = Field(
        0.0,
        ge=0.0,
        description="Vehicle transport carbon footprint in kg CO2e",
    )
    units_supplied: int = Field(..., gt=0, description="Total units delivered by this pathway")
    donor_facility_name: Optional[str] = Field(None, description="Donor hospital if redistribution")
    supplier_name: Optional[str] = Field(None, description="Supplier if procurement")
    details: Dict[str, Any] = Field(default_factory=dict, description="Metadata and breakdown")


class ObjectiveWeights(BaseModel):
    """Weights for multi-attribute utility calculation (must sum to ~1.0)."""
    weight_speed: float = Field(0.30, ge=0.0, le=1.0, description="Weight for delivery velocity")
    weight_cost: float = Field(0.20, ge=0.0, le=1.0, description="Weight for financial efficiency")
    weight_shelf_life: float = Field(0.15, ge=0.0, le=1.0, description="Weight for shelf-life longevity")
    weight_donor_equity: float = Field(0.15, ge=0.0, le=1.0, description="Weight for donor network health")
    weight_cold_chain_urgency: float = Field(0.10, ge=0.0, le=1.0, description="Weight for cold-chain excursion mitigation")
    weight_epidemic_surge: float = Field(0.05, ge=0.0, le=1.0, description="Weight for epidemic surge coverage")
    weight_carbon_efficiency: float = Field(0.05, ge=0.0, le=1.0, description="Weight for vehicle transport carbon reduction")


class EvaluatedStrategy(BaseModel):
    """Outcome of Pareto multi-objective ranking for an operational pathway."""
    pathway: OperationalPathway
    composite_score: float = Field(..., ge=0.0, le=100.0, description="Composite utility score out of 100")
    speed_score: float = Field(..., ge=0.0, le=100.0)
    cost_score: float = Field(..., ge=0.0, le=100.0)
    shelf_life_score: float = Field(..., ge=0.0, le=100.0)
    donor_equity_score: float = Field(..., ge=0.0, le=100.0)
    cold_chain_urgency_score: float = Field(100.0, ge=0.0, le=100.0, description="Cold chain protection score")
    epidemic_surge_score: float = Field(100.0, ge=0.0, le=100.0, description="Epidemic surge fulfillment score")
    carbon_efficiency_score: float = Field(100.0, ge=0.0, le=100.0, description="Green logistics carbon score")
    is_pareto_optimal: bool = Field(False, description="True if non-dominated on the multi-objective frontier")
    rank: int = Field(..., ge=1, description="Ranking among evaluated options (1 = highest score)")
    tradeoff_summary: str = Field(..., description="Executive explanation of trade-offs made")


class ParetoOptimizationEngine:
    """Computes Pareto dominance and multi-criteria utility rankings for supply operations."""

    def __init__(self, default_weights: Optional[ObjectiveWeights] = None):
        self.weights = default_weights or ObjectiveWeights()

    def evaluate_pathways(
        self,
        pathways: List[OperationalPathway],
        weights: Optional[ObjectiveWeights] = None,
    ) -> List[EvaluatedStrategy]:
        """Evaluates and ranks all candidate pathways, identifying the Pareto frontier."""
        if not pathways:
            return []

        w = weights or self.weights

        # Determine min/max ranges for normalization
        min_hours = min(p.delivery_hours for p in pathways)
        max_hours = max(p.delivery_hours for p in pathways)
        min_cost = min(p.financial_cost_lkr for p in pathways)
        max_cost = max(p.financial_cost_lkr for p in pathways)
        min_shelf = min(p.shelf_life_days for p in pathways)
        max_shelf = max(p.shelf_life_days for p in pathways)
        min_buffer = min(p.donor_retained_buffer_pct for p in pathways)
        max_buffer = max(p.donor_retained_buffer_pct for p in pathways)
        min_carbon = min(p.carbon_emissions_kg for p in pathways)
        max_carbon = max(p.carbon_emissions_kg for p in pathways)
        min_surge = min(p.epidemic_surge_coverage_pct for p in pathways)
        max_surge = max(p.epidemic_surge_coverage_pct for p in pathways)

        # 1. Compute individual dimension scores (0 to 100)
        scored: List[Dict[str, Any]] = []
        for p in pathways:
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

            # Penalty for excessive thermal transit risk
            cold_chain_penalty = p.cold_chain_transit_risk * 15.0

            raw_composite = (
                w.weight_speed * speed_score
                + w.weight_cost * cost_score
                + w.weight_shelf_life * shelf_score
                + w.weight_donor_equity * equity_score
                + w.weight_cold_chain_urgency * cold_score
                + w.weight_epidemic_surge * surge_score
                + w.weight_carbon_efficiency * carbon_score
            ) - cold_chain_penalty

            composite = max(0.0, min(100.0, raw_composite))

            scored.append({
                "pathway": p,
                "speed_score": round(speed_score, 1),
                "cost_score": round(cost_score, 1),
                "shelf_life_score": round(shelf_score, 1),
                "donor_equity_score": round(equity_score, 1),
                "cold_chain_urgency_score": round(cold_score, 1),
                "epidemic_surge_score": round(surge_score, 1),
                "carbon_efficiency_score": round(carbon_score, 1),
                "composite_score": round(composite, 1),
            })

        # 2. Determine Pareto Dominance across dimensions
        for i, item_a in enumerate(scored):
            pa = item_a["pathway"]
            is_dominated = False
            for j, item_b in enumerate(scored):
                if i == j:
                    continue
                pb = item_b["pathway"]

                # Dimension comparisons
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

                no_worse = (
                    (b_better_hours or b_same_hours)
                    and (b_better_cost or b_same_cost)
                    and (b_better_shelf or b_same_shelf)
                    and (b_better_buff or b_same_buff)
                    and (b_better_carbon or b_same_carbon)
                    and (b_better_surge or b_same_surge)
                    and (b_better_cold or b_same_cold)
                )
                strictly_better = (
                    b_better_hours or b_better_cost or b_better_shelf or b_better_buff
                    or b_better_carbon or b_better_surge or b_better_cold
                )

                if no_worse and strictly_better:
                    is_dominated = True
                    break

            item_a["is_pareto_optimal"] = not is_dominated

        # 3. Sort by composite score descending
        scored.sort(key=lambda x: x["composite_score"], reverse=True)

        # 4. Build output models with trade-off rationale
        results: List[EvaluatedStrategy] = []
        for idx, item in enumerate(scored, start=1):
            p = item["pathway"]
            rationale = self._generate_tradeoff_summary(p, item, idx)

            results.append(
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
                    is_pareto_optimal=item["is_pareto_optimal"],
                    rank=idx,
                    tradeoff_summary=rationale,
                )
            )

        return results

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

        critique = f" Trade-off: {', '.join(reasons)}." if reasons else ""
        return (
            f"Alternative Option (Rank {rank}): {type_str} delivering {p.units_supplied} units in {lead_time} "
            f"at {cost}.{critique}"
        )
