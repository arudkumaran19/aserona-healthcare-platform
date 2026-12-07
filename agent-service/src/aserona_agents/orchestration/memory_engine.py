"""Tiered Working Memory & Fact Graph for Aserona Agentic AI.

Provides:
- Tier 1: Ephemeral working scratchpad (holds immediate sub-agent hypotheses & transient state).
- Tier 2: Incident Fact Graph (holds immutable grounded facts extracted from backend APIs).
- Tier 3: Institutional Knowledge Base & RAG Engine (holds regulatory guidelines, WHO NEML, and GDP rules).
"""

from __future__ import annotations

import time
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from aserona_agents.models.rag_governance_models import RAGDiagnostics, RetrievalFilter
from aserona_agents.orchestration.governed_rag_engine import (
    GovernedRAGEngine,
    get_governed_rag_engine,
)
from aserona_agents.orchestration.rag_engine import (
    DocumentMatch,
    FormularyGDPRAGEngine,
    InstitutionalDocument,
    get_rag_engine,
)


class IncidentFact(BaseModel):
    """An immutable, backend-verified fact captured during incident coordination."""
    fact_id: str
    entity_type: str  # e.g. "FACILITY", "MEDICINE", "SUPPLIER", "BATCH"
    entity_id: str
    property_key: str
    property_value: Any
    source_api: str
    verified_at_utc: float = Field(default_factory=time.time)


class WorkingMemoryScratchpad(BaseModel):
    """Tier 1 transient memory scratchpad for LangGraph execution state."""
    session_id: str
    active_hypotheses: List[str] = Field(default_factory=list)
    evaluated_pathway_ids: List[str] = Field(default_factory=list)
    pending_approval_id: Optional[str] = None
    transient_kv: Dict[str, Any] = Field(default_factory=dict)
    last_updated_utc: float = Field(default_factory=time.time)

    def set_transient(self, key: str, value: Any) -> None:
        self.transient_kv[key] = value
        self.last_updated_utc = time.time()

    def get_transient(self, key: str, default: Any = None) -> Any:
        return self.transient_kv.get(key, default)


class CognitiveMemoryEngine:
    """Manages working scratchpads, incident fact graphs, and institutional memory across conversation turns."""

    def __init__(
        self,
        rag_engine: Optional[FormularyGDPRAGEngine] = None,
        governed_rag: Optional[GovernedRAGEngine] = None,
    ):
        self._scratchpads: Dict[str, WorkingMemoryScratchpad] = {}
        self._fact_store: Dict[str, List[IncidentFact]] = {}
        self._rag_engine = rag_engine or get_rag_engine()
        self._governed_rag = governed_rag or get_governed_rag_engine()

    @property
    def rag_engine(self) -> FormularyGDPRAGEngine:
        return self._rag_engine

    @property
    def governed_rag_engine(self) -> GovernedRAGEngine:
        return self._governed_rag

    def query_institutional_memory(
        self,
        query: str,
        category: Optional[str] = None,
        top_k: int = 3,
    ) -> List[DocumentMatch]:
        """Queries Tier 3 institutional knowledge base for regulatory and operational guidelines."""
        return self._rag_engine.search(query=query, category=category, top_k=top_k)

    def governed_search(
        self,
        query: str,
        retrieval_filter: RetrievalFilter,
        top_k: int = 3,
    ) -> RAGDiagnostics:
        """Queries governed Tier 3 knowledge base with tenant isolation, CBAC, and prompt defense."""
        return self._governed_rag.search(query=query, filter=retrieval_filter, top_k=top_k)

    def get_or_create_scratchpad(self, session_id: str) -> WorkingMemoryScratchpad:
        if session_id not in self._scratchpads:
            self._scratchpads[session_id] = WorkingMemoryScratchpad(session_id=session_id)
        return self._scratchpads[session_id]

    def record_fact(
        self,
        session_id: str,
        entity_type: str,
        entity_id: str,
        property_key: str,
        property_value: Any,
        source_api: str,
    ) -> IncidentFact:
        fact = IncidentFact(
            fact_id=f"fact_{int(time.time()*1000)}_{len(self._fact_store.get(session_id, []))}",
            entity_type=entity_type,
            entity_id=entity_id,
            property_key=property_key,
            property_value=property_value,
            source_api=source_api,
        )
        if session_id not in self._fact_store:
            self._fact_store[session_id] = []
        self._fact_store[session_id].append(fact)
        return fact

    def get_facts_for_entity(self, session_id: str, entity_id: str) -> List[IncidentFact]:
        return [f for f in self._fact_store.get(session_id, []) if f.entity_id == entity_id]

    def clear_session(self, session_id: str) -> None:
        self._scratchpads.pop(session_id, None)
        self._fact_store.pop(session_id, None)
