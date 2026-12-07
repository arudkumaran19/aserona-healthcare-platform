"""Document Governance & RAG Data Contracts for Aserona Enterprise AI.

Defines Pydantic v2 schemas for:
- Governed institutional documents (NEML, GDP, 21 CFR Part 11, SOPs)
- Chunking, vector embeddings, and hybrid scoring
- Multi-tier governance filters (tenant, jurisdiction, approval, expiry, revocation)
- Citation tracking and prompt-injection-safe retrieval results
- Administrative ingestion and diagnostic payloads
"""

from __future__ import annotations

import datetime
import time
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class DocumentMetadata(BaseModel):
    """Full lifecycle governance metadata for an institutional document."""
    document_id: str = Field(..., description="Unique document identifier, e.g. GDP-WHO-961-V2")
    tenant_id: str = Field(default="GLOBAL", description="Tenant ID or 'GLOBAL' for universal regulatory standards")
    organization_id: Optional[str] = Field(default=None, description="Issuing organization, e.g. WHO, FDA, NMRA, MOH")
    source: str = Field(..., description="Source authority or origin, e.g. 'WHO Technical Report Series'")
    owner: str = Field(..., description="Responsible officer/role, e.g. 'Chief Pharmacist' or 'Quality Assurance Director'")
    version: str = Field(default="1.0.0", description="Semantic or procedural version string")
    effective_date: str = Field(..., description="ISO 8601 date when document becomes legally authoritative")
    expiry_date: Optional[str] = Field(default=None, description="ISO 8601 date when document lapses; None if perpetual")
    review_date: Optional[str] = Field(default=None, description="ISO 8601 scheduled review date")
    approval_status: str = Field(
        default="DRAFT",
        description="One of: DRAFT, PENDING_REVIEW, APPROVED, REJECTED, REVOKED",
    )
    jurisdiction: str = Field(default="GLOBAL", description="Regulatory jurisdiction, e.g. GLOBAL, US_FDA, EU_EMA, LK_NMRA")
    product_or_category_scope: List[str] = Field(
        default_factory=list,
        description="Applicable medicines, product classes, or ATC categories",
    )
    access_classification: str = Field(
        default="INTERNAL_CLINICAL",
        description="Access tier: PUBLIC, INTERNAL_CLINICAL, CONFIDENTIAL_COMMERCIAL, RESTRICTED",
    )
    ingestion_timestamp_utc: float = Field(default_factory=time.time)
    revocation_status: bool = Field(default=False, description="True if superseded, recalled, or revoked")
    revocation_reason: Optional[str] = Field(default=None, description="Audit reason for revocation")
    superseded_by_id: Optional[str] = Field(default=None, description="Pointer to succeeding document ID")
    allowed_capabilities: List[str] = Field(
        default_factory=lambda: ["*"],
        description="List of agent capabilities allowed to query this document, e.g. ['cold_chain', 'procurement']",
    )


class GovernedDocument(BaseModel):
    """An authoritative governed document with verified clinical/operational content."""
    metadata: DocumentMetadata
    title: str = Field(..., description="Formal document title")
    content: str = Field(..., description="Full text or structured markdown content of the policy/standard")
    citation: str = Field(..., description="Legal or bibliographic citation string")
    tags: List[str] = Field(default_factory=list, description="Categorization and indexing tags")
    raw_hash_sha256: Optional[str] = Field(default=None, description="Cryptographic SHA-256 digest of content")


class DocumentChunk(BaseModel):
    """A granular chunk of a governed document indexed for hybrid BM25 and vector retrieval."""
    chunk_id: str = Field(..., description="Globally unique chunk identifier: {doc_id}_c{chunk_index}")
    document_id: str
    chunk_index: int
    total_chunks: int
    content: str
    token_count: int
    heading_context: Optional[str] = Field(default=None, description="Section heading or contextual prefix")
    embedding: Optional[List[float]] = Field(default=None, description="Normalized dense vector embedding")
    governance_snapshot: DocumentMetadata = Field(..., description="Snapshot of document governance at chunking time")


class RetrievalFilter(BaseModel):
    """Multi-tier governance constraints enforced during RAG retrieval."""
    tenant_id: str = Field(..., description="Requesting tenant ID. Queries can match this tenant or 'GLOBAL'")
    agent_capability: Optional[str] = Field(
        default=None,
        description="Agent capability role requesting knowledge (e.g. cold_chain, procurement, recall_containment)",
    )
    jurisdiction: Optional[str] = Field(default=None, description="Target jurisdiction filter (or GLOBAL)")
    product_scope: Optional[str] = Field(default=None, description="Filter for specific medicine or category")
    effective_only: bool = Field(default=True, description="Strictly exclude documents whose effective_date is in the future")
    exclude_expired: bool = Field(default=True, description="Strictly exclude documents whose expiry_date has passed")
    exclude_revoked: bool = Field(default=True, description="Strictly exclude revoked or superseded documents")
    required_approval_status: str = Field(default="APPROVED", description="Only return documents with this approval status")
    allowed_classifications: Optional[List[str]] = Field(
        default=None,
        description="Permitted classification levels for the caller",
    )


class RetrievedChunkResult(BaseModel):
    """Single scored and citation-grounded chunk returned to an AI agent."""
    chunk_id: str
    document_id: str
    title: str
    version: str
    chunk_index: int
    citation: str
    effective_date: str
    jurisdiction: str
    relevance_score: float = Field(..., ge=0.0, le=1.0)
    bm25_score: float = 0.0
    vector_score: float = 0.0
    matched_terms: List[str] = Field(default_factory=list)
    sanitized_content: str = Field(..., description="Prompt-injection neutralized context chunk")
    citation_tag: str = Field(..., description="Pre-formatted academic/regulatory citation footnote")


class RAGDiagnostics(BaseModel):
    """Detailed audit metrics explaining document filtering and scoring during a RAG query."""
    query: str
    tenant_id: str
    agent_capability: Optional[str]
    total_chunks_examined: int
    filtered_out_by_tenant: int = 0
    filtered_out_by_revocation: int = 0
    filtered_out_by_expiry: int = 0
    filtered_out_by_approval: int = 0
    filtered_out_by_capability: int = 0
    filtered_out_by_jurisdiction: int = 0
    candidates_scored: int = 0
    final_returned_count: int = 0
    retrieval_latency_ms: float = 0.0
    top_results: List[RetrievedChunkResult] = Field(default_factory=list)


class DocumentIngestionRequest(BaseModel):
    """Payload to ingest a new institutional document into the governed knowledge base."""
    metadata: DocumentMetadata
    title: str
    content: str
    citation: str
    tags: List[str] = Field(default_factory=list)


class DocumentIngestionResponse(BaseModel):
    """Result of document validation, chunking, and indexing."""
    document_id: str
    title: str
    version: str
    chunks_created: int
    approval_status: str
    ingested_at_utc: float
    sha256_checksum: str
    success: bool
    message: str


class DocumentRevocationRequest(BaseModel):
    """Payload to formally revoke or supersede an institutional document."""
    document_id: str
    revoked_by: str
    reason: str
    superseded_by_id: Optional[str] = None

