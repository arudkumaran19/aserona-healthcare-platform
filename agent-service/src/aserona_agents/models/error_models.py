"""Aserona Structured Error Contracts and Error Codes.

Implements centralized, machine-readable error categories that do not leak raw
stack traces, internal prompts, SQL statements, or infrastructure secrets.
"""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, ConfigDict


class ErrorCategory(str, Enum):
    """Canonical error categories defined for Aserona cross-platform operations."""
    INVALID_REQUEST = "INVALID_REQUEST"
    MISSING_REQUIRED_INFORMATION = "MISSING_REQUIRED_INFORMATION"
    RESOURCE_NOT_FOUND = "RESOURCE_NOT_FOUND"
    AUTHENTICATION_FAILURE = "AUTHENTICATION_FAILURE"
    AUTHORIZATION_FAILURE = "AUTHORIZATION_FAILURE"
    BUSINESS_RULE_VIOLATION = "BUSINESS_RULE_VIOLATION"
    UNSUPPORTED_CAPABILITY = "UNSUPPORTED_CAPABILITY"
    DATA_UNAVAILABLE = "DATA_UNAVAILABLE"
    EXTERNAL_DEPENDENCY_UNAVAILABLE = "EXTERNAL_DEPENDENCY_UNAVAILABLE"
    TIMEOUT = "TIMEOUT"
    RATE_LIMITING = "RATE_LIMITING"
    INVALID_TOOL_ARGUMENTS = "INVALID_TOOL_ARGUMENTS"
    INVALID_AGENT_OUTPUT = "INVALID_AGENT_OUTPUT"
    INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR"


class FieldValidationError(BaseModel):
    """Field-level validation error details."""
    field: str
    message: str
    rejected_value: Optional[Any] = None


class AseronaError(BaseModel):
    """Structured, safe public error payload."""
    model_config = ConfigDict(populate_by_name=True)

    code: str = Field(..., description="Stable machine-readable code, e.g. 'CAPABILITY_NOT_OPERATIONAL'")
    category: ErrorCategory = Field(..., description="High-level classification")
    message: str = Field(..., description="Safe, sanitized user-facing message")
    field_errors: List[FieldValidationError] = Field(default_factory=list)
    is_retryable: bool = Field(default=False, description="Whether caller may safely retry the request")
    correlation_id: Optional[str] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    details: Dict[str, Any] = Field(default_factory=dict, description="Sanitized diagnostic context")


# ---------------------------------------------------------------------------
# Structured Domain Exceptions
# ---------------------------------------------------------------------------

class AseronaException(Exception):
    """Base exception for all Aserona agent service errors."""

    def __init__(
        self,
        code: str,
        category: ErrorCategory,
        message: str,
        is_retryable: bool = False,
        details: Optional[Dict[str, Any]] = None,
        correlation_id: Optional[str] = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.category = category
        self.message = message
        self.is_retryable = is_retryable
        self.details = details or {}
        self.correlation_id = correlation_id

    def to_error_model(self) -> AseronaError:
        return AseronaError(
            code=self.code,
            category=self.category,
            message=self.message,
            is_retryable=self.is_retryable,
            correlation_id=self.correlation_id,
            details=self.details,
        )


class CapabilityNotFoundError(AseronaException):
    def __init__(self, capability_id: str, correlation_id: Optional[str] = None) -> None:
        super().__init__(
            code="CAPABILITY_NOT_FOUND",
            category=ErrorCategory.UNSUPPORTED_CAPABILITY,
            message=f"Capability '{capability_id}' is not registered with the orchestrator.",
            is_retryable=False,
            details={"capability_id": capability_id},
            correlation_id=correlation_id,
        )


class CapabilityNotOperationalError(AseronaException):
    def __init__(self, capability_id: str, status: str, correlation_id: Optional[str] = None) -> None:
        super().__init__(
            code="CAPABILITY_NOT_OPERATIONAL",
            category=ErrorCategory.UNSUPPORTED_CAPABILITY,
            message=f"Capability '{capability_id}' cannot be executed because its status is '{status}'.",
            is_retryable=False,
            details={"capability_id": capability_id, "status": status},
            correlation_id=correlation_id,
        )


class ReadOnlyBreachError(AseronaException):
    def __init__(self, capability_id: str, tool_name: str, correlation_id: Optional[str] = None) -> None:
        super().__init__(
            code="READ_ONLY_BREACH",
            category=ErrorCategory.BUSINESS_RULE_VIOLATION,
            message=f"Read-only query cannot invoke state-changing tool '{tool_name}' via capability '{capability_id}'.",
            is_retryable=False,
            details={"capability_id": capability_id, "tool_name": tool_name},
            correlation_id=correlation_id,
        )


class InvalidToolArgumentError(AseronaException):
    def __init__(self, tool_name: str, detail: str, correlation_id: Optional[str] = None) -> None:
        super().__init__(
            code="INVALID_TOOL_ARGUMENTS",
            category=ErrorCategory.INVALID_TOOL_ARGUMENTS,
            message=f"Parameter validation failed for tool '{tool_name}': {detail}",
            is_retryable=False,
            details={"tool_name": tool_name, "validation_error": detail},
            correlation_id=correlation_id,
        )


class AuthorizationError(AseronaException):
    def __init__(self, required_roles: List[str], correlation_id: Optional[str] = None) -> None:
        super().__init__(
            code="AUTHORIZATION_FAILURE",
            category=ErrorCategory.AUTHORIZATION_FAILURE,
            message="Caller lacks the required role or authorization scope for this operational capability.",
            is_retryable=False,
            details={"required_roles": required_roles},
            correlation_id=correlation_id,
        )
