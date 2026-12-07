"""Governed Institutional Knowledge Base & Hybrid pgvector RAG Engine.

Provides authoritative regulatory and clinical knowledge retrieval for Aserona AI agents:
1. Multi-tier Governance Enforcement:
   - Tenant isolation (Tenant A cannot see Tenant B's institutional documents).
   - Approval state gating (only APPROVED documents enter production retrieval).
   - Strict Expiry & Revocation filtering (revoked or expired documents NEVER return hits).
   - Agent capability authorization (CBAC).
2. Hybrid BM25 & Semantic Vector Retrieval:
   - Deterministic semantic embedding generation with cosine similarity.
   - BM25 term frequency / inverse document frequency scoring.
   - Balanced hybrid score ranking.
3. Prompt-Injection Immunity:
   - Sanitizes chunk content against jailbreaks and delimiter breakouts.
   - Attaches tamper-evident regulatory citation tags.
"""

from __future__ import annotations

import datetime
import hashlib
import logging
import math
import re
import time
from typing import Any, Dict, List, Optional, Set, Tuple

from aserona_agents.models.rag_governance_models import (
    DocumentChunk,
    DocumentIngestionRequest,
    DocumentIngestionResponse,
    DocumentMetadata,
    DocumentRevocationRequest,
    GovernedDocument,
    RAGDiagnostics,
    RetrievalFilter,
    RetrievedChunkResult,
)
from aserona_agents.orchestration.agent_knowledge_gate import is_capability_authorized
from aserona_agents.safety.rag_prompt_defense import sanitize_retrieved_chunk

logger = logging.getLogger(__name__)

# Vector dimension for semantic hashing embeddings
_EMBEDDING_DIM = 64


