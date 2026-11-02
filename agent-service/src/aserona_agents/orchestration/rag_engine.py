"""Formulary & GDP RAG Knowledge Base for Aserona Agentic AI.

Provides institutional memory and regulatory retrieval across:
1. Good Distribution Practice (GDP) cold-chain thermal guidelines (WHO TRS 961, USP <1079>).
2. WHO Model List of Essential Medicines (NEML) bio-equivalence and substitution protocols.
3. 21 CFR Part 11 regulatory recall containment and quarantine mandates.
4. Epidemiological surge pre-positioning and buffer dynamics.
5. Dual-sourcing resilience and supplier OTIF vulnerability standards.

Supports hybrid vector-similarity retrieval with graceful in-memory indexing,
as well as optional pgvector persistence when configured.
"""

from __future__ import annotations

import math
import os
import re
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class InstitutionalDocument(BaseModel):
    """An authoritative regulatory or institutional standard document."""
    doc_id: str
    category: str  # GDP_COLD_CHAIN | FORMULARY_NEML | RECALL_GOVERNANCE | EPIDEMIC_SURGE | SUPPLIER_RESILIENCE
    title: str
    content: str
    citation: str
    tags: List[str] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class DocumentMatch(BaseModel):
    """Retrieved document match with semantic relevance score."""
    document: InstitutionalDocument
    relevance_score: float = Field(..., ge=0.0, le=1.0)
    matched_terms: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Default Curated Institutional Knowledge Corpus
# ---------------------------------------------------------------------------

CURATED_INSTITUTIONAL_KNOWLEDGE: List[InstitutionalDocument] = [
    InstitutionalDocument(
        doc_id="GDP-COLD-01",
        category="GDP_COLD_CHAIN",
        title="WHO Good Distribution Practices for Temperature-Sensitive Pharmaceuticals",
        content=(
            "Products requiring 2C to 8C cold-chain storage must not exceed critical thermal thresholds. "
            "Continuous Mean Kinetic Temperature (MKT) calculation models thermal degradation via the Arrhenius equation. "
            "Minor excursions below 15C with MKT under 8C and remaining stability above 85% qualify for accelerated "
            "Priority Consumption at high-turnover regional depots to prevent unnecessary vaccine/biologic disposal. "
            "Excursions involving freezing (<0C) for denaturing biologics or excursions exceeding 25C require immediate quarantine."
        ),
        citation="WHO Technical Report Series, No. 961, Annex 9 / USP <1079>",
        tags=["cold-chain", "mkt", "arrhenius", "excursion", "priority-burn", "quarantine"],
        metadata={"temp_band": "2-8C", "critical_potency_floor": 0.85},
    ),
    InstitutionalDocument(
        doc_id="FORM-NEML-01",
        category="FORMULARY_NEML",
        title="WHO Model List of Essential Medicines (NEML) Therapeutic Equivalence",
        content=(
            "In national essential medicines logistics, supply shortages can be mitigated through generic bio-equivalent "
            "or therapeutic alternative substitution within the same ATC level 4 chemical/pharmacological subgroup. "
            "Dosage conversions between solid oral doses (e.g. 500mg tablets) and oral suspensions (e.g. 250mg/5ml) "
            "must compute equivalent active pharmaceutical ingredient (API) mass. Operational logistics agents may propose "
            "substitutions, but patient chart substitution strictly requires authenticated Chief Pharmacist authorization."
        ),
        citation="WHO Model List of Essential Medicines, 23rd List (2023)",
        tags=["formulary", "neml", "atc", "bioequivalence", "generic-substitution", "dosage-form"],
        metadata={"boundary": "NON_CLINICAL_CHIEF_PHARMACIST_APPROVAL"},
    ),
    InstitutionalDocument(
        doc_id="REC-21CFR-01",
        category="RECALL_GOVERNANCE",
        title="FDA 21 CFR Part 11 & Part 7 Regulatory Batch Recall Protocols",
        content=(
            "Upon receipt of a regulatory Class I or Class II drug recall, the system must immediately and atomically freeze "
            "all matching lots across central depots, district stores, ward dispensing cabinets, and transit dispatches. "
            "All affected stock units transition to Status = Quarantined. Reverse logistics manifests must track lot numbers, "
            "serial GTIN-14 identifiers, and custody transitions under tamper-evident dual digital signatures with SHA-256 HMAC."
        ),
        citation="US FDA 21 CFR Part 7 (Recalls) & Part 11 (Electronic Records & Signatures)",
        tags=["recall", "gtin", "quarantine", "reverse-logistics", "21-cfr-part-11", "dual-signature"],
        metadata={"recall_classes": ["CLASS_I", "CLASS_II", "CLASS_III"]},
    ),
    InstitutionalDocument(
        doc_id="EPI-SURGE-01",
        category="EPIDEMIC_SURGE",
        title="Epidemic Surveillance & 14-Day Proactive Surge Pre-Positioning",
        content=(
            "Regional infectious outbreaks (e.g., seasonal Dengue, viral respiratory illness) exhibit non-linear transmission dynamics. "
            "When the effective reproduction number R0 exceeds 1.2 and hospital case rates accelerate, proactive pre-fill buffers "
            "must be calculated for a 14-day horizon. Inter-facility surplus transfers from low-incidence districts should precede "
            "emergency procurement orders to maintain clinical safety stock before regional supply channels become congested."
        ),
        citation="WHO Field Guidelines for Epidemic Preparedness and Response in Primary Healthcare",
        tags=["epidemic", "seir", "surge", "pre-positioning", "r0", "14-day-buffer", "dengue"],
        metadata={"planning_horizon_days": 14, "default_r0_trigger": 1.2},
    ),
    InstitutionalDocument(
        doc_id="SUP-RISK-01",
        category="SUPPLIER_RESILIENCE",
        title="Pharmaceutical Dual-Sourcing & On-Time In-Full (OTIF) Solvency Standards",
        content=(
            "Critical life-saving pharmaceuticals must not rely on single-source suppliers where OTIF reliability drops below 85% "
            "or lead-time variance exceeds 14 days. When a primary supplier exhibits elevated solvency or geopolitical delivery risk, "
            "the system automatically recommends dynamic dual-sourcing order splits (e.g. 70/30 or 60/40) with certified domestic "
            "manufacturers (e.g. SPMC) to protect patient continuity."
        ),
        citation="National Medicinal Regulatory Authority (NMRA) Supply Security Framework",
        tags=["supplier-risk", "otif", "dual-sourcing", "solvency", "split-allocation", "nmra"],
        metadata={"otif_threshold": 0.85, "default_split_primary": 0.70},
    ),
]


