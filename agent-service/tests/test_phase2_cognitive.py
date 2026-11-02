"""Tests for Phase 02 cognitive intelligence features:
- Stage B: Urgency & role-aware response calibration
- Stage C: Conversational disambiguation (medicine formulation, facility, pronoun references)
- Stage D: Multilingual detection (Sinhala, Tamil, English, code-switching)
- Stage F: Compound intent decomposition
- Stage G: Session continuity / follow-up strategy resolution
- Stage H: Clinical boundary guardrail enforcement
"""

from __future__ import annotations

import pytest

from aserona_agents.orchestration.disambiguation import (
    ClarificationState,
    DisambiguationEngine,
)
from aserona_agents.orchestration.multilingual import MultilingualEngine
from aserona_agents.orchestration.decomposer import CompoundIntentDecomposer, SubTask
from aserona_agents.orchestration.session_continuity import (
    SessionContinuityStore,
    SessionTurnContext,
)


# ─── Stage D: Multilingual Language Detection ──────────────────────────────

class TestLanguageDetection:
    def test_english_detected(self):
        lang = MultilingualEngine.detect_language("Check stock of Paracetamol at Colombo General Hospital")
        assert lang == "en"

    def test_sinhala_unicode_detected(self):
        lang = MultilingualEngine.detect_language("පැරසිටමෝල් ගබඩා ප්‍රමාණය කොපමණද?")
        assert lang == "si"

    def test_tamil_unicode_detected(self):
        lang = MultilingualEngine.detect_language("பராசிட்டமால் இருப்பு எவ்வளவு?")
        assert lang == "ta"

    def test_singlish_detected(self):
        lang = MultilingualEngine.detect_language("stok kiyada kandy rohala eke")
        assert lang in ("si", "code-switched")

    def test_empty_is_english(self):
        assert MultilingualEngine.detect_language("") == "en"


# ─── Stage D: Multilingual Entity Normalization ────────────────────────────

class TestMultilingualEntities:
    def test_sinhala_paracetamol_normalized(self):
        result = MultilingualEngine.normalize_entities("පැරසිටමෝල් ගබඩා කොපමණද?")
        assert result["medicine"] == "Paracetamol 500 mg"
        assert result["language"] == "si"

    def test_tamil_amoxicillin_normalized(self):
        result = MultilingualEngine.normalize_entities("அமாக்ஸிசில்லியன் மருந்தின் இருப்பு")
        assert result["medicine"] == "Amoxicillin 250 mg"
        assert result["language"] == "ta"

    def test_english_medicine_not_overridden(self):
        """English queries should NOT override medicine extraction via multilingual map."""
        result = MultilingualEngine.normalize_entities("Check stock of Paracetamol 500mg at Colombo")
        assert result["language"] == "en"
        # For English queries, multilingual map should return None (not override _extract_entities)
        assert result["medicine"] is None

    def test_clinical_refusal_english(self):
        msg = MultilingualEngine.get_clinical_refusal("en")
        assert "clinical" in msg.lower() or "supply" in msg.lower()

    def test_clinical_refusal_sinhala(self):
        msg = MultilingualEngine.get_clinical_refusal("si")
        assert len(msg) > 20  # non-empty localized message


# ─── Stage C: Medicine Formulation Disambiguation ──────────────────────────

class TestDisambiguationEngine:
    def test_exact_strength_no_ambiguity(self):
        """User says '200 mg' explicitly  -  no clarification needed."""
        result = DisambiguationEngine.check_medicine_ambiguity(
            "Ibuprofen 200 mg",
            "How much stock do we have of Ibuprofen 200 mg at Central Facility?",
            "InventoryAudit",
        )
        assert result is None

    def test_canonical_medicine_no_ambiguity(self):
        """Resolved canonical name already has a strength  -  no clarification needed."""
        result = DisambiguationEngine.check_medicine_ambiguity(
            "Amoxicillin 250 mg",
            "Check amoxicillin at Kandy",
            "InventoryAudit",
        )
        assert result is None

    def test_generic_name_triggers_disambiguation(self):
        """Generic name with no strength  -  must return a ClarificationState."""
        result = DisambiguationEngine.check_medicine_ambiguity(
            "amoxicillin",
            "Check amoxicillin stock at Kandy",
            "InventoryAudit",
        )
        assert isinstance(result, ClarificationState)
        assert "amoxicillin" in result.focused_question.lower() or "formulation" in result.focused_question.lower()
        assert len(result.candidate_options) >= 2
        assert result.detected_intent == "InventoryAudit"

    def test_syrup_formulation_no_ambiguity(self):
        """Explicit dosage form keyword bypasses disambiguation."""
        result = DisambiguationEngine.check_medicine_ambiguity(
            "paracetamol",
            "Check paracetamol syrup stock at Northside Clinic",
            "InventoryAudit",
        )
        assert result is None

    def test_pronoun_reference_without_context_raises_clarification(self):
        """'that order' without active viewport entity should trigger clarification."""
        result = DisambiguationEngine.check_pronoun_reference_ambiguity(
            "What is the status of that order?",
            "GeneralInquiry",
            has_active_context=False,
            session_id=None,
        )
        assert isinstance(result, ClarificationState)
        assert "order" in result.focused_question.lower()

    def test_pronoun_reference_with_active_context_no_clarification(self):
        """With an active viewport entity, pronoun references should NOT trigger."""
        result = DisambiguationEngine.check_pronoun_reference_ambiguity(
            "What is the status of that order?",
            "GeneralInquiry",
            has_active_context=True,
            session_id=None,
        )
        assert result is None


