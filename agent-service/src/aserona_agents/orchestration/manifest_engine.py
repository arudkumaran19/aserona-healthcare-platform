"""Staged Operational Change Manifest (OCM) Engine for Aserona Agentic AI (Phase 10).

Adheres to the Two-Phase Staged Mutation Protocol:
The AI cannot directly mutate authoritative database state. Instead, it compiles an immutable,
cryptographically hashed Operational Change Manifest with explicit before/after diffs,
which is staged in ASP.NET Core and committed only after dual-signer authorization.
"""

from __future__ import annotations

import hashlib
import json
import time
import uuid
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class MutationTargetType(str, Enum):
    STOCK_TRANSFER = "STOCK_TRANSFER"
    PURCHASE_ORDER = "PURCHASE_ORDER"
    BATCH_QUARANTINE = "BATCH_QUARANTINE"
    SAFETY_STOCK_ADJUSTMENT = "SAFETY_STOCK_ADJUSTMENT"


class FieldDelta(BaseModel):
    """Specific field change showing previous and proposed new value."""
    field_name: str
    previous_value: Any
    proposed_value: Any
    unit: Optional[str] = None


class OperationalChangeManifest(BaseModel):
    """Strongly-typed Staged Operational Change Manifest (OCM)."""
    manifest_id: str = Field(default_factory=lambda: f"ocm-{uuid.uuid4().hex[:12]}")
    created_at_utc: float = Field(default_factory=time.time)
    target_type: MutationTargetType
    entity_id: str = Field(..., description="Target database ID (TransferId, POId, BatchId)")
    summary: str = Field(..., description="Executive summary of the operational mutation")
    jurisdiction: str = Field("SL_NMRA", description="Active regulatory jurisdiction profile")
    
    # State Diffs
    before_state: Dict[str, Any] = Field(default_factory=dict, description="Pre-mutation database snapshot")
    after_state: Dict[str, Any] = Field(default_factory=dict, description="Projected post-mutation state")
    field_deltas: List[FieldDelta] = Field(default_factory=list, description="Computed field-by-field diffs")
    
    # Governance & Sign-off Requirements
    required_signatory_roles: List[str] = Field(default_factory=lambda: ["FacilityManager"])
    requires_dual_signature: bool = True
    sha256_hash: str = Field("", description="Cryptographic SHA-256 seal of the manifest payload")


class ManifestBuilder:
    """Utility class to construct and sign Staged Operational Change Manifests."""

    @classmethod
    def create_manifest(
        cls,
        target_type: MutationTargetType,
        entity_id: str,
        summary: str,
        before_state: Dict[str, Any],
        after_state: Dict[str, Any],
        required_roles: Optional[List[str]] = None,
        jurisdiction: str = "SL_NMRA",
    ) -> OperationalChangeManifest:
        """Constructs manifest, calculates field deltas, and computes SHA-256 seal."""
        deltas: List[FieldDelta] = []

        all_keys = set(before_state.keys()) | set(after_state.keys())
        for k in sorted(all_keys):
            prev = before_state.get(k)
            prop = after_state.get(k)
            if prev != prop:
                deltas.append(
                    FieldDelta(
                        field_name=k,
                        previous_value=prev,
                        proposed_value=prop,
                    )
                )

        roles = required_roles or ["FacilityManager", "PharmacistInCharge"]
        requires_dual = len(roles) >= 2

        manifest = OperationalChangeManifest(
            target_type=target_type,
            entity_id=entity_id,
            summary=summary,
            jurisdiction=jurisdiction,
            before_state=before_state,
            after_state=after_state,
            field_deltas=deltas,
            required_signatory_roles=roles,
            requires_dual_signature=requires_dual,
            sha256_hash="",
        )

        # Compute SHA-256 integrity hash over canonical JSON representation
        raw_payload = json.dumps(
            {
                "manifest_id": manifest.manifest_id,
                "target_type": manifest.target_type.value,
                "entity_id": manifest.entity_id,
                "before_state": manifest.before_state,
                "after_state": manifest.after_state,
                "created_at_utc": manifest.created_at_utc,
            },
            sort_keys=True,
        )
        manifest.sha256_hash = hashlib.sha256(raw_payload.encode("utf-8")).hexdigest()

        return manifest

