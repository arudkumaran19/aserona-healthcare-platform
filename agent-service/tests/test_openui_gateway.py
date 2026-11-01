"""Tests for OpenUI AI Gateway provider integration."""

import os
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from aserona_agents.config import Settings
from aserona_agents.llm.provider import (
    OpenUIGatewayProvider,
    get_llm_provider,
    get_openai_client,
    MockLLMProvider,
)


@pytest.mark.asyncio
async def test_openui_gateway_initialization():
    provider = OpenUIGatewayProvider(
        api_key="test-key",
        base_url="https://api.thesys.dev/v1/embed",
        model="c1-20250416",
    )
    assert provider.provider_name == "openui_gateway"
    assert provider.model_name == "c1-20250416"
    assert await provider.is_available()


def test_get_openai_client():
    settings = Settings(
        thesys_api_key="test-key-sample",
        thesys_base_url="https://api.thesys.dev/v1/embed",
    )
    client = get_openai_client(settings)
    assert str(client.base_url).rstrip("/") == "https://api.thesys.dev/v1/embed"
    assert client.api_key == "test-key-sample"


def test_factory_returns_openui_gateway_when_configured():
    settings = Settings(
        llm_provider="openui",
        thesys_api_key="sample-key",
        thesys_base_url="https://api.thesys.dev/v1/embed",
        thesys_model="c1-20250416",
    )
    provider = get_llm_provider(settings)
    assert isinstance(provider, OpenUIGatewayProvider)
    assert provider.provider_name == "openui_gateway"


@pytest.mark.asyncio
async def test_openui_gateway_generate_success():
    provider = OpenUIGatewayProvider(
        api_key="sample-key",
        base_url="https://api.thesys.dev/v1/embed",
        model="c1-20250416",
    )
    mock_response = MagicMock()
    mock_choice = MagicMock()
    mock_choice.message.content = "OpenUI Lang Output"
    mock_response.choices = [mock_choice]

    mock_client = MagicMock()
    mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

    with patch.object(provider, "_get_client", return_value=mock_client):
        result = await provider.generate("Test prompt")
        assert result == "OpenUI Lang Output"
        mock_client.chat.completions.create.assert_awaited_once()


@pytest.mark.asyncio
async def test_openui_gateway_fallback_on_error():
    fallback = MockLLMProvider("Fallback Output")
    provider = OpenUIGatewayProvider(
        api_key="sample-key",
        base_url="https://api.thesys.dev/v1/embed",
        model="c1-20250416",
        fallback_provider=fallback,
    )
    mock_client = MagicMock()
    mock_client.chat.completions.create = AsyncMock(side_effect=Exception("Rate limit 429"))

    with patch.object(provider, "_get_client", return_value=mock_client):
        result = await provider.generate("Test prompt")
        assert result == "Fallback Output"