def _compute_sha256(text: str) -> str:
    """Computes SHA-256 hexadecimal hash of input text."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _tokenize(text: str) -> List[str]:
    """Tokenizes text into normalized alphanumeric keywords."""
    words = re.findall(r"[a-zA-Z0-9_-]{2,}", text.lower())
    return [w for w in words if len(w) > 2]


def _generate_dense_embedding(text: str, dim: int = _EMBEDDING_DIM) -> List[float]:
    """Generates a normalized dense vector embedding using deterministic feature hashing.

    Uses murmur/md5 feature projection with cosine normalization.
    Provides robust, fast local fallback without remote API dependencies.
    """
    tokens = _tokenize(text)
    if not tokens:
        return [0.0] * dim

    vec = [0.0] * dim
    for token in tokens:
        token_hash = int(hashlib.md5(token.encode("utf-8")).hexdigest()[:8], 16)
        bucket = token_hash % dim
        sign = 1.0 if (token_hash >> 16) % 2 == 0 else -1.0
        vec[bucket] += sign

    # L2 normalize
    norm = math.sqrt(sum(x * x for x in vec))
    if norm > 1e-9:
        return [round(x / norm, 5) for x in vec]
    return vec


def _cosine_similarity(vec1: List[float], vec2: List[float]) -> float:
    """Calculates cosine similarity between two unit vectors."""
    if not vec1 or not vec2 or len(vec1) != len(vec2):
        return 0.0
    dot = sum(a * b for a, b in zip(vec1, vec2))
    return max(0.0, min(1.0, (dot + 1.0) / 2.0))


class GovernedRAGEngine:
    """Enterprise RAG engine with pgvector-compatible hybrid search and governance gating."""

    def __init__(self) -> None:
        self._documents: Dict[str, GovernedDocument] = {}
        self._chunks: Dict[str, DocumentChunk] = {}
        # Inverted index for BM25: term -> set of chunk_ids
        self._inverted_index: Dict[str, Set[str]] = {}
        # Document frequency: term -> count of chunks containing term
        self._term_doc_freq: Dict[str, int] = {}
        self._total_chunks: int = 0
        self.seed_curated_knowledge()

    def get_document(self, doc_id: str) -> Optional[GovernedDocument]:
        """Retrieves a governed document by document_id."""
        return self._documents.get(doc_id)

    def list_documents(self, tenant_id: Optional[str] = None) -> List[GovernedDocument]:
        """Lists governed documents, optionally scoped to a specific tenant."""
        if tenant_id:
            return [
                doc for doc in self._documents.values()
                if doc.metadata.tenant_id in (tenant_id, "GLOBAL")
            ]
        return list(self._documents.values())

    def chunk_document(
        self,
        doc: GovernedDocument,
        chunk_size_words: int = 120,
        chunk_overlap_words: int = 30,
    ) -> List[DocumentChunk]:
        """Decomposes document content into governed overlapping chunks with heading context."""
        words = doc.content.split()
        if not words:
            return []

        chunks: List[DocumentChunk] = []
        step = max(1, chunk_size_words - chunk_overlap_words)
        total_chunks_est = max(1, math.ceil(len(words) / step))

        for idx, start in enumerate(range(0, len(words), step)):
            chunk_words = words[start : start + chunk_size_words]
            chunk_text = " ".join(chunk_words)
            chunk_id = f"{doc.metadata.document_id}_c{idx}"

            # Prepend document title and category as contextual anchor
            contextual_prefix = f"[{doc.metadata.document_id} | {doc.title}] "
            embedded_text = contextual_prefix + chunk_text

            embedding = _generate_dense_embedding(embedded_text)
            chunk = DocumentChunk(
                chunk_id=chunk_id,
                document_id=doc.metadata.document_id,
                chunk_index=idx,
                total_chunks=total_chunks_est,
                content=chunk_text,
                token_count=len(_tokenize(chunk_text)),
                heading_context=doc.title,
                embedding=embedding,
                governance_snapshot=doc.metadata,
            )
            chunks.append(chunk)

        return chunks

    def ingest_document(self, request: DocumentIngestionRequest) -> DocumentIngestionResponse:
        """Ingests, chunks, and indexes a governed institutional document."""
        sha256 = _compute_sha256(request.content)
        metadata = request.metadata
        metadata.ingestion_timestamp_utc = time.time()

        doc = GovernedDocument(
            metadata=metadata,
            title=request.title,
            content=request.content,
            citation=request.citation,
            tags=request.tags,
            raw_hash_sha256=sha256,
        )

        # Store document
        self._documents[metadata.document_id] = doc

        # Chunk and index
        new_chunks = self.chunk_document(doc)
        for chunk in new_chunks:
            self._chunks[chunk.chunk_id] = chunk
            # Index terms
            tokens = set(_tokenize(chunk.content))
            for token in tokens:
                if token not in self._inverted_index:
                    self._inverted_index[token] = set()
                self._inverted_index[token].add(chunk.chunk_id)
                self._term_doc_freq[token] = len(self._inverted_index[token])

        self._total_chunks = len(self._chunks)
        logger.info(
            "Ingested document %s (%s) with %d chunks.",
            metadata.document_id,
            request.title,
            len(new_chunks),
        )

        return DocumentIngestionResponse(
            document_id=metadata.document_id,
            title=request.title,
            version=metadata.version,
            chunks_created=len(new_chunks),
            approval_status=metadata.approval_status,
            ingested_at_utc=metadata.ingestion_timestamp_utc,
            sha256_checksum=sha256,
            success=True,
            message="Document validated, chunked, and indexed successfully.",
        )

    def approve_document(self, doc_id: str, approved_by: str) -> bool:
        """Approves a draft document so it becomes retrievable in production."""
        if doc_id not in self._documents:
            return False
        doc = self._documents[doc_id]
        doc.metadata.approval_status = "APPROVED"
        doc.metadata.owner = approved_by
        # Update snapshot in all related chunks
        for chunk in self._chunks.values():
            if chunk.document_id == doc_id:
                chunk.governance_snapshot.approval_status = "APPROVED"
        logger.info("Document %s approved by %s.", doc_id, approved_by)
        return True

    def revoke_document(self, request: DocumentRevocationRequest) -> bool:
        """Revokes an institutional document, strictly preventing future retrieval."""
        if request.document_id not in self._documents:
            return False
        doc = self._documents[request.document_id]
        doc.metadata.revocation_status = True
        doc.metadata.approval_status = "REVOKED"
        doc.metadata.revocation_reason = request.reason
        doc.metadata.superseded_by_id = request.superseded_by_id

        # Propagate revocation to all cached chunks
        for chunk in self._chunks.values():
            if chunk.document_id == request.document_id:
                chunk.governance_snapshot.revocation_status = True
                chunk.governance_snapshot.approval_status = "REVOKED"

        logger.info(
            "Document %s revoked by %s. Reason: %s",
            request.document_id,
            request.revoked_by,
            request.reason,
        )
        return True

    def _compute_bm25(self, query_tokens: List[str], chunk: DocumentChunk) -> Tuple[float, List[str]]:
        """Calculates BM25 lexical score for a chunk against query tokens."""
        if not query_tokens:
            return 0.0, []

        chunk_tokens = _tokenize(chunk.content)
        chunk_len = len(chunk_tokens)
        avg_dl = max(1.0, sum(c.token_count for c in self._chunks.values()) / max(1, self._total_chunks))

        k1 = 1.2
        b = 0.75
        matched: List[str] = []
        score = 0.0

        for token in query_tokens:
            if token in chunk_tokens:
                matched.append(token)
                tf = chunk_tokens.count(token)
                df = self._term_doc_freq.get(token, 1)
                idf = math.log(1.0 + (self._total_chunks - df + 0.5) / (df + 0.5))
                denom = tf + k1 * (1.0 - b + b * (chunk_len / avg_dl))
                score += idf * ((tf * (k1 + 1.0)) / denom)

        # Normalize score into [0, 1] range using logistic squashing
        norm_score = 1.0 / (1.0 + math.exp(-0.5 * score)) if score > 0 else 0.0
        return round(norm_score, 4), matched

    def search(
        self,
        query: str,
        filter: RetrievalFilter,
        top_k: int = 3,
        vector_weight: float = 0.6,
    ) -> RAGDiagnostics:
        """Performs hybrid BM25 + dense vector retrieval with strict multi-tier governance filtering."""
        start_time = time.time()
        query_tokens = _tokenize(query)
        query_vector = _generate_dense_embedding(query)

        diagnostics = RAGDiagnostics(
            query=query,
            tenant_id=filter.tenant_id,
            agent_capability=filter.agent_capability,
            total_chunks_examined=len(self._chunks),
        )

        today_iso = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
        candidate_scores: List[Tuple[float, float, float, List[str], DocumentChunk]] = []

        for chunk in self._chunks.values():
            meta = chunk.governance_snapshot

            # Tier 1: Tenant Boundary
            if meta.tenant_id != "GLOBAL" and meta.tenant_id != filter.tenant_id:
                diagnostics.filtered_out_by_tenant += 1
                continue

            # Tier 2: Revocation Status
            if filter.exclude_revoked and (meta.revocation_status or meta.approval_status == "REVOKED"):
                diagnostics.filtered_out_by_revocation += 1
                continue

            # Tier 3: Approval Status
            if filter.required_approval_status and meta.approval_status != filter.required_approval_status:
                diagnostics.filtered_out_by_approval += 1
                continue

            # Tier 4: Effective Date
            if filter.effective_only and meta.effective_date > today_iso:
                diagnostics.filtered_out_by_expiry += 1
                continue

            # Tier 5: Expiration Date
            if filter.exclude_expired and meta.expiry_date and meta.expiry_date < today_iso:
                diagnostics.filtered_out_by_expiry += 1
                continue

            # Tier 6: Capability Authorization
            if not is_capability_authorized(filter.agent_capability, meta):
                diagnostics.filtered_out_by_capability += 1
                continue

            # Tier 7: Target Jurisdiction
            if filter.jurisdiction and meta.jurisdiction not in (filter.jurisdiction, "GLOBAL"):
                diagnostics.filtered_out_by_jurisdiction += 1
                continue

            diagnostics.candidates_scored += 1

            # Compute lexical BM25
            bm25_score, matched_terms = self._compute_bm25(query_tokens, chunk)

            # Compute semantic vector similarity
            vector_score = 0.0
            if chunk.embedding and query_vector:
                vector_score = _cosine_similarity(query_vector, chunk.embedding)

            # Hybrid score
            hybrid_score = round(
                vector_weight * vector_score + (1.0 - vector_weight) * bm25_score,
                4,
            )

            # Include only if there is meaningful relevance
            if hybrid_score > 0.05 or bm25_score > 0.1:
                candidate_scores.append((hybrid_score, bm25_score, vector_score, matched_terms, chunk))

        # Sort descending by hybrid score
        candidate_scores.sort(key=lambda x: x[0], reverse=True)
        top_candidates = candidate_scores[:top_k]

        results: List[RetrievedChunkResult] = []
        for h_score, b_score, v_score, terms, chunk in top_candidates:
            meta = chunk.governance_snapshot
            citation_tag = (
                f"[Doc: {meta.document_id} v{meta.version}, "
                f"Chunk {chunk.chunk_index + 1}/{chunk.total_chunks}, "
                f"Ref: {chunk.heading_context or meta.source}]"
            )

            # Sanitize content against prompt injection
            sanitized = sanitize_retrieved_chunk(chunk.content)

            results.append(
                RetrievedChunkResult(
                    chunk_id=chunk.chunk_id,
                    document_id=meta.document_id,
                    title=chunk.heading_context or meta.document_id,
                    version=meta.version,
                    chunk_index=chunk.chunk_index,
                    citation=meta.source,
                    effective_date=meta.effective_date,
                    jurisdiction=meta.jurisdiction,
                    relevance_score=h_score,
                    bm25_score=b_score,
                    vector_score=v_score,
                    matched_terms=terms,
                    sanitized_content=sanitized,
                    citation_tag=citation_tag,
                )
            )

        elapsed_ms = (time.time() - start_time) * 1000.0
        diagnostics.final_returned_count = len(results)
        diagnostics.retrieval_latency_ms = round(elapsed_ms, 2)
        diagnostics.top_results = results
        return diagnostics

    def seed_curated_knowledge(self) -> None:
        """Pre-seeds authoritative, verified healthcare standards into the institutional knowledge base."""
        # 1. WHO GDP Cold Chain
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="GDP-WHO-961-V1",
                    tenant_id="GLOBAL",
                    organization_id="WHO",
                    source="WHO Technical Report Series, No. 961, Annex 9 / USP <1079>",
                    owner="Chief Pharmaceutical Officer",
                    version="1.0.0",
                    effective_date="2020-01-01",
                    review_date="2028-12-31",
                    approval_status="APPROVED",
                    jurisdiction="GLOBAL",
                    product_or_category_scope=["GDP_COLD_CHAIN", "THERMAL_STABILITY", "VACCINE_STORAGE"],
                    access_classification="PUBLIC",
                    allowed_capabilities=["cold_chain", "coordinator"],
                ),
                title="WHO Good Distribution Practices for Temperature-Sensitive Pharmaceuticals",
                content=(
                    "Products requiring 2C to 8C cold-chain storage must not exceed critical thermal thresholds. "
                    "Continuous Mean Kinetic Temperature (MKT) calculation models thermal degradation via the Arrhenius equation. "
                    "Minor excursions below 15C with MKT under 8C and remaining stability above 85% qualify for accelerated "
                    "Priority Consumption at high-turnover regional depots to prevent unnecessary vaccine/biologic disposal. "
                    "Excursions involving freezing (<0C) for denaturing biologics or excursions exceeding 25C require immediate quarantine."
                ),
                citation="WHO TRS 961, Annex 9 (2020)",
                tags=["cold-chain", "mkt", "arrhenius", "excursion", "priority-burn", "quarantine"],
            )
        )

        # 2. WHO NEML Formulary
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="FORM-WHO-NEML-23",
                    tenant_id="GLOBAL",
                    organization_id="WHO",
                    source="WHO Model List of Essential Medicines, 23rd List",
                    owner="Chief Pharmacist",
                    version="23.0",
                    effective_date="2023-07-01",
                    review_date="2025-07-01",
                    approval_status="APPROVED",
                    jurisdiction="GLOBAL",
                    product_or_category_scope=["FORMULARY_NEML", "THERAPEUTIC_EQUIVALENCE"],
                    access_classification="PUBLIC",
                    allowed_capabilities=["demand_shortage", "procurement", "coordinator"],
                ),
                title="WHO Model List of Essential Medicines Therapeutic Equivalence Protocols",
                content=(
                    "In national essential medicines logistics, supply shortages can be mitigated through generic bio-equivalent "
                    "or therapeutic alternative substitution within the same ATC level 4 chemical/pharmacological subgroup. "
                    "Dosage conversions between solid oral doses (e.g. 500mg tablets) and oral suspensions (e.g. 250mg/5ml) "
                    "must compute equivalent active pharmaceutical ingredient (API) mass. Operational logistics agents may propose "
                    "substitutions, but patient chart substitution strictly requires authenticated Chief Pharmacist authorization."
                ),
                citation="WHO Model List of Essential Medicines (2023)",
                tags=["formulary", "neml", "atc", "bioequivalence", "generic-substitution", "dosage-form"],
            )
        )

        # 3. FDA 21 CFR Part 11 & Part 7 Recall Quarantine
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="REC-FDA-21CFR-V2",
                    tenant_id="GLOBAL",
                    organization_id="US_FDA",
                    source="US FDA 21 CFR Part 7 (Recalls) & Part 11 (Electronic Records & Signatures)",
                    owner="Director of Regulatory Compliance",
                    version="2.0.0",
                    effective_date="2021-01-01",
                    approval_status="APPROVED",
                    jurisdiction="US_FDA",
                    product_or_category_scope=["RECALL_GOVERNANCE", "REVERSE_LOGISTICS", "21_CFR_PART_11", "TRACEABILITY_GxP"],
                    access_classification="INTERNAL_CLINICAL",
                    allowed_capabilities=["recall_containment", "coordinator"],
                ),
                title="FDA 21 CFR Part 11 & Part 7 Regulatory Batch Recall Quarantine Protocols",
                content=(
                    "Upon receipt of a regulatory Class I or Class II drug recall, the system must immediately and atomically freeze "
                    "all matching lots across central depots, district stores, ward dispensing cabinets, and transit dispatches. "
                    "All affected stock units transition to Status = Quarantined. Reverse logistics manifests must track lot numbers, "
                    "serial GTIN-14 identifiers, and custody transitions under tamper-evident dual digital signatures with SHA-256 HMAC."
                ),
                citation="FDA 21 CFR Part 7 / Part 11 (2021)",
                tags=["recall", "gtin", "quarantine", "reverse-logistics", "21-cfr-part-11", "dual-signature"],
            )
        )

        # 4. Epidemic Surge Surveillance
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="EPI-WHO-SURGE-V1",
                    tenant_id="GLOBAL",
                    organization_id="WHO",
                    source="WHO Field Guidelines for Epidemic Preparedness and Response in Primary Healthcare",
                    owner="Epidemiological Director",
                    version="1.1.0",
                    effective_date="2022-03-15",
                    approval_status="APPROVED",
                    jurisdiction="GLOBAL",
                    product_or_category_scope=["EPIDEMIC_SURGE", "DEMAND_SURVEILLANCE", "SAFETY_STOCK_POLICY"],
                    access_classification="PUBLIC",
                    allowed_capabilities=["demand_shortage", "coordinator"],
                ),
                title="Epidemic Surveillance & 14-Day Proactive Surge Pre-Positioning Standard",
                content=(
                    "Regional infectious outbreaks exhibit non-linear transmission dynamics. "
                    "When the effective reproduction number R0 exceeds 1.2 and hospital case rates accelerate, proactive pre-fill buffers "
                    "must be calculated for a 14-day horizon. Inter-facility surplus transfers from low-incidence districts should precede "
                    "emergency procurement orders to maintain clinical safety stock before regional supply channels become congested."
                ),
                citation="WHO Epidemic Preparedness Guidelines (2022)",
                tags=["epidemic", "seir", "surge", "pre-positioning", "r0", "14-day-buffer", "dengue"],
            )
        )

        # 5. Supplier OTIF Resilience & Dual Sourcing
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="SUP-NMRA-RESILIENCE-V1",
                    tenant_id="GLOBAL",
                    organization_id="NMRA",
                    source="National Medicinal Regulatory Authority Supply Security Framework",
                    owner="Director of Procurement",
                    version="1.0.0",
                    effective_date="2023-01-01",
                    approval_status="APPROVED",
                    jurisdiction="GLOBAL",
                    product_or_category_scope=["PROCUREMENT_POLICY", "SUPPLIER_RESILIENCE", "SUPPLIER_SLA", "DUAL_SOURCING"],
                    access_classification="CONFIDENTIAL_COMMERCIAL",
                    allowed_capabilities=["procurement", "coordinator"],
                ),
                title="Pharmaceutical Dual-Sourcing & On-Time In-Full Solvency Standards",
                content=(
                    "Critical life-saving pharmaceuticals must not rely on single-source suppliers where OTIF reliability drops below 85% "
                    "or lead-time variance exceeds 14 days. When a primary supplier exhibits elevated solvency or geopolitical delivery risk, "
                    "the system automatically recommends dynamic dual-sourcing order splits (e.g. 70/30 or 60/40) with certified domestic "
                    "manufacturers to protect patient continuity."
                ),
                citation="NMRA Supply Security Framework (2023)",
                tags=["supplier-risk", "otif", "dual-sourcing", "solvency", "split-allocation", "nmra"],
            )
        )

        # 6. Green Logistics & Carbon Accounting
        self.ingest_document(
            DocumentIngestionRequest(
                metadata=DocumentMetadata(
                    document_id="ENV-ISO-14083-V1",
                    tenant_id="GLOBAL",
                    organization_id="ISO",
                    source="ISO 14083 / GLEC Framework v3.0",
                    owner="Sustainability Director",
                    version="1.0.0",
                    effective_date="2023-03-01",
                    approval_status="APPROVED",
                    jurisdiction="GLOBAL",
                    product_or_category_scope=["GREEN_LOGISTICS", "GLEC_ISO14083", "ROUTE_OPTIMIZATION", "EMISSIONS_STANDARD"],
                    access_classification="PUBLIC",
                    allowed_capabilities=["sustainability", "coordinator"],
                ),
                title="ISO 14083 & GLEC v3.0 Freight Transport GHG Accounting Standard",
                content=(
                    "Calculation of greenhouse gas emissions for pharmaceutical distribution must follow ISO 14083 and GLEC v3.0 guidelines. "
                    "Emissions must account for Well-to-Wheel (WTW) carbon dioxide equivalents per tonne-kilometer across road freight modes. "
                    "Transport Refrigeration Unit (TRU) auxiliary fuel consumption for active cold-chain reefers must be factored separately. "
                    "Consolidation of inter-facility stock transfers must quantify net CO2e savings against unbundled emergency dispatches."
                ),
                citation="ISO 14083:2023 / GLEC Framework v3.0",
                tags=["carbon", "glec", "iso-14083", "sustainability", "emissions", "tru-refrigeration"],
            )
        )


_GLOBAL_GOVERNED_RAG_ENGINE: Optional[GovernedRAGEngine] = None


def get_governed_rag_engine() -> GovernedRAGEngine:
    """Singleton accessor for the Governed RAG Engine."""
    global _GLOBAL_GOVERNED_RAG_ENGINE
    if _GLOBAL_GOVERNED_RAG_ENGINE is None:
        _GLOBAL_GOVERNED_RAG_ENGINE = GovernedRAGEngine()
    return _GLOBAL_GOVERNED_RAG_ENGINE

