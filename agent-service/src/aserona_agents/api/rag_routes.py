"""Administrative & Diagnostic Endpoints for Governed Institutional RAG & Checkpointer.

Provides API contracts for:
1. Document lifecycle management (ingestion, approval, revocation, version inspection).
2. Diagnostic hybrid retrieval with capability and tenant audit traces.
3. Durable checkpointer status and retention management.
"""

from __future__ import annotations

import logging
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status

from aserona_agents.models.rag_governance_models import (
    DocumentIngestionRequest,
    DocumentIngestionResponse,
    DocumentRevocationRequest,
    GovernedDocument,
    RAGDiagnostics,
    RetrievalFilter,
)
from aserona_agents.orchestration.checkpointer import get_checkpointer
from aserona_agents.orchestration.governed_rag_engine import get_governed_rag_engine

logger = logging.getLogger(__name__)

rag_router = APIRouter(prefix="/rag", tags=["Governed RAG & Knowledge Base"])


@rag_router.post(
    "/documents",
    response_model=DocumentIngestionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest a new governed institutional document",
)
def ingest_document(request: DocumentIngestionRequest) -> DocumentIngestionResponse:
    """Ingests, chunks, and indexes an institutional policy or regulatory monograph."""
    engine = get_governed_rag_engine()
    return engine.ingest_document(request)


@rag_router.get(
    "/documents",
    response_model=List[GovernedDocument],
    summary="List all governed documents accessible to tenant",
)
def list_documents(
    tenant_id: Optional[str] = Query(None, description="Optional tenant boundary filter"),
) -> List[GovernedDocument]:
    """Retrieves all active governed documents, optionally filtered by tenant."""
    engine = get_governed_rag_engine()
    return engine.list_documents(tenant_id=tenant_id)


@rag_router.get(
    "/documents/{doc_id}",
    response_model=GovernedDocument,
    summary="Retrieve document metadata and content by ID",
)
def get_document(doc_id: str) -> GovernedDocument:
    """Retrieves a single governed document by its unique identifier."""
    engine = get_governed_rag_engine()
    doc = engine.get_document(doc_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Governed document '{doc_id}' not found.",
        )
    return doc


@rag_router.post(
    "/documents/{doc_id}/approve",
    summary="Formally approve a governed document for production retrieval",
)
def approve_document(
    doc_id: str,
    approved_by: str = Query(..., description="Authenticated user or officer approving document"),
) -> dict:
    """Transitions a document from DRAFT/PENDING to APPROVED status."""
    engine = get_governed_rag_engine()
    success = engine.approve_document(doc_id, approved_by=approved_by)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document '{doc_id}' not found for approval.",
        )
    return {
        "document_id": doc_id,
        "approval_status": "APPROVED",
        "approved_by": approved_by,
        "message": f"Document {doc_id} successfully approved for active retrieval.",
    }


@rag_router.post(
    "/documents/revoke",
    summary="Formally revoke or supersede an institutional document",
)
def revoke_document(request: DocumentRevocationRequest) -> dict:
    """Revokes a document, preventing any agent from retrieving it."""
    engine = get_governed_rag_engine()
    success = engine.revoke_document(request)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Document '{request.document_id}' not found for revocation.",
        )
    return {
        "document_id": request.document_id,
        "revocation_status": True,
        "approval_status": "REVOKED",
        "revoked_by": request.revoked_by,
        "reason": request.reason,
        "superseded_by_id": request.superseded_by_id,
        "message": f"Document {request.document_id} successfully revoked.",
    }


@rag_router.post(
    "/retrieve",
    response_model=RAGDiagnostics,
    summary="Diagnostic retrieval query with governance filtering and scoring trace",
)
def retrieve_diagnostic(
    query: str = Query(..., description="Clinical or operational search query"),
    tenant_id: str = Query("GLOBAL", description="Requesting tenant boundary"),
    agent_capability: Optional[str] = Query(None, description="Requesting agent capability (e.g. cold_chain, procurement)"),
    jurisdiction: Optional[str] = Query(None, description="Optional regulatory jurisdiction"),
    top_k: int = Query(3, ge=1, le=10, description="Max chunk results to return"),
) -> RAGDiagnostics:
    """Executes a hybrid search and returns retrieved chunks alongside governance filter counters."""
    engine = get_governed_rag_engine()
    retrieval_filter = RetrievalFilter(
        tenant_id=tenant_id,
        agent_capability=agent_capability,
        jurisdiction=jurisdiction,
        effective_only=True,
        exclude_expired=True,
        exclude_revoked=True,
        required_approval_status="APPROVED",
    )
    return engine.search(query=query, filter=retrieval_filter, top_k=top_k)


@rag_router.post(
    "/checkpoints/purge",
    summary="Prune expired LangGraph checkpoints exceeding retention period",
)
def purge_checkpoints(
    tenant_id: Optional[str] = Query(None, description="Optional tenant to scope purge"),
    max_age_days: int = Query(30, ge=1, le=365, description="Retention horizon in days"),
) -> dict:
    """Purges expired checkpoints to comply with data retention policies."""
    checkpointer = get_checkpointer()
    pruned = checkpointer.purge_expired_checkpoints(tenant_id=tenant_id, max_age_days=max_age_days)
    return {
        "tenant_id": tenant_id or "ALL",
        "pruned_threads_count": pruned,
        "retention_days": max_age_days,
        "status": "success",
    }

