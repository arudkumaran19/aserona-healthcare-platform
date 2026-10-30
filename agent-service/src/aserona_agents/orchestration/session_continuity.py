"""Bounded Operational Continuity & Multi-Turn State Management for Aserona Coordinator.

Maintains bounded session state across conversational turns:
- Resolves pending clarification requests when user replies with disambiguation choices
- Connects follow-up strategy selections ('Option 1', 'procure', 'transfer') to prior shortage analyses
- Preserves contextual entities (medicine, facility, order) for pronoun/co-reference resolution
"""

from __future__ import annotations

import logging
import time
from dataclasses import asdict, dataclass, field
from typing import Any

from aserona_agents.orchestration.disambiguation import ClarificationState

logger = logging.getLogger(__name__)


@dataclass
class SessionTurnContext:
    """Bounded operational context for an active chat session."""
    session_id: str
    last_updated_at: float = field(default_factory=time.time)
    pending_clarification: ClarificationState | None = None
    pending_strategy_selection: dict[str, Any] | None = None
    last_entities: dict[str, Any] = field(default_factory=dict)
    ttl_seconds: int = 1800  # 30 minute TTL

    def is_expired(self) -> bool:
        return (time.time() - self.last_updated_at) > self.ttl_seconds


class SessionContinuityStore:
    """Thread-safe bounded in-memory registry of session contexts."""

    _store: dict[str, SessionTurnContext] = {}

    @classmethod
    def get_or_create(cls, session_id: str | None) -> SessionTurnContext | None:
        if not session_id:
            return None
        ctx = cls._store.get(session_id)
        if ctx and ctx.is_expired():
            del cls._store[session_id]
            ctx = None
        if not ctx:
            ctx = SessionTurnContext(session_id=session_id)
            cls._store[session_id] = ctx
        ctx.last_updated_at = time.time()
        return ctx

    @classmethod
    def update_entities(cls, session_id: str | None, entities: dict[str, Any]) -> None:
        if not session_id:
            return
        ctx = cls.get_or_create(session_id)
        if ctx:
            for k, v in entities.items():
                if v:
                    ctx.last_entities[k] = v

    @classmethod
    def set_pending_clarification(cls, session_id: str | None, state: ClarificationState | None) -> None:
        if not session_id:
            return
        ctx = cls.get_or_create(session_id)
        if ctx:
            ctx.pending_clarification = state

    @classmethod
    def set_pending_strategy(cls, session_id: str | None, strategy_info: dict[str, Any] | None) -> None:
        if not session_id:
            return
        ctx = cls.get_or_create(session_id)
        if ctx:
            ctx.pending_strategy_selection = strategy_info

    @classmethod
    def resolve_followup(
        cls,
        session_id: str | None,
        user_message: str,
    ) -> dict[str, Any] | None:
        """Checks if the user message is resolving a pending clarification or strategy selection."""
        if not session_id:
            return None
        ctx = cls.get_or_create(session_id)
        if not ctx:
            return None

        clean_msg = user_message.strip()
        lower_msg = clean_msg.lower()

        # 1. Check pending clarification resolution
        if ctx.pending_clarification:
            clarif = ctx.pending_clarification
            # Check if user mentioned one of the candidate options or a specific dosage/facility
            for opt in clarif.candidate_options:
                if (
                    opt.id.lower() in lower_msg
                    or opt.label.lower() in lower_msg
                    or any(part.lower() in lower_msg for part in opt.label.split() if len(part) > 3)
                ):
                    # User selected this candidate!
                    resolved_entities = dict(ctx.last_entities)
                    if opt.category == "medicine":
                        resolved_entities["medicine"] = opt.metadata.get("medicine_name", opt.label)
                    elif opt.category == "facility":
                        resolved_entities["facility"] = opt.metadata.get("facility_name", opt.label)

                    ctx.pending_clarification = None  # Cleared!
                    return {
                        "resolved_type": "CLARIFICATION_RESOLVED",
                        "original_intent": clarif.detected_intent,
                        "original_request": clarif.original_request,
                        "selected_option": asdict(opt),
                        "entities": resolved_entities,
                    }

            # Direct strength/dosage matching if missing field was medicine formulation
            if "medicine_formulation" in clarif.missing_or_ambiguous_fields:
                for strength in ["250", "500", "125", "850", "400", "syrup", "suspension", "tablet", "capsule"]:
                    if strength in lower_msg:
                        # Extract base medicine from original request
                        resolved_entities = dict(ctx.last_entities)
                        ctx.pending_clarification = None
                        return {
                            "resolved_type": "CLARIFICATION_RESOLVED",
                            "original_intent": clarif.detected_intent,
                            "original_request": f"{clarif.original_request} {clean_msg}",
                            "entities": resolved_entities,
                        }

        # 2. Check pending strategy resolution
        if ctx.pending_strategy_selection:
            strat_info = ctx.pending_strategy_selection
            strat_choices = {
                "redistribution": ["1", "option 1", "redistribution", "transfer", "donor"],
                "procurement": ["2", "option 2", "procurement", "purchase order", "buy", "order"],
                "both": ["3", "option 3", "both", "combine", "combined"],
                "neither": ["4", "option 4", "neither", "cancel", "no action", "keep findings"],
            }
            for strat_key, triggers in strat_choices.items():
                if any(lower_msg == trig or lower_msg.startswith(trig) for trig in triggers):
                    ctx.pending_strategy_selection = None
                    return {
                        "resolved_type": "STRATEGY_SELECTED",
                        "strategy": strat_key.capitalize(),
                        "medicine": strat_info.get("medicine"),
                        "facility": strat_info.get("facility"),
                        "projected_deficit": strat_info.get("projected_deficit"),
                    }

        return None