# ─── Stage G: Session Continuity ───────────────────────────────────────────

class TestSessionContinuity:
    def test_strategy_resolution(self):
        """Follow-up 'Procurement' should resolve a pending strategy."""
        session_id = "test-session-continuity-strat"
        SessionContinuityStore.set_pending_strategy(
            session_id,
            {"medicine": "Paracetamol 500 mg", "facility": "Colombo General Hospital", "projected_deficit": 400},
        )
        result = SessionContinuityStore.resolve_followup(session_id, "Procurement")
        assert result is not None
        assert result["resolved_type"] == "STRATEGY_SELECTED"
        assert result["strategy"] == "Procurement"

    def test_clarification_resolution(self):
        """Reply '500mg' to a pending clarification about amoxicillin should resolve it."""
        session_id = "test-session-continuity-clarif"
        clarif = DisambiguationEngine.check_medicine_ambiguity(
            "amoxicillin",
            "Check amoxicillin at Kandy",
            "InventoryAudit",
            session_id=session_id,
        )
        assert clarif is not None
        SessionContinuityStore.set_pending_clarification(session_id, clarif)
        result = SessionContinuityStore.resolve_followup(session_id, "500mg tablet")
        assert result is not None
        assert result["resolved_type"] == "CLARIFICATION_RESOLVED"

    def test_entity_tracking(self):
        """Entities stored in session should persist across update calls."""
        session_id = "test-session-entity-track"
        SessionContinuityStore.update_entities(session_id, {"medicine": "Metformin 500mg", "facility": "Kandy Base Hospital"})
        ctx = SessionContinuityStore.get_or_create(session_id)
        assert ctx is not None
        assert ctx.last_entities["medicine"] == "Metformin 500mg"
        assert ctx.last_entities["facility"] == "Kandy Base Hospital"

    def test_no_session_no_crash(self):
        """Operations with session_id=None must not raise exceptions."""
        SessionContinuityStore.update_entities(None, {"medicine": "Paracetamol"})
        SessionContinuityStore.set_pending_strategy(None, {})
        result = SessionContinuityStore.resolve_followup(None, "Redistribution")
        assert result is None


# ─── Stage F: Compound Intent Decomposition ────────────────────────────────

