"""Aserona Prompt Registry.

Governs versioned prompt storage, deterministic retrieval, hash verification,
and metadata validation for agent prompts.
"""

from __future__ import annotations

import logging
from typing import Dict, List, Optional, Tuple

from aserona_agents.prompts.coordinator.v1_0_0 import V1_0_0_PROMPTS
from aserona_agents.prompts.models import PromptDefinition, PromptMetadata

logger = logging.getLogger(__name__)


class PromptNotFoundError(KeyError):
    """Raised when a requested prompt_id or version does not exist in the registry."""
    def __init__(self, prompt_id: str, version: str) -> None:
        super().__init__(f"Prompt '{prompt_id}' version '{version}' not found in registry.")
        self.prompt_id = prompt_id
        self.version = version


class PromptIntegrityError(ValueError):
    """Raised when a prompt's content hash does not match its declared metadata hash."""
    def __init__(self, prompt_id: str, version: str, expected: str, actual: str) -> None:
        super().__init__(
            f"Prompt integrity check failed for '{prompt_id}' v{version}: "
            f"expected hash '{expected}', got '{actual}'."
        )
        self.prompt_id = prompt_id
        self.version = version
        self.expected = expected
        self.actual = actual


class PromptRegistry:
    """In-memory, hash-verified prompt registry."""

    def __init__(self) -> None:
        self._prompts: Dict[Tuple[str, str], PromptDefinition] = {}
        self._register_default_prompts()

    def register(self, prompt: PromptDefinition) -> None:
        """Register a versioned prompt after verifying its content hash."""
        key = (prompt.prompt_id, prompt.version)
        if key in self._prompts:
            raise ValueError(f"Prompt '{prompt.prompt_id}' version '{prompt.version}' is already registered.")

        # Cryptographic content hash verification
        actual_hash = PromptDefinition.compute_hash(prompt.content)
        if actual_hash != prompt.content_hash:
            raise PromptIntegrityError(
                prompt.prompt_id,
                prompt.version,
                expected=prompt.content_hash,
                actual=actual_hash,
            )

        self._prompts[key] = prompt
        logger.debug("Registered prompt: id='%s', version='%s', hash='%s'", prompt.prompt_id, prompt.version, actual_hash[:8])

    def get(self, prompt_id: str, version: str) -> PromptDefinition:
        """Retrieve a specific prompt version or raise PromptNotFoundError."""
        key = (prompt_id, version)
        if key not in self._prompts:
            raise PromptNotFoundError(prompt_id, version)
        return self._prompts[key]

    def has(self, prompt_id: str, version: str) -> bool:
        """Check if a prompt version is registered."""
        return (prompt_id, version) in self._prompts

    def list_all(self) -> List[PromptDefinition]:
        """List all registered prompt definitions."""
        return list(self._prompts.values())

    def list_versions(self, prompt_id: str) -> List[str]:
        """List all registered versions for a given prompt identifier."""
        return [ver for (pid, ver) in self._prompts.keys() if pid == prompt_id]

    def _register_default_prompts(self) -> None:
        """Register the baseline v1.0.0 prompts."""
        for prompt in V1_0_0_PROMPTS.values():
            self.register(prompt)


_prompt_registry: Optional[PromptRegistry] = None


def get_prompt_registry() -> PromptRegistry:
    """Return the global PromptRegistry singleton."""
    global _prompt_registry
    if _prompt_registry is None:
        _prompt_registry = PromptRegistry()
    return _prompt_registry
