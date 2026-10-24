"""Aserona Prompt Management System - Typed Models and Metadata.

Defines schemas, lifecycle statuses, metadata, and hash-verification utilities
for version-controlled coordinator and agent prompts.
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List
from pydantic import BaseModel, Field, ConfigDict


class PromptStatus(str, Enum):
    """Lifecycle status of a versioned prompt."""
    DRAFT = "DRAFT"
    ACTIVE = "ACTIVE"
    DEPRECATED = "DEPRECATED"


class PromptMetadata(BaseModel):
    """Immutable, typed metadata describing a versioned prompt."""
    model_config = ConfigDict(populate_by_name=True, frozen=True)

    prompt_id: str = Field(..., description="Stable logical identifier, e.g. 'coordinator.system'")
    version: str = Field(..., description="Explicit semantic version, e.g. '1.0.0'")
    description: str = Field(..., description="Intended behavior and operational scope")
    owner: str = Field(default="CoordinatorAgent", description="Component responsible for maintenance")
    status: PromptStatus = Field(default=PromptStatus.ACTIVE, description="Lifecycle status")
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO timestamp when version was authored",
    )
    updated_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat(),
        description="ISO timestamp when version was last verified",
    )
    content_hash: str = Field(..., description="Deterministic SHA-256 hash of the exact prompt content")
    supported_contract_version: str = Field(
        default="1.0.0",
        description="Compatible coordinator request/response contract version",
    )
    required_capabilities: List[str] = Field(
        default_factory=list,
        description="List of capability IDs required or referenced by the prompt",
    )
    model_requirements: Dict[str, Any] = Field(
        default_factory=dict,
        description="Configuration constraints (e.g. min_tokens, temperature range)",
    )
    change_summary: str = Field(default="", description="Brief description of behavioral changes in this version")


class PromptDefinition(BaseModel):
    """Complete, validated prompt definition containing metadata and content."""
    model_config = ConfigDict(populate_by_name=True, frozen=True)

    metadata: PromptMetadata
    content: str

    @classmethod
    def compute_hash(cls, content: str) -> str:
        """Compute deterministic SHA-256 hex digest for prompt content."""
        normalized = content.strip().encode("utf-8")
        return hashlib.sha256(normalized).hexdigest()

    def verify_hash(self) -> bool:
        """Verify that the actual content matches the declared content_hash."""
        actual_hash = self.compute_hash(self.content)
        return actual_hash == self.metadata.content_hash

    @property
    def prompt_id(self) -> str:
        return self.metadata.prompt_id

    @property
    def version(self) -> str:
        return self.metadata.version

    @property
    def content_hash(self) -> str:
        return self.metadata.content_hash

    def to_telemetry(self) -> Dict[str, str]:
        """Safe metadata representation for audit logging and execution telemetry (no raw prompt text or secrets)."""
        return {
            "prompt_id": self.metadata.prompt_id,
            "prompt_version": self.metadata.version,
            "prompt_hash": self.metadata.content_hash,
            "contract_version": self.metadata.supported_contract_version,
            "status": self.metadata.status.value,
        }