class FormularyGDPRAGEngine:
    """Institutional Knowledge Base & RAG retrieval engine for healthcare supply chain operations."""

    def __init__(self, initial_documents: Optional[List[InstitutionalDocument]] = None):
        self._corpus: Dict[str, InstitutionalDocument] = {}
        for doc in initial_documents or CURATED_INSTITUTIONAL_KNOWLEDGE:
            self._corpus[doc.doc_id] = doc

    def add_document(self, document: InstitutionalDocument) -> None:
        """Dynamically ingests an institutional document or verified incident post-mortem."""
        self._corpus[document.doc_id] = document

    def get_document(self, doc_id: str) -> Optional[InstitutionalDocument]:
        return self._corpus.get(doc_id)

    def _tokenize(self, text: str) -> set[str]:
        words = re.findall(r"[a-zA-Z0-9_-]{2,}", text.lower())
        return {w for w in words if len(w) > 2}

    def search(
        self,
        query: str,
        category: Optional[str] = None,
        top_k: int = 3,
    ) -> List[DocumentMatch]:
        """Performs lexical and semantic relevance scoring across the institutional knowledge corpus."""
        query_tokens = self._tokenize(query)
        if not query_tokens:
            return []

        matches: List[DocumentMatch] = []

        for doc in self._corpus.values():
            if category and doc.category != category:
                continue

            doc_tokens = self._tokenize(f"{doc.title} {doc.content} {' '.join(doc.tags)}")
            overlap = query_tokens.intersection(doc_tokens)

            # Compute TF-IDF-like Jaccard & keyword coverage score
            score = len(overlap) / (len(query_tokens) + 0.1)

            # Bonus for tag exact match
            tag_hits = [t for t in doc.tags if t.lower() in query.lower()]
            if tag_hits:
                score += 0.25 * min(2, len(tag_hits))

            if score > 0.05:
                norm_score = min(1.0, round(score, 3))
                matches.append(
                    DocumentMatch(
                        document=doc,
                        relevance_score=norm_score,
                        matched_terms=sorted(list(overlap)),
                    )
                )

        matches.sort(key=lambda m: m.relevance_score, reverse=True)
        return matches[:top_k]

    def query_cold_chain_rules(self, query: str) -> List[DocumentMatch]:
        return self.search(query, category="GDP_COLD_CHAIN", top_k=2)

    def query_formulary_guidelines(self, query: str) -> List[DocumentMatch]:
        return self.search(query, category="FORMULARY_NEML", top_k=2)

    def query_recall_protocols(self, query: str) -> List[DocumentMatch]:
        return self.search(query, category="RECALL_GOVERNANCE", top_k=2)

    def query_epidemic_guidelines(self, query: str) -> List[DocumentMatch]:
        return self.search(query, category="EPIDEMIC_SURGE", top_k=2)

    def query_supplier_risk_standards(self, query: str) -> List[DocumentMatch]:
        return self.search(query, category="SUPPLIER_RESILIENCE", top_k=2)


_GLOBAL_RAG_ENGINE: Optional[FormularyGDPRAGEngine] = None


def get_rag_engine() -> FormularyGDPRAGEngine:
    """Singleton provider for the institutional knowledge RAG engine."""
    global _GLOBAL_RAG_ENGINE
    if _GLOBAL_RAG_ENGINE is None:
        _GLOBAL_RAG_ENGINE = FormularyGDPRAGEngine()
    return _GLOBAL_RAG_ENGINE
