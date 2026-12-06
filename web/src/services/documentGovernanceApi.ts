import { apiRequest } from './apiClient';
import type {
  GovernedDocumentItem,
  AgentCitationAuditItem,
  RAGDiagnosticQueryResult,
} from '@/fixtures/approvalGovernanceFixtures';
import {
  MOCK_GOVERNED_DOCUMENTS,
  MOCK_AGENT_CITATIONS,
  MOCK_RAG_DIAGNOSTICS,
} from '@/fixtures/approvalGovernanceFixtures';

// In-memory mutable copies
let memoryDocuments: GovernedDocumentItem[] = JSON.parse(JSON.stringify(MOCK_GOVERNED_DOCUMENTS));
let memoryCitations: AgentCitationAuditItem[] = JSON.parse(JSON.stringify(MOCK_AGENT_CITATIONS));

export const documentGovernanceApi = {
  async getGovernedDocuments(tenantId?: string): Promise<GovernedDocumentItem[]> {
    try {
      const url = tenantId ? `/rag/documents?tenant_id=${encodeURIComponent(tenantId)}` : '/rag/documents';
      const result = await apiRequest<GovernedDocumentItem[]>(url);
      if (Array.isArray(result) && result.length > 0) {
        return result;
      }
    } catch {
      // Fallback to memory store
    }

    if (!tenantId) {
      return memoryDocuments;
    }
    return memoryDocuments.filter((d) => d.metadata.tenantId === tenantId);
  },

  async approveDocument(docId: string, approvedBy: string): Promise<{ success: boolean; document: GovernedDocumentItem }> {
    try {
      const res = await apiRequest<{ success: boolean; document: GovernedDocumentItem }>(`/rag/documents/${docId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approved_by: approvedBy }),
      });
      return res;
    } catch {
      const index = memoryDocuments.findIndex((d) => d.metadata.documentId === docId);
      if (index === -1) {
        throw new Error(`Document ${docId} not found.`);
      }

      const doc = { ...memoryDocuments[index] };
      doc.metadata.approvalStatus = 'APPROVED';
      memoryDocuments[index] = doc;
      return { success: true, document: doc };
    }
  },

  async revokeDocument(
    docId: string,
    reason: string,
    _revokedBy: string,
    supersededById?: string
  ): Promise<{ success: boolean; document: GovernedDocumentItem }> {
    try {
      const res = await apiRequest<{ success: boolean; document: GovernedDocumentItem }>('/rag/documents/revoke', {
        method: 'POST',
        body: JSON.stringify({
          document_id: docId,
          reason,
          superseded_by: supersededById,
        }),
      });
      return res;
    } catch {
      const index = memoryDocuments.findIndex((d) => d.metadata.documentId === docId);
      if (index === -1) {
        throw new Error(`Document ${docId} not found.`);
      }

      const doc = { ...memoryDocuments[index] };
      doc.metadata.approvalStatus = 'REVOKED';
      doc.metadata.revocationStatus = true;
      doc.metadata.revocationReason = reason;
      if (supersededById) {
        doc.metadata.supersededById = supersededById;
      }
      memoryDocuments[index] = doc;
      return { success: true, document: doc };
    }
  },

  async getCitationAuditTrail(): Promise<AgentCitationAuditItem[]> {
    try {
      const result = await apiRequest<AgentCitationAuditItem[]>('/rag/citations/audit');
      if (Array.isArray(result) && result.length > 0) {
        return result;
      }
    } catch {
      // Fallback to memory citations
    }
    return memoryCitations;
  },

  async runDiagnosticSearch(query: string, _options?: Record<string, unknown>): Promise<RAGDiagnosticQueryResult> {
    try {
      return await apiRequest<RAGDiagnosticQueryResult>('/rag/retrieve', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
    } catch {
      // Return realistic mock diagnostics with dynamic query reflection
      return {
        ...MOCK_RAG_DIAGNOSTICS,
        query,
      };
    }
  },

  resetMemoryStore(): void {
    memoryDocuments = JSON.parse(JSON.stringify(MOCK_GOVERNED_DOCUMENTS));
    memoryCitations = JSON.parse(JSON.stringify(MOCK_AGENT_CITATIONS));
  },
};
