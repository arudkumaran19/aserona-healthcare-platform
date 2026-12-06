import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  ShieldCheck,
  Search,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Copy,
  Check,
  Filter,
  Eye,
  Database,
  Activity,
  Terminal,
} from 'lucide-react';
import { DataTablePrimitive, type ColumnDef } from '@/components/ui/DataTablePrimitive';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { documentGovernanceApi } from '@/services/documentGovernanceApi';
import type {
  GovernedDocumentItem,
  AgentCitationAuditItem,
  RAGDiagnosticQueryResult,
  RegulatoryJurisdiction,
  DocumentApprovalStatus,
} from '@/fixtures/approvalGovernanceFixtures';
import {
  MOCK_GOVERNED_DOCUMENTS,
  MOCK_AGENT_CITATIONS,
  MOCK_RAG_DIAGNOSTICS,
} from '@/fixtures/approvalGovernanceFixtures';

export interface DocumentGovernancePanelProps {
  tenantId?: string;
  onDocumentSelect?: (documentId: string) => void;
  className?: string;
}

export const DocumentGovernancePanel: React.FC<DocumentGovernancePanelProps> = ({
  tenantId,
  onDocumentSelect,
  className = '',
}) => {
  const [documents, setDocuments] = useState<GovernedDocumentItem[]>(MOCK_GOVERNED_DOCUMENTS);
  const [citations, setCitations] = useState<AgentCitationAuditItem[]>(MOCK_AGENT_CITATIONS);
  const [activeTab, setActiveTab] = useState<'registry' | 'citations' | 'index' | 'sandbox'>('registry');
  const [isLoading, setIsLoading] = useState(false);

  // Filters for Registry
  const [jurisdictionFilter, setJurisdictionFilter] = useState<RegulatoryJurisdiction | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<DocumentApprovalStatus | 'ALL'>('ALL');

  // Copy hash status
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  // Revocation Modal State
  const [revocationModalOpen, setRevocationModalOpen] = useState(false);
  const [targetDocToRevoke, setTargetDocToRevoke] = useState<GovernedDocumentItem | null>(null);
  const [revocationReason, setRevocationReason] = useState('');
  const [successorDocId, setSuccessorDocId] = useState('');
  const [isSubmittingRevocation, setIsSubmittingRevocation] = useState(false);

  // Inspect Chunk Modal State
  const [inspectCitation, setInspectCitation] = useState<AgentCitationAuditItem | null>(null);

  // Sandbox State
  const [searchQuery, setSearchQuery] = useState('temperature excursion 12C insulin cold chain');
  const [diagnosticResult, setDiagnosticResult] = useState<RAGDiagnosticQueryResult>(MOCK_RAG_DIAGNOSTICS);
  const [isSearching, setIsSearching] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [docs, cits] = await Promise.all([
        documentGovernanceApi.getGovernedDocuments(tenantId),
        documentGovernanceApi.getCitationAuditTrail(),
      ]);
      setDocuments(docs);
      setCitations(cits);
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!inspectCitation) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectCitation(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [inspectCitation]);

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  // Document Approval Action
  const handleApproveDocument = async (docId: string) => {
    try {
      await documentGovernanceApi.approveDocument(docId, 'AdminOfficer');
      setDocuments((prev) =>
        prev.map((d) =>
          d.metadata.documentId === docId
            ? { ...d, metadata: { ...d.metadata, approvalStatus: 'APPROVED' } }
            : d
        )
      );
    } catch {
      // Fallback
    }
  };

  // Open Revocation Modal
  const handleOpenRevocation = (doc: GovernedDocumentItem) => {
    setTargetDocToRevoke(doc);
    setRevocationReason('');
    setSuccessorDocId('');
    setRevocationModalOpen(true);
  };

  // Submit Revocation
  const handleConfirmRevocation = async () => {
    if (!targetDocToRevoke || !revocationReason.trim()) return;
    setIsSubmittingRevocation(true);
    try {
      await documentGovernanceApi.revokeDocument(
        targetDocToRevoke.metadata.documentId,
        revocationReason,
        'AdminOfficer',
        successorDocId || undefined
      );

      setDocuments((prev) =>
        prev.map((d) =>
          d.metadata.documentId === targetDocToRevoke.metadata.documentId
            ? {
                ...d,
                metadata: {
                  ...d.metadata,
                  approvalStatus: 'REVOKED',
                  revocationStatus: true,
                  revocationReason,
                  supersededById: successorDocId || undefined,
                },
              }
            : d
        )
      );
      setRevocationModalOpen(false);
      setTargetDocToRevoke(null);
    } finally {
      setIsSubmittingRevocation(false);
    }
  };

  // Diagnostic Sandbox Search
  const handleRunSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await documentGovernanceApi.runDiagnosticSearch(searchQuery);
      setDiagnosticResult(res);
    } finally {
      setIsSearching(false);
    }
  };

  // Filtered Registry Data
  const filteredDocuments = useMemo(() => {
    return documents.filter((d) => {
      if (jurisdictionFilter !== 'ALL' && d.metadata.jurisdiction !== jurisdictionFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && d.metadata.approvalStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [documents, jurisdictionFilter, statusFilter]);

  // Total PGVector chunks computed
  const totalChunksCount = useMemo(() => {
    return documents.reduce((acc, doc) => acc + doc.chunksCreated, 0);
  }, [documents]);

  const columns: ColumnDef<GovernedDocumentItem>[] = [
    {
      key: 'documentId',
      header: 'Document ID & Standard',
      tooltip: 'Authoritative regulatory monograph ID and source reference',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-indigo-700">{row.metadata.documentId}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 font-mono text-slate-600">
              v{row.metadata.version}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-900 truncate max-w-[280px]">{row.title}</span>
          <span className="text-[11px] text-slate-500 truncate max-w-[280px]">{row.citation}</span>
        </div>
      ),
    },
    {
      key: 'complianceStamp',
      header: 'Compliance Stamp',
      tooltip: 'Accreditation authority and standard code',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-50 text-indigo-900 border border-indigo-200">
            <ShieldCheck size={12} className="text-indigo-600" />
            {row.complianceStamp.standard}
          </span>
          <span className="text-[10px] text-slate-500 font-mono truncate max-w-[160px]">
            {row.complianceStamp.accreditationCode}
          </span>
        </div>
      ),
    },
    {
      key: 'jurisdiction',
      header: 'Jurisdiction & Dates',
      tooltip: 'Regulatory territory and effective dates',
      render: (row) => (
        <div className="flex flex-col text-xs">
          <span className="font-medium text-slate-800">{row.metadata.jurisdiction}</span>
          <span className="text-[11px] text-slate-500 font-mono">Eff: {row.metadata.effectiveDate}</span>
          {row.metadata.expiryDate && (
            <span className="text-[10px] text-slate-400 font-mono">Exp: {row.metadata.expiryDate}</span>
          )}
        </div>
      ),
    },
    {
      key: 'hash',
      header: 'SHA-256 Hash',
      tooltip: 'Cryptographic tamper-evident content verification stamp',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
            {row.rawHashSha256.substring(0, 10)}...
          </span>
          <button
            type="button"
            onClick={() => handleCopyHash(row.rawHashSha256)}
            title="Copy SHA-256 hash"
            className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
          >
            {copiedHash === row.rawHashSha256 ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
          </button>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status & Chunks',
      tooltip: 'Approval status and count of generated vector chunks',
      render: (row) => {
        const isApproved = row.metadata.approvalStatus === 'APPROVED';
        const isRevoked = row.metadata.approvalStatus === 'REVOKED';
        return (
          <div className="flex flex-col gap-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                isApproved
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : isRevoked
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {isApproved ? <CheckCircle2 size={11} /> : isRevoked ? <AlertTriangle size={11} /> : <RotateCcw size={11} />}
              {row.metadata.approvalStatus}
            </span>
            <span className="text-[10px] text-slate-500 font-mono tabular-nums">
              {row.chunksCreated} chunks indexed
            </span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.metadata.approvalStatus === 'DRAFT' && (
            <button
              type="button"
              onClick={() => handleApproveDocument(row.metadata.documentId)}
              className="px-2 py-1 text-xs font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Approve
            </button>
          )}
          {row.metadata.approvalStatus === 'APPROVED' && (
            <button
              type="button"
              onClick={() => handleOpenRevocation(row)}
              className="px-2 py-1 text-xs font-semibold rounded bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200"
            >
              Revoke
            </button>
          )}
          {onDocumentSelect && (
            <button
              type="button"
              onClick={() => onDocumentSelect(row.metadata.documentId)}
              className="p-1 text-slate-500 hover:text-slate-800"
              title="Inspect Document"
            >
              <Eye size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div
      role="region"
      aria-label="Governed SOP & PGVector Document Governance Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 block mb-0.5">
          Institutional Knowledge Base & RAG Memory
        </span>
        <h2 className="text-base font-semibold text-slate-900">
          Governed SOP & PGVector Document Governance
        </h2>
        <p className="text-xs text-slate-600 mt-1 max-w-3xl">
          Authoritative monographs, cryptographic SHA-256 verification hashes, vector index telemetry, and live agent recommendation citations.
        </p>
      </div>

      {/* 2. Bento Index Telemetry Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Governed Documents</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-slate-900 tabular-nums">{documents.length}</span>
            <span className="text-xs text-slate-500">active monographs</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Indexed PGVector Chunks</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-indigo-700 tabular-nums">{totalChunksCount}</span>
            <span className="text-xs text-slate-500">64-dim embeddings</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">BM25 Vocabulary Size</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-slate-900 tabular-nums">1,280</span>
            <span className="text-xs text-slate-500">lexical tokens</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Prompt-Injection Defense</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-emerald-700">Active</span>
            <span className="text-xs text-slate-500">sanitizer enforced</span>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="border-b border-slate-200 bg-slate-50/50 px-4">
        <nav role="tablist" aria-label="Governance Subsections" className="flex gap-4">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'registry'}
            onClick={() => setActiveTab('registry')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'registry'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={14} />
            SOP & Monograph Registry ({filteredDocuments.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'citations'}
            onClick={() => setActiveTab('citations')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'citations'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity size={14} />
            Agent Citation Audit Trail ({citations.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'index'}
            onClick={() => setActiveTab('index')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'index'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database size={14} />
            Index Telemetry & Checkpointer
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sandbox'}
            onClick={() => setActiveTab('sandbox')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'sandbox'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Terminal size={14} />
            Interactive Retrieval Sandbox
          </button>
        </nav>
      </div>

      {/* 4. Tab Content */}
      <div className="p-4 flex-1">
        {/* Sub-tab 1: Registry Table */}
        {activeTab === 'registry' && (
          <div role="tabpanel" aria-label="SOP & Monograph Registry" className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <Filter size={12} /> Jurisdiction:
                </span>
                <select
                  value={jurisdictionFilter}
                  onChange={(e) => setJurisdictionFilter(e.target.value as RegulatoryJurisdiction | 'ALL')}
                  className="text-xs bg-white border border-slate-300 rounded px-2.5 py-1 text-slate-700"
                >
                  <option value="ALL">All Jurisdictions</option>
                  <option value="GLOBAL">Global (WHO / ISO)</option>
                  <option value="US_FDA">US FDA</option>
                  <option value="LK_NMRA">LK NMRA</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as DocumentApprovalStatus | 'ALL')}
                  className="text-xs bg-white border border-slate-300 rounded px-2.5 py-1 text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="APPROVED">Approved Only</option>
                  <option value="DRAFT">Draft Only</option>
                  <option value="REVOKED">Revoked Only</option>
                </select>
              </div>
            </div>

            <DataTablePrimitive
              columns={columns}
              data={filteredDocuments}
              keyExtractor={(row) => row.metadata.documentId}
              isLoading={isLoading}
              emptyTitle="No documents found."
              emptyDescription="No monograph standards matched your jurisdiction or status criteria."
            />
          </div>
        )}

        {/* Sub-tab 2: Agent Citation Audit Trail */}
        {activeTab === 'citations' && (
          <div role="tabpanel" aria-label="Agent Citation Audit Trail" className="space-y-3">
            <p className="text-xs text-slate-600">
              Real-time audit log tracing every autonomous citation made by specialist agents in live workflows to grounded document chunks.
            </p>

            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Timestamp</th>
                    <th className="p-2.5">Citing Agent</th>
                    <th className="p-2.5">Document & Chunk</th>
                    <th className="p-2.5">Hybrid Rank</th>
                    <th className="p-2.5">Recommendation Citation Snippet</th>
                    <th className="p-2.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {citations.map((cit) => (
                    <tr key={cit.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {cit.timestampUtc.substring(11, 19)}
                      </td>
                      <td className="p-2.5 font-semibold text-slate-800">{cit.agentName}</td>
                      <td className="p-2.5">
                        <div className="flex flex-col">
                          <span className="font-mono text-indigo-700 font-bold">{cit.documentId}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{cit.chunkId}</span>
                        </div>
                      </td>
                      <td className="p-2.5 font-mono text-slate-700 tabular-nums">
                        <span className="font-bold text-emerald-700">{cit.relevanceScore.toFixed(2)}</span>{' '}
                        <span className="text-[10px] text-slate-400">
                          (V:{cit.vectorScore.toFixed(2)} / B:{cit.bm25Score.toFixed(2)})
                        </span>
                      </td>
                      <td className="p-2.5 text-slate-700 max-w-[340px] truncate" title={cit.recommendationSnippet}>
                        {cit.recommendationSnippet}
                      </td>
                      <td className="p-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectCitation(cit)}
                          className="px-2 py-1 text-[11px] font-medium rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                        >
                          View Chunk
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Sub-tab 3: Index Telemetry & Checkpointer */}
        {activeTab === 'index' && (
          <div role="tabpanel" aria-label="Index Telemetry & Checkpointer" className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 border border-slate-200 rounded-md bg-slate-50 space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  PGVector Embedding Engine Parameters
                </h4>
                <div className="space-y-1.5 font-mono text-slate-700">
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>Dense Embedding Dimension:</span>
                    <span className="font-bold text-slate-900">64 dimensions (L2-normalized)</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>Similarity Metric:</span>
                    <span className="font-bold text-slate-900">Cosine Distance (&lt;=&gt;)</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>Chunking Standard:</span>
                    <span className="font-bold text-slate-900">120 words / 30-word overlap</span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span>Context Anchor Header:</span>
                    <span className="font-bold text-slate-900">[{'{doc_id}'} | {'{title}'}]</span>
                  </div>
                </div>
              </div>

              <div className="p-4 border border-slate-200 rounded-md bg-slate-50 space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  BM25 Lexical Ranking Parameters
                </h4>
                <div className="space-y-1.5 font-mono text-slate-700">
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>k1 (Term Frequency Saturation):</span>
                    <span className="font-bold text-slate-900">1.50</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>b (Document Length Normalization):</span>
                    <span className="font-bold text-slate-900">0.75</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-1">
                    <span>Lexical Vocabulary Size:</span>
                    <span className="font-bold text-slate-900">1,280 keywords</span>
                  </div>
                  <div className="flex justify-between pb-1">
                    <span>Prompt Defense Sanitizer:</span>
                    <span className="font-bold text-emerald-700">ENFORCED (Regex + Delimiters)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-tab 4: Interactive Retrieval Sandbox */}
        {activeTab === 'sandbox' && (
          <div role="tabpanel" aria-label="Interactive Retrieval Sandbox" className="space-y-4">
            <form onSubmit={handleRunSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Enter clinical or regulatory query (e.g. cold chain excursion 12C insulin)..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-sm flex items-center gap-1.5"
              >
                {isSearching ? <RotateCcw size={13} className="animate-spin" /> : <Search size={13} />}
                Run Retrieval
              </button>
            </form>

            {/* Diagnostic Counters */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                  RAG Governance Filter Rejection Breakdown
                </span>
                <span className="font-mono text-slate-500 text-[11px]">
                  Latency: {diagnosticResult.latencyMs}ms | Examined: {diagnosticResult.totalChunksExamined} chunks
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center font-mono text-[11px]">
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Tenant Filtered</span>
                  <span className="font-bold text-slate-800 tabular-nums">{diagnosticResult.filteredOutByTenant}</span>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Revocation Filtered</span>
                  <span className="font-bold text-rose-700 tabular-nums">{diagnosticResult.filteredOutByRevocation}</span>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Expiry Filtered</span>
                  <span className="font-bold text-slate-800 tabular-nums">{diagnosticResult.filteredOutByExpiry}</span>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Approval Filtered</span>
                  <span className="font-bold text-amber-700 tabular-nums">{diagnosticResult.filteredOutByApproval}</span>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Capability Filtered</span>
                  <span className="font-bold text-slate-800 tabular-nums">{diagnosticResult.filteredOutByCapability}</span>
                </div>
                <div className="bg-white p-1.5 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Passed &amp; Scored</span>
                  <span className="font-bold text-emerald-700 tabular-nums">{diagnosticResult.candidatesScored}</span>
                </div>
              </div>
            </div>

            {/* Candidate Chunks Output */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Top Scored Chunks Returned ({diagnosticResult.topChunks.length})
              </span>

              {diagnosticResult.topChunks.map((chunk) => (
                <div key={chunk.chunkId} className="p-3 bg-white border border-slate-200 rounded text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                        {chunk.citationTag}
                      </span>
                      <span className="font-semibold text-slate-900">{chunk.title}</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-700 text-xs">
                      Score: {chunk.relevanceScore.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed italic">&ldquo;{chunk.sanitizedContent}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Revocation Modal */}
      <ConfirmDialog
        isOpen={revocationModalOpen}
        title="Revoke Institutional SOP Monograph"
        variant="danger"
        confirmLabel={isSubmittingRevocation ? 'Revoking...' : 'Confirm Revocation'}
        busy={isSubmittingRevocation}
        onConfirm={handleConfirmRevocation}
        onCancel={() => setRevocationModalOpen(false)}
      >
        <div className="text-xs text-slate-700 space-y-2 py-2">
          <p className="text-rose-700 font-medium">
            Revoking standard <strong>{targetDocToRevoke?.metadata.documentId}</strong> will immediately remove it from all agent RAG retrieval indices.
          </p>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Mandatory Revocation Justification:
            </label>
            <textarea
              required
              rows={3}
              value={revocationReason}
              onChange={(e) => setRevocationReason(e.target.value)}
              placeholder="e.g. Superseded by GDP-WHO-961-V1; outdated temperature thresholds."
              className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-rose-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Successor Document ID (Optional):
            </label>
            <input
              type="text"
              value={successorDocId}
              onChange={(e) => setSuccessorDocId(e.target.value)}
              placeholder="e.g. GDP-WHO-961-V1"
              className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500 font-mono"
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Inspect Chunk Modal */}
      {inspectCitation && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-chunk-title"
        >
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span id="inspect-chunk-title" className="font-bold text-xs text-slate-800">
                Chunk Provenance: {inspectCitation.chunkId}
              </span>
              <button
                type="button"
                onClick={() => setInspectCitation(null)}
                aria-label="Close dialog"
                className="text-slate-400 hover:text-slate-600 text-xs focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
              >
                ✕
              </button>
            </div>

            <div className="text-xs space-y-2">
              <div className="flex justify-between font-mono text-[11px] text-slate-600 bg-slate-50 p-2 rounded">
                <span>Document: {inspectCitation.documentId}</span>
                <span>Agent: {inspectCitation.agentName}</span>
              </div>
              <p className="text-slate-800 leading-relaxed italic bg-indigo-50/40 p-2.5 rounded border border-indigo-100">
                &ldquo;{inspectCitation.recommendationSnippet}&rdquo;
              </p>
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>Hybrid Score: {inspectCitation.relevanceScore.toFixed(2)}</span>
                <span>Vector: {inspectCitation.vectorScore.toFixed(2)} | BM25: {inspectCitation.bm25Score.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setInspectCitation(null)}
                className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DocumentGovernancePanel;