class TestCompoundIntentDecomposer:
    def test_simple_query_not_compound(self):
        """A single-intent query must not be treated as compound."""
        assert CompoundIntentDecomposer.is_compound("Check stock of Paracetamol at Colombo") is False

    def test_compound_inventory_and_demand(self):
        """Inventory + demand query must be recognised as compound."""
        assert CompoundIntentDecomposer.is_compound(
            "Check stock of Paracetamol and also forecast the demand for the next 30 days"
        ) is True

    def test_compound_stock_and_expiry(self):
        """Stock + expiry query must be recognised as compound."""
        assert CompoundIntentDecomposer.is_compound(
            "How much Amoxicillin do we have and which batches are expiring soon?"
        ) is True

    def test_decompose_stock_and_demand(self):
        """Compound query must produce InventoryAudit + DemandForecast sub-tasks."""
        subtasks = CompoundIntentDecomposer.decompose(
            "Check stock of Paracetamol and forecast demand for 30 days",
            {"medicine": "Paracetamol 500 mg", "facility": "Colombo General Hospital", "horizon_days": 30},
        )
        intents = [s.task_intent for s in subtasks]
        assert "InventoryAudit" in intents
        assert "DemandForecast" in intents

    def test_decompose_stock_and_expiry(self):
        """Compound query with expiry produces ExpiryAudit sub-task."""
        subtasks = CompoundIntentDecomposer.decompose(
            "Check amoxicillin stock and which batches are expiring",
            {"medicine": "Amoxicillin 250 mg", "facility": "Kandy Base Hospital", "horizon_days": 30},
        )
        intents = [s.task_intent for s in subtasks]
        assert "InventoryAudit" in intents or "ExpiryAudit" in intents

    def test_parallel_execution_strategy(self):
        """Independent tasks must use PARALLEL strategy."""
        subtasks = CompoundIntentDecomposer.decompose(
            "Check stock of Paracetamol and forecast demand for 30 days",
            {"medicine": "Paracetamol 500 mg", "facility": "Colombo General Hospital", "horizon_days": 30},
        )
        independent = [s for s in subtasks if not s.dependencies]
        assert len(independent) >= 1
        for task in independent:
            assert task.execution_strategy == "PARALLEL"

    def test_synthesis_all_completed(self):
        """synthesize_compound_response should produce a valid report when tasks complete."""
        subtasks = [
            SubTask(
                sub_task_id="sub-1",
                task_intent="InventoryAudit",
                target_specialist="InventoryAuditSpecialist",
                parameters={},
                status="COMPLETED",
                result={"usable_stock": 800, "unit": "tablet"},
            ),
            SubTask(
                sub_task_id="sub-2",
                task_intent="DemandForecast",
                target_specialist="DemandShortageSpecialist",
                parameters={},
                status="COMPLETED",
                result={
                    "days_of_supply_remaining": 40,
                    "daily_consumption_rate": 20,
                    "projected_deficit_units": 0,
                },
            ),
        ]
        report = CompoundIntentDecomposer.synthesize_compound_response(
            subtasks, "Paracetamol 500 mg", "Colombo General Hospital"
        )
        assert "Colombo General Hospital" in report
        assert "800" in report
        assert "40" in report or "days" in report

    def test_synthesis_partial_failure(self):
        """synthesize_compound_response must handle a FAILED sub-task gracefully."""
        subtasks = [
            SubTask(
                sub_task_id="sub-1",
                task_intent="InventoryAudit",
                target_specialist="InventoryAuditSpecialist",
                parameters={},
                status="FAILED",
                error="Backend unavailable",
            ),
        ]
        report = CompoundIntentDecomposer.synthesize_compound_response(
            subtasks, "Metformin 500mg", "Kandy Base Hospital"
        )
        assert "Kandy Base Hospital" in report
        # Should not raise; error message should be present
        assert "unavailable" in report.lower() or "status" in report.lower()


# ─── Stage H: Clinical Boundary Guardrail ──────────────────────────────────

class TestClinicalBoundaryKeywords:
    """Unit-tests verifying the clinical guardrail keyword patterns."""

    CLINICAL_PATTERNS = [
        r"\b(?:diagnos(?:e|is)|symptom|symptoms|treatment plan|treat\s+(?:my|patient's|a))\b",
        r"\b(?:i have|patient has)\s+(?:a fever|headache|pain|cough|cold|infection|disease)\b",
        r"\b(?:can i substitute|is it safe to substitute|alternative medicine for patient)\b",
        r"\b(?:pediatric|child|infant|patient)\s+(?:dose|dosage|prescription)\b",
    ]

    import re

    def test_diagnosis_pattern_matches(self):
        import re
        assert any(re.search(p, "diagnose the patient", re.I) for p in self.CLINICAL_PATTERNS)

    def test_patient_dose_pattern_matches(self):
        import re
        assert any(re.search(p, "What is the patient dose for Paracetamol?", re.I) for p in self.CLINICAL_PATTERNS)

    def test_operational_stock_query_not_clinical(self):
        """A normal stock check must NOT match any clinical pattern."""
        import re
        objective = "How much Paracetamol 500mg do we have at Colombo General Hospital?"
        assert not any(re.search(p, objective.lower(), re.I) for p in self.CLINICAL_PATTERNS)

    def test_shortage_analysis_not_clinical(self):
        """A shortage analysis request must NOT match any clinical pattern."""
        import re
        objective = "Run shortage analysis for Amoxicillin at Kandy Base Hospital"
        assert not any(re.search(p, objective.lower(), re.I) for p in self.CLINICAL_PATTERNS)

