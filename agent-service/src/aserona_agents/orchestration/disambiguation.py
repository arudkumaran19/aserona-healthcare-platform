"""Conversational Repair & Operational Disambiguation Engine for Aserona Coordinator.

Handles:
- Ambiguous multi-match medicines (e.g. 'Amoxicillin' matching 250mg vs 500mg)
- Missing authorized facility disambiguation
- Contextual pronoun references ('that order', 'it', 'the transfer')
- Typed ClarificationState generation conforming to tenant isolation bounds
"""

from __future__ import annotations

import datetime
import logging
from dataclasses import asdict, dataclass, field
from typing import Any, Sequence

logger = logging.getLogger(__name__)


@dataclass
class ClarificationOption:
    """A distinct candidate option presented to the user during disambiguation."""
    id: str
    label: str
    category: str  # medicine | facility | order | transfer
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class ClarificationState:
    """Typed durable state capturing a pending clarification request."""
    original_request: str
    detected_intent: str
    missing_or_ambiguous_fields: list[str]
    candidate_options: list[ClarificationOption]
    focused_question: str
    session_id: str | None = None
    created_at: str = field(default_factory=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())
    ttl_seconds: int = 600

    def to_dict(self) -> dict[str, Any]:
        return {
            "original_request": self.original_request,
            "detected_intent": self.detected_intent,
            "missing_or_ambiguous_fields": self.missing_or_ambiguous_fields,
            "candidate_options": [asdict(opt) for opt in self.candidate_options],
            "focused_question": self.focused_question,
            "session_id": self.session_id,
            "created_at": self.created_at,
            "ttl_seconds": self.ttl_seconds,
        }


