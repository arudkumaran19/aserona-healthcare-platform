"""Resilient LangGraph Checkpointer provider for Aserona Enterprise Coordinator.

Provides PostgreSQL checkpoint persistence (both sync PostgresSaver and async AsyncPostgresSaver)
across container restarts when configured, with graceful fallback to in-memory checkpointing
during local development or unit testing.
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.checkpoint.memory import MemorySaver

logger = logging.getLogger(__name__)

_GLOBAL_CHECKPOINTER: BaseCheckpointSaver | None = None
_GLOBAL_ASYNC_CHECKPOINTER: Any | None = None


def get_checkpointer(force_memory: bool = False) -> BaseCheckpointSaver:
    """Retrieve or initialize the active LangGraph synchronous checkpointer.

    Priority:
    1. MemorySaver if force_memory=True or during testing.
    2. PostgresSaver if AGENT_CHECKPOINT_POSTGRES_URL / DATABASE_URL is configured and reachable.
    3. MemorySaver as transparent fallback with logged warning.
    """
    global _GLOBAL_CHECKPOINTER
    if _GLOBAL_CHECKPOINTER is not None and not force_memory:
        return _GLOBAL_CHECKPOINTER

    if force_memory:
        return MemorySaver()

    # Check connection string from environment
    pg_url = os.getenv("AGENT_CHECKPOINT_POSTGRES_URL") or os.getenv("DATABASE_URL")
    if pg_url:
        try:
            from langgraph.checkpoint.postgres import PostgresSaver

            logger.info("Initializing PostgreSQL checkpointer persistence for Aserona Agent.")
            clean_url = pg_url.replace("postgresql+asyncpg://", "postgresql://")
            saver = PostgresSaver.from_conn_string(clean_url)
            saver.setup()
            _GLOBAL_CHECKPOINTER = saver
            logger.info("PostgreSQL checkpointer tables verified successfully.")
            return saver
        except Exception as ex:
            logger.warning(
                "Failed to initialize PostgreSQL checkpointer (%s). "
                "Falling back to MemorySaver for coordinator state.",
                ex,
            )

    logger.info("Using in-memory checkpoint saver for Aserona Coordinator.")
    _GLOBAL_CHECKPOINTER = MemorySaver()
    return _GLOBAL_CHECKPOINTER


@asynccontextmanager
async def get_async_checkpointer(
    force_memory: bool = False,
    conn_string: str | None = None,
) -> AsyncIterator[Any]:
    """Retrieve or yield an active AsyncPostgresSaver for asynchronous LangGraph workflows.

    Falls back to MemorySaver if PostgreSQL is unavailable or force_memory=True.
    """
    global _GLOBAL_ASYNC_CHECKPOINTER

    if force_memory:
        yield MemorySaver()
        return

    pg_url = conn_string or os.getenv("AGENT_CHECKPOINT_POSTGRES_URL") or os.getenv("DATABASE_URL")
    if pg_url:
        try:
            from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

            clean_url = pg_url.replace("postgresql+asyncpg://", "postgresql://")
            async with AsyncPostgresSaver.from_conn_string(clean_url) as async_saver:
                try:
                    await async_saver.setup()
                except Exception as setup_ex:
                    logger.debug("AsyncPostgresSaver setup check: %s", setup_ex)
                _GLOBAL_ASYNC_CHECKPOINTER = async_saver
                yield async_saver
                return
        except Exception as ex:
            logger.warning(
                "Failed to initialize AsyncPostgresSaver (%s). Falling back to MemorySaver.",
                ex,
            )

    yield MemorySaver()
