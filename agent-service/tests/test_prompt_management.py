"""Tests for the Coordinator Prompt Management and Versioning System.

Covers:
1. Loading known prompt versions (1.0.0 baseline).
2. Content-hash computation and cryptographic verification.
3. Content-hash mismatch detection (PromptIntegrityError).
4. Unknown version and prompt handling (PromptNotFoundError, PromptResolutionError).
5. Duplicate registration rejection.
6. Environment-variable driven active version selection.
7. Graceful fallback to verified baseline (1.0.0) when configured version is missing.
8. Safe telemetry output (IDs, versions, hashes; no raw secrets).
9. Immutability / frozen model enforcement.
10. Rollback to target version.
"""

import os
import pytest
from pydantic import ValidationError

from aserona_agents.prompts.models import (
    PromptDefinition,
    PromptMetadata,
    PromptStatus,
)
from aserona_agents.prompts.registry import (
    PromptIntegrityError,
    PromptNotFoundError,
    PromptRegistry,
)
from aserona_agents.prompts.loader import (
    DEFAULT_COORDINATOR_PROMPT_VERSION,
    PromptLoader,
    PromptResolutionError,
)


def test_baseline_v1_prompts_are_registered_and_verified():
    registry = PromptRegistry()
    prompts = registry.list_all()
    assert len(prompts) >= 10

    # Ensure all default prompts verify their cryptographic hash
    for p in prompts:
        assert p.verify_hash() is True
        assert p.metadata.version == "1.0.0"
        assert p.metadata.status == PromptStatus.ACTIVE
        assert len(p.metadata.content_hash) == 64


def test_resolve_known_prompt_by_id_and_version():
    registry = PromptRegistry()
    prompt = registry.get("coordinator.system", "1.0.0")
    assert prompt.prompt_id == "coordinator.system"
    assert prompt.version == "1.0.0"
    assert "Aserona Multi-Agent Clinical Supply Coordinator" in prompt.content


def test_prompt_hash_verification_detects_tampering():
    test_content = "This is a prompt content string."
    good_hash = PromptDefinition.compute_hash(test_content)
    tampered_hash = "0" * 64

    meta = PromptMetadata(
        prompt_id="test.tampered",
        version="1.0.0",
        description="Tampered prompt test",
        content_hash=tampered_hash,
    )

    bad_prompt = PromptDefinition(metadata=meta, content=test_content)
    assert bad_prompt.verify_hash() is False

    registry = PromptRegistry()
    with pytest.raises(PromptIntegrityError) as exc_info:
        registry.register(bad_prompt)
    assert "Prompt integrity check failed" in str(exc_info.value)


def test_duplicate_registration_rejected():
    registry = PromptRegistry()
    prompt = registry.get("coordinator.system", "1.0.0")
    with pytest.raises(ValueError) as exc_info:
        registry.register(prompt)
    assert "already registered" in str(exc_info.value)


def test_unknown_prompt_raises_not_found():
    registry = PromptRegistry()
    with pytest.raises(PromptNotFoundError):
        registry.get("nonexistent.prompt", "1.0.0")

    with pytest.raises(PromptNotFoundError):
        registry.get("coordinator.system", "9.9.9")


def test_loader_uses_active_version_and_caches():
    registry = PromptRegistry()
    loader = PromptLoader(registry=registry)
    assert loader.active_version == "1.0.0"

    p1 = loader.resolve_prompt("coordinator.synthesis.inventory_audit")
    assert p1.version == "1.0.0"
    # Repeated call hits cache
    p2 = loader.resolve_prompt("coordinator.synthesis.inventory_audit")
    assert p1 is p2


def test_loader_falls_back_when_configured_version_is_missing(monkeypatch):
    monkeypatch.setenv("ASERONA_COORDINATOR_PROMPT_VERSION", "2.5.0")
    registry = PromptRegistry()
    loader = PromptLoader(registry=registry)
    assert loader.active_version == "2.5.0"

    # Requested version 2.5.0 does not exist, so loader falls back to 1.0.0
    prompt = loader.resolve_prompt("coordinator.system")
    assert prompt.version == "1.0.0"

    # Telemetry records fallback status
    telemetry = loader.get_prompt_telemetry("coordinator.system")
    assert telemetry["prompt_version"] == "1.0.0"
    assert telemetry["active_version"] == "2.5.0"
    assert telemetry["is_fallback"] is True


def test_loader_fails_safely_when_prompt_completely_missing():
    registry = PromptRegistry()
    loader = PromptLoader(registry=registry)
    with pytest.raises(PromptResolutionError) as exc_info:
        loader.resolve_prompt("totally.fabricated.prompt")
    assert "Failed to resolve prompt" in str(exc_info.value)


def test_loader_rollback_to_version():
    registry = PromptRegistry()
    loader = PromptLoader(registry=registry)
    loader.active_version = "2.0.0"
    assert loader.active_version == "2.0.0"

    loader.rollback_to_version("1.0.0")
    assert loader.active_version == "1.0.0"


def test_safe_telemetry_contains_no_raw_prompt_text_or_secrets():
    registry = PromptRegistry()
    loader = PromptLoader(registry=registry)
    telemetry = loader.get_prompt_telemetry("coordinator.synthesis.shortage_analysis")

    assert "prompt_id" in telemetry
    assert "prompt_version" in telemetry
    assert "prompt_hash" in telemetry
    assert "content" not in telemetry
    assert "api_key" not in telemetry
    assert "token" not in telemetry


def test_models_are_frozen_and_immutable():
    registry = PromptRegistry()
    prompt = registry.get("coordinator.system", "1.0.0")
    with pytest.raises(ValidationError):
        prompt.content = "New mutated prompt content"


@pytest.mark.asyncio
async def test_coordinator_agent_prompt_loader_integration():
    from aserona_agents.orchestration.coordinator import CoordinatorAgent
    agent = CoordinatorAgent()
    assert agent.active_prompt_version == "1.0.0"

    resolved = agent.resolve_prompt("coordinator.synthesis.shortage_analysis")
    assert resolved.version == "1.0.0"
    assert resolved.metadata.prompt_id == "coordinator.synthesis.shortage_analysis"
    assert len(resolved.content_hash) == 64


@pytest.mark.asyncio
async def test_coordinator_execution_records_prompt_telemetry():
    from aserona_agents.orchestration.coordinator import CoordinatorAgent
    from unittest.mock import AsyncMock

    mock_llm = AsyncMock()
    mock_llm.is_available.return_value = True
    mock_llm.generate.return_value = "Paracetamol 500mg currently has 500 units available in stock. No shortage risk detected."

    agent = CoordinatorAgent(llm_provider=mock_llm)
    result = await agent.run(
        objective="What is the stock of Paracetamol 500mg at General Hospital?",
        facility_id="fac-001",
        medicine_id="med-001",
    )

    events = result.get("execution_events", [])
    prompt_events = [e for e in events if "CoordinatorPromptResolution" in e.get("step_name", "")]
    assert len(prompt_events) >= 1

    prompt_event = prompt_events[0]
    telemetry = prompt_event.get("telemetry", {})
    assert "prompt_id" in telemetry
    assert "prompt_version" in telemetry
    assert "prompt_hash" in telemetry
    # Ensure no secrets or full prompt strings are logged in telemetry
    assert "content" not in telemetry
    assert "api_key" not in telemetry

