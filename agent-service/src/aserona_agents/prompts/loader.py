"""Aserona Prompt Loader and Resolution Engine.

Provides deterministic prompt resolution, configuration-driven active versioning,
safe rollback handling, caching, and safe operational telemetry.
"""

from __future__ import annotations

import logging
import os
from typing import Any, Dict, Optional, Tuple

from aserona_agents.prompts.models import PromptDefinition
from aserona_agents.prompts.registry import (
    PromptIntegrityError,
    PromptNotFoundError,
    PromptRegistry,
    get_prompt_registry,
)

logger = logging.getLogger(__name__)

DEFAULT_COORDINATOR_PROMPT_VERSION = "1.0.0"
CONFIG_ENV_VAR = "ASERONA_COORDINATOR_PROMPT_VERSION"


class PromptResolutionError(RuntimeError):
    """Raised when a prompt cannot be resolved even after fallback attempts."""
    def __init__(self, prompt_id: str, requested_version: str, reason: str) -> None:
        super().__init__(f"Failed to resolve prompt '{prompt_id}' (requested v{requested_version}): {reason}")
        self.prompt_id = prompt_id
        self.requested_version = requested_version
        self.reason = reason


class PromptLoader:
    """Production prompt loader with caching, hash verification, and fallback handling."""

    def __init__(self, registry: Optional[PromptRegistry] = None) -> None:
        self._registry = registry or get_prompt_registry()
        self._cache: Dict[Tuple[str, str], PromptDefinition] = {}
        self._active_version = os.getenv(CONFIG_ENV_VAR, DEFAULT_COORDINATOR_PROMPT_VERSION).strip()
        self._fallback_version = DEFAULT_COORDINATOR_PROMPT_VERSION

    @property
    def active_version(self) -> str:
        """Currently active prompt version according to environment configuration."""
        return self._active_version

    @active_version.setter
    def active_version(self, version: str) -> None:
        """Set or update the active prompt version."""
        self._active_version = version.strip()

    def resolve_prompt(
        self,
        prompt_id: str,
        version: Optional[str] = None,
    ) -> PromptDefinition:
        """Resolves prompt using requested version, active version, or fallback version.

        Precedence:
        1. Explicitly requested version if provided.
        2. Configured active version (e.g. from ASERONA_COORDINATOR_PROMPT_VERSION).
        3. Known-good fallback version (1.0.0) if the configured version is missing.
        """
        target_version = (version or self._active_version).strip()
        cache_key = (prompt_id, target_version)

        # 1. Fast cache check
        if cache_key in self._cache:
            return self._cache[cache_key]

        # 2. Primary resolution attempt
        try:
            prompt = self._registry.get(prompt_id, target_version)
            self._cache[cache_key] = prompt
            return prompt
        except (PromptNotFoundError, PromptIntegrityError) as err:
            logger.warning(
                "Primary prompt resolution failed for '%s' v%s: %s. Attempting fallback to v%s.",
                prompt_id,
                target_version,
                err,
                self._fallback_version,
            )

        # 3. Fallback resolution attempt if different from target
        if target_version != self._fallback_version:
            fallback_key = (prompt_id, self._fallback_version)
            if fallback_key in self._cache:
                return self._cache[fallback_key]

            try:
                fallback_prompt = self._registry.get(prompt_id, self._fallback_version)
                self._cache[fallback_key] = fallback_prompt
                logger.info(
                    "Successfully resolved prompt '%s' using fallback version v%s",
                    prompt_id,
                    self._fallback_version,
                )
                return fallback_prompt
            except Exception as fb_err:
                raise PromptResolutionError(
                    prompt_id,
                    target_version,
                    f"Primary resolution failed, and fallback to v{self._fallback_version} also failed: {fb_err}",
                ) from fb_err

        raise PromptResolutionError(
            prompt_id,
            target_version,
            f"Prompt '{prompt_id}' version '{target_version}' is not registered or failed verification.",
        )

    def get_prompt_content(
        self,
        prompt_id: str,
        version: Optional[str] = None,
    ) -> str:
        """Convenience method to retrieve prompt text directly."""
        prompt = self.resolve_prompt(prompt_id, version=version)
        return prompt.content

    def get_prompt_telemetry(
        self,
        prompt_id: str,
        version: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Returns safe telemetry metadata for execution events and audit logging."""
        prompt = self.resolve_prompt(prompt_id, version=version)
        telemetry = prompt.to_telemetry()
        telemetry["active_version"] = self._active_version
        telemetry["is_fallback"] = (prompt.version != (version or self._active_version))
        return telemetry

    def rollback_to_version(self, version: str) -> None:
        """Rollback the active prompt version to a verified target version."""
        if not version or not version.strip():
            raise ValueError("Target rollback version cannot be empty.")
        v = version.strip()
        self.active_version = v
        logger.info("Rolled back active coordinator prompt version to '%s'", v)


_prompt_loader: Optional[PromptLoader] = None


def get_prompt_loader() -> PromptLoader:
    """Return the global PromptLoader singleton."""
    global _prompt_loader
    if _prompt_loader is None:
        _prompt_loader = PromptLoader()
    return _prompt_loader
