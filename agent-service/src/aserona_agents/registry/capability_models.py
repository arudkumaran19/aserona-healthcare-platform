"""Aserona Agent Capability Models and Enums.

Defines typed schemas, lifecycle statuses, execution classifications, and
policies governing capability registration and orchestrator discovery.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict


class CapabilityStatus(str, Enum):
    """Operational availability status of a capability."""
    OPERATIONAL = "OPERATIONAL"
    PARTIALLY_IMPLEMENTED = "PARTIALLY_IMPLEMENTED"
    DISABLED = "DISABLED"
    PLANNED = "PLANNED"


class CapabilityClassification(str, Enum):
    """Execution classification enforcing read-only vs state-changing boundaries."""
    READ_ONLY = "READ_ONLY"
    STATE_CHANGING = "STATE_CHANGING"


class CapabilityRiskTier(str, Enum):
    """Governance risk tier for authorization and approval gating."""
    LOW_READ_ONLY = "LOW_READ_ONLY"
    MODERATE_ANALYTICAL = "MODERATE_ANALYTICAL"
    HIGH_TRANSFER_PROPOSAL = "HIGH_TRANSFER_PROPOSAL"
    CRITICAL_PROCUREMENT_COMMITMENT = "CRITICAL_PROCUREMENT_COMMITMENT"


class CapabilityDefinition(BaseModel):
    """Immutable, typed definition of a capability registered with the orchestrator."""
    model_config = ConfigDict(populate_by_name=True, frozen=True)

    id: str = Field(..., description="Stable unique identifier, e.g. 'inventory.stock_query'")
    name: str = Field(..., description="Human-readable name")
    description: str = Field(..., description="Concise description useful for orchestrator routing")
    owner: str = Field(..., description="Owning agent or backend service, e.g. 'InventoryAgent'")
    supported_intents: List[str] = Field(default_factory=list, description="Intents serviced by this capability")
    input_schema: Dict[str, Any] = Field(default_factory=dict, description="JSON Schema for required inputs")
    output_schema: Dict[str, Any] = Field(default_factory=dict, description="JSON Schema for structured outputs")
    required_fields: List[str] = Field(default_factory=list, description="Mandatory input parameters")
    required_permissions: List[str] = Field(default_factory=list, description="RBAC roles/permissions required")
    classification: CapabilityClassification = Field(default=CapabilityClassification.READ_ONLY)
    risk_tier: CapabilityRiskTier = Field(default=CapabilityRiskTier.LOW_READ_ONLY)
    dependencies: List[str] = Field(default_factory=list, description="Backend service or external API dependencies")
    timeout_seconds: float = Field(default=30.0, ge=1.0, le=120.0)
    max_retries: int = Field(default=2, ge=0, le=5)
    requires_approval: bool = Field(default=False, description="Whether consequential human approval is required")
    status: CapabilityStatus = Field(default=CapabilityStatus.OPERATIONAL)
    version: str = Field(default="1.0.0", description="Semantic version of capability contract")

    def is_operational(self) -> bool:
        """Only capabilities with status OPERATIONAL can be executed by the orchestrator."""
        return self.status == CapabilityStatus.OPERATIONAL

    def is_state_changing(self) -> bool:
        """Whether this capability modifies state or creates binding proposals."""
        return self.classification == CapabilityClassification.STATE_CHANGING
