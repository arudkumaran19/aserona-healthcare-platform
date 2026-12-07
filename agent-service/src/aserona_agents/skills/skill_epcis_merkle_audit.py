"""Skill: EPCIS 2.0 Event Integrity and Merkle Tree Audit Verification (skill_epcis_merkle_audit).

Provides cryptographic integrity verification for pharmaceutical custody events:
1. Canonical serialization of EPCIS 2.0 event documents.
2. SHA-256 leaf hash calculation.
3. Binary Merkle tree construction, root computation, proof generation, and verification.
4. Tamper-detection across serialized batch custody records.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class MerkleProofStep(BaseModel):
    """Single sibling step in a Merkle verification path."""
    sibling_hash: str
    is_left: bool


class MerkleProof(BaseModel):
    """Proof that a specific leaf hash is included in a Merkle root."""
    leaf_hash: str
    leaf_index: int
    merkle_root: str
    proof_steps: List[MerkleProofStep]


class MerkleTreeResult(BaseModel):
    """Merkle tree calculation summary."""
    merkle_root: str
    leaf_count: int
    tree_depth: int
    leaf_hashes: List[str]
    calculated_at_utc: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class EpcisEventIntegrityReport(BaseModel):
    """Full integrity report verifying a set of EPCIS 2.0 event records."""
    is_valid: bool
    computed_merkle_root: str
    expected_merkle_root: Optional[str]
    total_events: int
    tampered_indices: List[int] = Field(default_factory=list)
    event_hashes: List[str] = Field(default_factory=list)
    verification_notes: List[str] = Field(default_factory=list)


def canonicalize_json(data: Any) -> bytes:
    """Produce deterministic UTF-8 canonical JSON bytes with sorted keys."""
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")


def calculate_sha256_hex(data: bytes) -> str:
    """Calculate lowercase hexadecimal SHA-256 digest."""
    return hashlib.sha256(data).hexdigest()


def calculate_epcis_event_hash(event: Dict[str, Any]) -> str:
    """Calculate the canonical SHA-256 hash of an individual EPCIS 2.0 event dictionary."""
    canonical_bytes = canonicalize_json(event)
    return calculate_sha256_hex(canonical_bytes)


def combine_hashes(left_hash: str, right_hash: str) -> str:
    """Combine two child hashes into a parent Merkle node hash using SHA-256."""
    combined = (left_hash + right_hash).encode("utf-8")
    return calculate_sha256_hex(combined)


def build_epcis_merkle_tree(leaf_hashes: List[str]) -> MerkleTreeResult:
    """Build a binary Merkle tree over a list of leaf hashes.

    If the number of leaves at any level is odd, the last leaf is duplicated
    according to standard cryptographic Merkle tree specifications (RFC 6962).

    Args:
        leaf_hashes: List of hexadecimal SHA-256 leaf hashes.

    Returns:
        MerkleTreeResult with root, leaf count, depth, and leaves.
    """
    if not leaf_hashes:
        empty_root = calculate_sha256_hex(b"")
        return MerkleTreeResult(
            merkle_root=empty_root,
            leaf_count=0,
            tree_depth=0,
            leaf_hashes=[],
        )

    current_level = list(leaf_hashes)
    depth = 0

    while len(current_level) > 1:
        depth += 1
        next_level: List[str] = []
        for i in range(0, len(current_level), 2):
            left = current_level[i]
            right = current_level[i + 1] if (i + 1) < len(current_level) else left
            next_level.append(combine_hashes(left, right))
        current_level = next_level

    return MerkleTreeResult(
        merkle_root=current_level[0],
        leaf_count=len(leaf_hashes),
        tree_depth=depth,
        leaf_hashes=leaf_hashes,
    )


def generate_merkle_proof(leaf_hashes: List[str], target_index: int) -> MerkleProof:
    """Generate a cryptographic inclusion proof for a leaf at target_index.

    Args:
        leaf_hashes: Complete list of leaves in the tree.
        target_index: 0-based index of the target leaf.

    Returns:
        MerkleProof with sibling hash path.

    Raises:
        IndexError: If target_index is out of range.
    """
    if target_index < 0 or target_index >= len(leaf_hashes):
        raise IndexError(f"Target index {target_index} out of range for leaf count {len(leaf_hashes)}")

    proof_steps: List[MerkleProofStep] = []
    current_level = list(leaf_hashes)
    idx = target_index

    while len(current_level) > 1:
        if idx % 2 == 0:
            # Current node is left child; sibling is right
            sibling_idx = idx + 1 if (idx + 1) < len(current_level) else idx
            proof_steps.append(MerkleProofStep(sibling_hash=current_level[sibling_idx], is_left=False))
        else:
            # Current node is right child; sibling is left
            sibling_idx = idx - 1
            proof_steps.append(MerkleProofStep(sibling_hash=current_level[sibling_idx], is_left=True))

        next_level: List[str] = []
        for i in range(0, len(current_level), 2):
            left = current_level[i]
            right = current_level[i + 1] if (i + 1) < len(current_level) else left
            next_level.append(combine_hashes(left, right))
        current_level = next_level
        idx = idx // 2

    return MerkleProof(
        leaf_hash=leaf_hashes[target_index],
        leaf_index=target_index,
        merkle_root=current_level[0],
        proof_steps=proof_steps,
    )


def verify_merkle_proof(proof: MerkleProof) -> bool:
    """Verify whether a MerkleProof successfully hashes to its declared root."""
    current_hash = proof.leaf_hash

    for step in proof.proof_steps:
        if step.is_left:
            current_hash = combine_hashes(step.sibling_hash, current_hash)
        else:
            current_hash = combine_hashes(current_hash, step.sibling_hash)

    return current_hash.lower() == proof.merkle_root.lower()


def verify_epcis_event_stream_integrity(
    events: List[Dict[str, Any]],
    expected_merkle_root: Optional[str] = None,
) -> EpcisEventIntegrityReport:
    """Verify integrity of a sequence of EPCIS 2.0 events against an expected Merkle root.

    Args:
        events: Ordered list of EPCIS event payloads.
        expected_merkle_root: Optional anchor root (e.g. from immutable audit log).

    Returns:
        EpcisEventIntegrityReport detailing integrity status and any discrepancies.
    """
    if not events:
        empty_root = calculate_sha256_hex(b"")
        return EpcisEventIntegrityReport(
            is_valid=True if (expected_merkle_root is None or expected_merkle_root == empty_root) else False,
            computed_merkle_root=empty_root,
            expected_merkle_root=expected_merkle_root,
            total_events=0,
            verification_notes=["Empty event sequence analyzed."],
        )

    leaf_hashes = [calculate_epcis_event_hash(e) for e in events]
    tree_result = build_epcis_merkle_tree(leaf_hashes)

    notes = [
        f"Processed {len(events)} EPCIS 2.0 events.",
        f"Computed Merkle root: {tree_result.merkle_root}.",
    ]

    is_valid = True
    if expected_merkle_root is not None:
        if tree_result.merkle_root.lower() == expected_merkle_root.lower():
            notes.append("Computed Merkle root matches authoritative anchor root exactly.")
        else:
            is_valid = False
            notes.append(
                f"INTEGRITY BREACH: Computed Merkle root ({tree_result.merkle_root}) "
                f"does not match expected anchor root ({expected_merkle_root})."
            )

    return EpcisEventIntegrityReport(
        is_valid=is_valid,
        computed_merkle_root=tree_result.merkle_root,
        expected_merkle_root=expected_merkle_root,
        total_events=len(events),
        event_hashes=leaf_hashes,
        verification_notes=notes,
    )

