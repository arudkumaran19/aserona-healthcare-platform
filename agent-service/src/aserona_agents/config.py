"""Aserona Agent Service Configuration.

Loads environment-specific settings from environment variables or .env files.
Supports both Google Gemini (cloud) and Ollama (local) LLM providers.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

# Search for .env in agent-service root first, then project root
_CURRENT_DIR = Path(__file__).resolve().parent
_AGENT_SERVICE_DIR = _CURRENT_DIR.parent.parent  # agent-service/
_PROJECT_ROOT = _AGENT_SERVICE_DIR.parent

if (_AGENT_SERVICE_DIR / ".env").exists():
    load_dotenv(_AGENT_SERVICE_DIR / ".env")
elif (_PROJECT_ROOT / ".env").exists():
    load_dotenv(_PROJECT_ROOT / ".env")
else:
    load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for Aserona Agent Service."""

    environment: str = os.getenv("ENVIRONMENT", "development").lower()

    # Active LLM provider: 'gemini' | 'ollama' | 'openui'
    llm_provider: str = os.getenv("LLM_PROVIDER", "gemini").lower()

    # OpenUI AI Gateway (Thesys) settings
    thesys_api_key: str = os.getenv("THESYS_API_KEY", "")
    thesys_base_url: str = os.getenv("THESYS_BASE_URL", "https://api.thesys.dev/v1/embed").rstrip("/")
    thesys_model: str = os.getenv("THESYS_MODEL", "c1-20250416")

    # Google Gemini settings
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_api_key_secondary: str = os.getenv("GEMINI_API_KEY_SECONDARY", "")
    gemini_api_key_tertiary: str = os.getenv("GEMINI_API_KEY_TERTIARY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")

    # Ollama settings
    ollama_base_url: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "llama3")

    # ASP.NET Core Authoritative Backend API
    aserona_api_base_url: str = (
        os.getenv("ASERONA_API_BASE_URL")
        or os.getenv("ASERONA_API_BASE_URL")
        or "http://localhost:5050"
    ).rstrip("/")

    # Internal service token shared between the .NET API and this agent service.
    # Set via AgentService__ServiceToken in the .env. When empty, internal-token
    # validation is skipped (dev-friendly) but a warning is logged.
    internal_service_token: str = os.getenv("ASERONA_AGENT_SERVICE_TOKEN") or os.getenv("AGENT_SERVICE_TOKEN", "")

    # JWT Authentication settings (shared with ASP.NET Core API)
    jwt_signing_key: str = (
        os.getenv("ASERONA_JWT_SIGNING_KEY")
        or os.getenv("JWT_SIGNING_KEY")
        or os.getenv("Jwt__SigningKey", "")
    )
    jwt_issuer: str = (
        os.getenv("ASERONA_JWT_ISSUER")
        or os.getenv("JWT_ISSUER")
        or os.getenv("Jwt__Issuer", "Aserona.Api")
    )
    jwt_audience: str = (
        os.getenv("ASERONA_JWT_AUDIENCE")
        or os.getenv("JWT_AUDIENCE")
        or os.getenv("Jwt__Audience", "Aserona.Client")
    )

    # OpenRouteService (Routing and Logistics)
    openrouteservice_api_key: str = (
        os.getenv("OPENROUTESERVICE_API_KEY")
        or os.getenv("OpenRouteService__ApiKey")
        or "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjM1NmNjNjY1NGFiOTRlMjM5MDgzNTc2YTY2Nzg2MDlhIiwiaCI6Im11cm11cjY0In0="
    )
    openrouteservice_base_url: str = os.getenv("OPENROUTESERVICE_BASE_URL", "https://api.openrouteservice.org").rstrip("/")

    # Timeouts
    agent_timeout_seconds: float = float(os.getenv("AGENT_TIMEOUT_SECONDS", "30"))
    llm_timeout_seconds: float = float(os.getenv("LLM_TIMEOUT_SECONDS", "30"))

    @property
    def is_thesys_configured(self) -> bool:
        return bool(self.thesys_api_key and self.thesys_api_key.strip())

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


_settings: Settings | None = None


def get_settings(reload: bool = False) -> Settings:
    """Return the active settings instance (singleton unless reload=True)."""
    global _settings
    if _settings is None or reload:
        _settings = Settings(
            environment=os.getenv("ENVIRONMENT", "development").lower(),
            llm_provider=os.getenv("LLM_PROVIDER", "gemini").lower(),
            thesys_api_key=os.getenv("THESYS_API_KEY", ""),
            thesys_base_url=os.getenv("THESYS_BASE_URL", "https://api.thesys.dev/v1/embed").rstrip("/"),
            thesys_model=os.getenv("THESYS_MODEL", "c1-20250416"),
            gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
            gemini_model=os.getenv("GEMINI_MODEL", "gemini-1.5-flash"),
            ollama_base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
            ollama_model=os.getenv("OLLAMA_MODEL", "llama3"),
            aserona_api_base_url=(
                os.getenv("ASERONA_API_BASE_URL")
                or os.getenv("ASERONA_API_BASE_URL")
                or "http://localhost:5050"
            ).rstrip("/"),
            agent_timeout_seconds=float(os.getenv("AGENT_TIMEOUT_SECONDS", "30")),
            llm_timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "30")),
            internal_service_token=os.getenv("ASERONA_AGENT_SERVICE_TOKEN") or os.getenv("AGENT_SERVICE_TOKEN", ""),
            jwt_signing_key=os.getenv("ASERONA_JWT_SIGNING_KEY") or os.getenv("JWT_SIGNING_KEY") or os.getenv("Jwt__SigningKey", ""),
            jwt_issuer=os.getenv("ASERONA_JWT_ISSUER") or os.getenv("JWT_ISSUER") or os.getenv("Jwt__Issuer", "Aserona.Api"),
            jwt_audience=os.getenv("ASERONA_JWT_AUDIENCE") or os.getenv("JWT_AUDIENCE") or os.getenv("Jwt__Audience", "Aserona.Client"),
        )
    return _settings