class DisambiguationEngine:
    """Detects ambiguity and generates structured clarification dialogues."""

    KNOWN_MEDICINE_CATALOGUE = [
        {"id": "MED-AMX-250", "name": "Amoxicillin 250 mg", "category": "Antibiotic", "form": "Capsule"},
        {"id": "MED-AMX-500", "name": "Amoxicillin 500mg", "category": "Antibiotic", "form": "Capsule"},
        {"id": "MED-AMX-SUSP", "name": "Amoxicillin 125mg/5ml", "category": "Antibiotic", "form": "Oral Suspension"},
        {"id": "MED-AZI-250", "name": "Azithromycin 250 mg", "category": "Antibiotic", "form": "Tablet"},
        {"id": "MED-AZI-500", "name": "Azithromycin 500 mg", "category": "Antibiotic", "form": "Tablet"},
        {"id": "MED-PCM-500", "name": "Paracetamol 500 mg", "category": "Analgesic", "form": "Tablet"},
        {"id": "MED-PCM-SYR", "name": "Paracetamol 120mg/5ml", "category": "Analgesic", "form": "Syrup"},
        {"id": "MED-MET-500", "name": "Metformin 500mg", "category": "Antidiabetic", "form": "Tablet"},
        {"id": "MED-MET-850", "name": "Metformin 850mg", "category": "Antidiabetic", "form": "Tablet"},
        {"id": "MED-IBU-200", "name": "Ibuprofen 200 mg", "category": "NSAID", "form": "Tablet"},
        {"id": "MED-IBU-400", "name": "Ibuprofen 400 mg", "category": "NSAID", "form": "Tablet"},
    ]

    STOP_WORDS = {"mg", "g", "ml", "mcg", "tablet", "tablets", "capsule", "capsules", "syrup", "suspension", "the", "a", "of", "stock", "check"}

    @classmethod
    def match_medicine_candidates(cls, query: str) -> list[ClarificationOption]:
        """Finds all catalogue items matching a generic name query."""
        q_clean = query.lower().strip()
        tokens = [t for t in q_clean.split() if t not in cls.STOP_WORDS and len(t) > 2 and not t.isdigit()]
        if not tokens:
            return []

        matches = []
        for item in cls.KNOWN_MEDICINE_CATALOGUE:
            name_lower = item["name"].lower()
            if any(tok in name_lower for tok in tokens):
                matches.append(
                    ClarificationOption(
                        id=item["id"],
                        label=f"{item['name']} ({item['form']})",
                        category="medicine",
                        metadata={"form": item["form"], "medicine_name": item["name"]},
                    )
                )
        return matches

    @classmethod
    def check_medicine_ambiguity(
        cls,
        medicine_query: str,
        user_objective: str,
        detected_intent: str,
        session_id: str | None = None,
    ) -> ClarificationState | None:
        """Determines if a medicine query is ambiguous across multiple formulations or strengths.

        Returns None (no clarification needed) when:
        - medicine_query itself contains a strength indicator (canonical resolved form)
        - user_objective contains a numeric strength with a unit (e.g. "200 mg", "500mg")
        - user_objective mentions a dosage form keyword (syrup, suspension, inhaler, tablet)
        """
        import re
        _strength_pattern = re.compile(r"\b\d+\s*(?:mg|g|mcg|iu|ml|mmol)\b", re.I)
        _form_keywords = ("syrup", "suspension", "inhaler", "sachet", "capsule", "tablet")

        # If the resolved canonical medicine name already has a strength, no disambiguation needed
        if _strength_pattern.search(medicine_query):
            return None

        # If the raw objective specifies a strength or dosage form, no disambiguation needed
        if _strength_pattern.search(user_objective):
            return None
        if any(f in user_objective.lower() for f in _form_keywords):
            return None

        # Check for multi-matches against the generic base name
        candidates = cls.match_medicine_candidates(medicine_query)
        if len(candidates) > 1:
            opts_summary = ", ".join([f"**{c.label}**" for c in candidates])
            question = (
                f"We found multiple formulations for '{medicine_query.title()}': {opts_summary}. "
                "Which specific formulation and strength would you like to check?"
            )
            return ClarificationState(
                original_request=user_objective,
                detected_intent=detected_intent,
                missing_or_ambiguous_fields=["medicine_formulation"],
                candidate_options=candidates,
                focused_question=question,
                session_id=session_id,
            )
        return None

    @classmethod
    def check_facility_ambiguity(
        cls,
        user_objective: str,
        detected_intent: str,
        authorized_facilities: Sequence[str],
        session_id: str | None = None,
    ) -> ClarificationState | None:
        """Determines if a facility is missing when user has access to multiple facilities."""
        if not authorized_facilities or len(authorized_facilities) <= 1:
            return None

        candidates = [
            ClarificationOption(
                id=f"FAC-{idx+1}",
                label=fac,
                category="facility",
                metadata={"facility_name": fac},
            )
            for idx, fac in enumerate(authorized_facilities)
        ]
        opts_summary = ", ".join([f"**{c.label}**" for c in candidates])
        question = (
            f"You have access to multiple authorized facilities ({opts_summary}). "
            "Which hospital or clinic facility would you like to run this operation for?"
        )
        return ClarificationState(
            original_request=user_objective,
            detected_intent=detected_intent,
            missing_or_ambiguous_fields=["facility"],
            candidate_options=candidates,
            focused_question=question,
            session_id=session_id,
        )

    @classmethod
    def check_pronoun_reference_ambiguity(
        cls,
        user_objective: str,
        detected_intent: str,
        has_active_context: bool,
        session_id: str | None = None,
    ) -> ClarificationState | None:
        """Checks for dangling pronoun references ('that order', 'it', 'the transfer') without active viewport/session entity."""
        lower_obj = user_objective.lower().strip()
        vague_patterns = [
            ("that order", "order"),
            ("the order", "order"),
            ("that purchase order", "order"),
            ("that transfer", "transfer"),
            ("the transfer", "transfer"),
            ("that shipment", "shipment"),
        ]

        if not has_active_context:
            for phrase, category in vague_patterns:
                if phrase in lower_obj:
                    question = (
                        f"Could you specify the reference or ID number for {phrase}? "
                        f"(e.g., PO-2026-001 or TR-104), as no active {category} is selected in your view."
                    )
                    return ClarificationState(
                        original_request=user_objective,
                        detected_intent=detected_intent,
                        missing_or_ambiguous_fields=[f"{category}_id"],
                        candidate_options=[],
                        focused_question=question,
                        session_id=session_id,
                    )
        return None

