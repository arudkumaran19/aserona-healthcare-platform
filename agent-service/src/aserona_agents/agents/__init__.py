"""Specialized sub-agents for Aserona Healthcare Intelligence Platform."""

from aserona_agents.agents.cold_chain_agent import ColdChainAgent, ColdChainAssessment
from aserona_agents.agents.demand_shortage_agent import DemandShortageAgent
from aserona_agents.agents.eco_logistics_agent import EcoLogisticsAgent, EcoLogisticsResult
from aserona_agents.agents.epidemic_foresight_agent import EpidemicForesightAgent, EpidemicForesightBrief
from aserona_agents.agents.formulary_agent import FormularyAgent, FormularyRecommendation
from aserona_agents.agents.inventory_agent import InventoryAgent
from aserona_agents.agents.procurement_validation_agent import ProcurementValidationAgent
from aserona_agents.agents.recall_containment_agent import RecallContainmentAgent, RecallContainmentPlan
from aserona_agents.agents.redistribution_agent import RedistributionAgent
from aserona_agents.agents.supplier_risk_agent import DualSourcingSplit, SupplierRiskAgent, SupplierRiskEvaluation

# Architectural Aliases
ColdChainComplianceAgent = ColdChainAgent
FormularyLogisticsAgent = FormularyAgent
SupplierRiskIntelligenceAgent = SupplierRiskAgent

__all__ = [
    "ColdChainAgent",
    "ColdChainAssessment",
    "ColdChainComplianceAgent",
    "DemandShortageAgent",
    "DualSourcingSplit",
    "EcoLogisticsAgent",
    "EcoLogisticsResult",
    "EpidemicForesightAgent",
    "EpidemicForesightBrief",
    "FormularyAgent",
    "FormularyRecommendation",
    "FormularyLogisticsAgent",
    "InventoryAgent",
    "ProcurementValidationAgent",
    "RecallContainmentAgent",
    "RecallContainmentPlan",
    "RedistributionAgent",
    "SupplierRiskAgent",
    "SupplierRiskEvaluation",
    "SupplierRiskIntelligenceAgent",
]
