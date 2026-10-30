"""Structured logging with correlation ID support for Aserona Agent Service."""

import json
import logging
import time
from typing import Any, Dict, Optional


class StructuredJsonFormatter(logging.Formatter):
    """Formats log records as structured JSON for centralized observability."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry: Dict[str, Any] = {
            "timestamp": self.formatTime(record, self.datefmt),
            "level": record.levelname,
            "service": "aserona-agent-service",
            "logger": record.name,
            "message": record.getMessage(),
        }

        # Extract correlation ID from record or default to None
        correlation_id = getattr(record, "correlation_id", None)
        if correlation_id:
            log_entry["correlation_id"] = correlation_id

        # Extract extra structured fields
        if hasattr(record, "extra_fields") and isinstance(record.extra_fields, dict):
            log_entry.update(record.extra_fields)

        if record.exc_info:
            log_entry["exception"] = self.formatException(record.exc_info)

        return json.dumps(log_entry)


def setup_structured_logging(level: int = logging.INFO) -> None:
    """Configures structured JSON logging as the default handler."""
    root_logger = logging.getLogger("aserona_agents")
    root_logger.setLevel(level)

    # Avoid duplicate handlers
    if not root_logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(StructuredJsonFormatter())
        root_logger.addHandler(handler)


def get_agent_logger(name: str) -> logging.Logger:
    """Returns a named logger configured for the agent service."""
    return logging.getLogger(f"aserona_agents.{name}")

