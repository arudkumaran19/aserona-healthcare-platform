import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  FileText,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Hash,
  Activity,
  Layers,
  Scale,
  Lock,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import type {
  GovernedRagCitation,
  TelemetryEvidence,
  ConfidenceIntervalMetric,
  HardConstraintCheck,
  ProposedConsequentialAction,
  GovernanceApprovalDetails,
} from '@/fixtures/agentActivityFixtures';
import { MOCK_RAG_CITATIONS } from '@/fixtures/agentActivityFixtures';

export interface RecommendationEvidencePanelProps {
  recommendationTitle: string;
  recommendationSummary: string;
  strategyType: 'REDISTRIBUTION' | 'EMERGENCY_PO' | 'COMBINED_DUAL_SOURCE' | 'LOCAL_STOCKPILE_SALVAGE';
  urgencyLevel?: 'ROUTINE' | 'ELEVATED' | 'CRITICAL';

  ragCitations?: GovernedRagCitation[];
  telemetryEvidence?: TelemetryEvidence[];

  evidenceConfidencePct?: number;
  dataQualityPct?: number;
  crossAgentAgreementPct?: number;
  confidenceBand?: 'HIGH' | 'MODERATE' | 'LOW';
  confidenceIntervals?: ConfidenceIntervalMetric[];
  hardConstraints?: HardConstraintCheck[];

  proposedAction?: ProposedConsequentialAction;
  approval?: GovernanceApprovalDetails;

  onApprove?: (idempotencyKey: string, notes?: string) => Promise<void> | void;
  onReject?: (idempotencyKey: string, reason: string) => Promise<void> | void;
  onRequestClarification?: () => void;
  className?: string;
}

export const RecommendationEvidencePanel: React.FC<RecommendationEvidencePanelProps> = ({
  recommendationTitle,
  recommendationSummary,
  strategyType,
  urgencyLevel = 'ELEVATED',

  ragCitations = MOCK_RAG_CITATIONS,
  telemetryEvidence = [],

  evidenceConfidencePct = 94,
  dataQualityPct = 98,
  crossAgentAgreementPct = 91,
  confidenceBand = 'HIGH',
  confidenceIntervals = [
    {
      metricName: 'Refrigerated Transit Arrival Duration',
      pointEstimate: 5.5,
      lowerBound: 4.8,
      upperBound: 6.2,
      confidenceLevel: 0.95,
      unit: 'hours',
    },
    {
      metricName: 'Post-Transfer Donor Retained Stock Horizon',
      pointEstimate: 34.5,
      lowerBound: 31.0,
      upperBound: 38.0,
      confidenceLevel: 0.9,
      unit: 'days',
    },
  ],
  hardConstraints = [
    {
      constraintName: 'Donor Retention Safety Buffer >= 30 Days',
      threshold: '>= 30.0 days',
      observed: '34.5 days',
      passed: true,
      rationale: 'Kandy General Hospital retains sufficient inventory to absorb local demand spikes.',
    },
    {
      constraintName: 'Cold-Chain Ambient Transit Duration <= 8.0 Hours',
      threshold: '<= 8.0 hours',
      observed: '5.5 hours',
      passed: true,
      rationale: 'Active refrigerated vehicle corridor along A1 Highway verifies temperature hold.',
    },
  ],

  proposedAction = {
    actionType: 'INTER_FACILITY_TRANSFER',
    idempotencyKey: 'idem-transfer-col-knd-amox-2026',
    targetEntityId: 'fac-colombo-central',
    targetEntityName: 'Colombo Central Hospital',
    quantity: 2400,
    financialImpactLkr: 720000,
    carbonImpactKgCo2e: 18.4,
    isReversible: false,
    parameters: {
      source_depot_id: 'fac-kandy-gen',
      destination_facility_id: 'fac-colombo-central',
      item_code: 'AMX-250-SUSP',
    },
  },
  approval = {
    approvalTier: 'Tier 2: Pharmacist-in-Charge',
    status: 'PENDING',
    requiresDualSignature: false,
    triggerReason: 'High-volume inter-depot stock movement (>1,000 units).',
  },

  onApprove,
  onReject,
  onRequestClarification,
  className = '',
}) => {
  const [expandedChunkId, setExpandedChunkId] = useState<string | null>(ragCitations[0]?.chunkId || null);
  const [isConfirmingApproval, setIsConfirmingApproval] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApproveConfirm = async () => {
    if (!onApprove || !proposedAction) return;
    setIsSubmitting(true);
    try {
      await onApprove(proposedAction.idempotencyKey, approvalNotes);
      setIsConfirmingApproval(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRejectSubmit = async () => {
    if (!onReject || !proposedAction || !rejectionReason.trim()) return;
    setIsSubmitting(true);
    try {
      await onReject(proposedAction.idempotencyKey, rejectionReason);
      setIsRejecting(false);
      setRejectionReason('');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Recommendation & Evidence Provenance Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header & Strategy Directive */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
              STRATEGY: {strategyType.replace(/_/g, ' ')}
            </span>
            <span
              className={`px-2 py-0.5 text-xs font-semibold rounded flex items-center gap-1 ${
                urgencyLevel === 'CRITICAL'
                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                  : urgencyLevel === 'ELEVATED'
                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
              }`}
            >
              <AlertTriangle size={12} />
              {urgencyLevel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Confidence Band:</span>
            <span className="px-2 py-0.5 text-xs font-bold rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
              {confidenceBand} CONFIDENCE ({evidenceConfidencePct}%)
            </span>
          </div>
        </div>

        <h3 className="text-base font-semibold text-slate-900">{recommendationTitle}</h3>
        <p className="text-xs text-slate-700 leading-relaxed">{recommendationSummary}</p>
      </div>

      <div className="p-4 flex flex-col gap-6">
        {/* 2. Governed Institutional RAG Citation Explorer */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <FileText size={16} className="text-indigo-600" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Governed Institutional RAG Provenance ({ragCitations.length} Citations)
              </h4>
            </div>
            <span className="text-[11px] text-slate-500">PGVector & BM25 Balanced Rank Fusion</span>
          </div>

          <div className="space-y-2">
            {ragCitations.map((citation) => {
              const isExpanded = expandedChunkId === citation.chunkId;
              return (
                <div
                  key={citation.chunkId}
                  className="border border-slate-200 rounded-md bg-white overflow-hidden transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedChunkId(isExpanded ? null : citation.chunkId)}
                    className="w-full p-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                          {citation.citationTag}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 truncate">{citation.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{citation.citation}</span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <ShieldCheck size={13} />
                        <span>{Math.round(citation.relevanceScore * 100)}% Match</span>
                      </div>
                      {isExpanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-3 bg-slate-50 border-t border-slate-200 text-xs flex flex-col gap-2">
                      <div className="bg-white p-2.5 rounded border border-slate-200 text-slate-800 italic leading-relaxed">
                        &ldquo;{citation.sanitizedExcerpt}&rdquo;
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 flex-wrap gap-2">
                        <div className="flex items-center gap-1 font-mono">
                          <Hash size={12} className="text-slate-400" />
                          <span>SHA-256: {citation.rawHashSha256?.substring(0, 16)}...</span>
                        </div>
                        <span>Jurisdiction: {citation.jurisdiction} | Effective: {citation.effectiveDate}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Multi-Dimensional Confidence & Uncertainty Intervals */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Quality & Agreement Metrics */}
          <div className="p-3 border border-slate-200 rounded-md bg-slate-50/50 flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <Activity size={15} className="text-slate-700" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Telemetry Reliability & Corroboration
              </h4>
            </div>

            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Evidence Confidence</span>
                  <span className="font-semibold text-slate-900">{evidenceConfidencePct}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5">
                  <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${evidenceConfidencePct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Data Freshness & Completeness</span>
                  <span className="font-semibold text-slate-900">{dataQualityPct}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5">
                  <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: `${dataQualityPct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Cross-Specialist Agent Corroboration</span>
                  <span className="font-semibold text-slate-900">{crossAgentAgreementPct}%</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5">
                  <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${crossAgentAgreementPct}%` }} />
                </div>
              </div>
            </div>

            {telemetryEvidence.length > 0 && (
              <div className="pt-2 border-t border-slate-200 text-xs">
                <span className="font-medium text-slate-600">Attached Telemetry Feeds:</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {telemetryEvidence.map((te) => (
                    <span key={te.evidenceId} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700 font-mono">
                      {te.label}: {te.measuredValue}{te.unit ? ` ${te.unit}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Uncertainty Bounds Table */}
          <div className="p-3 border border-slate-200 rounded-md bg-slate-50/50 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <Layers size={15} className="text-slate-700" />
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Uncertainty Intervals (Confidence Bounds)
              </h4>
            </div>

            <div className="space-y-2 mt-1">
              {confidenceIntervals.map((ci) => (
                <div key={ci.metricName} className="p-2 bg-white rounded border border-slate-200 text-xs flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">{ci.metricName}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {Math.round(ci.confidenceLevel * 100)}% CI
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 font-mono">
                    <span className="text-sm font-bold text-slate-900">
                      {ci.pointEstimate} {ci.unit}
                    </span>
                    <span className="text-xs text-slate-500">
                      [{ci.lowerBound} – {ci.upperBound} {ci.unit}]
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Hard Regulatory Constraint Evaluations */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <Scale size={16} className="text-indigo-600" />
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Hard Regulatory Constraint Verification ({hardConstraints.length} Rules)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {hardConstraints.map((chk) => (
              <div
                key={chk.constraintName}
                className={`p-3 rounded border text-xs flex flex-col gap-1 ${
                  chk.passed ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/50 border-rose-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-slate-900">{chk.constraintName}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      chk.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {chk.passed ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {chk.passed ? 'PASSED' : 'VIOLATED'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono">
                  <span>Threshold: {chk.threshold}</span>
                  <span>Observed: {chk.observed}</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-normal mt-0.5">{chk.rationale}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Proposed Consequential Action & Approval Gate */}
        {proposedAction && (
          <div className="p-4 border-2 border-indigo-200 rounded-lg bg-indigo-50/30 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Lock size={16} className="text-indigo-700" />
                <h4 className="text-xs font-bold text-indigo-950 uppercase tracking-wider">
                  Proposed Consequential Action Gate
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                  Key: {proposedAction.idempotencyKey}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    proposedAction.isReversible
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-rose-100 text-rose-800 border border-rose-200'
                  }`}
                >
                  {proposedAction.isReversible ? 'REVERSIBLE' : 'IRREVERSIBLE'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-white p-2 rounded border border-indigo-100">
                <span className="text-[10px] text-slate-500 block">Action Type</span>
                <span className="font-semibold text-slate-900">{proposedAction.actionType.replace(/_/g, ' ')}</span>
              </div>
              <div className="bg-white p-2 rounded border border-indigo-100">
                <span className="text-[10px] text-slate-500 block">Target Entity</span>
                <span className="font-semibold text-slate-900 truncate block">{proposedAction.targetEntityName}</span>
              </div>
              <div className="bg-white p-2 rounded border border-indigo-100">
                <span className="text-[10px] text-slate-500 block">Volume</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {proposedAction.quantity?.toLocaleString() || '—'} units
                </span>
              </div>
              <div className="bg-white p-2 rounded border border-indigo-100">
                <span className="text-[10px] text-slate-500 block">Required Tier</span>
                <span className="font-semibold text-indigo-900">{approval.approvalTier}</span>
              </div>
            </div>

            {/* Approval Interactive Actions */}
            <div className="pt-2 border-t border-indigo-100 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-indigo-600" />
                <span>{approval.triggerReason}</span>
              </div>

              <div className="flex items-center gap-2">
                {onRequestClarification && (
                  <button
                    type="button"
                    onClick={onRequestClarification}
                    className="px-3 py-1.5 text-xs font-semibold rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 flex items-center gap-1"
                  >
                    <HelpCircle size={13} />
                    Clarification
                  </button>
                )}
                {onReject && (
                  <button
                    type="button"
                    onClick={() => setIsRejecting(true)}
                    className="px-3 py-1.5 text-xs font-semibold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                  >
                    Reject Proposal
                  </button>
                )}
                {onApprove && (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingApproval(true)}
                    className="px-4 py-1.5 text-xs font-semibold rounded bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1"
                  >
                    <CheckCircle2 size={13} />
                    Approve Recommendation
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Irreversible / High-Consequence Execution */}
      <ConfirmDialog
        isOpen={isConfirmingApproval}
        title="Authorize Consequential Operation"
        variant="primary"
        confirmLabel={isSubmitting ? 'Authorizing...' : 'Confirm & Execute'}
        busy={isSubmitting}
        onConfirm={handleApproveConfirm}
        onCancel={() => setIsConfirmingApproval(false)}
      >
        <div className="text-xs text-slate-700 space-y-2 py-2">
          <p>
            You are about to authorize an operational recommendation that will initiate live inventory reallocation:
          </p>
          <ul className="list-disc pl-5 space-y-1 font-mono text-[11px] text-slate-900">
            <li>Action: {proposedAction?.actionType}</li>
            <li>Target: {proposedAction?.targetEntityName}</li>
            <li>Units: {proposedAction?.quantity?.toLocaleString()}</li>
            <li>Idempotency Key: {proposedAction?.idempotencyKey}</li>
          </ul>
          <div className="mt-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              GxP Authorization Notes (Optional):
            </label>
            <input
              type="text"
              value={approvalNotes}
              onChange={(e) => setApprovalNotes(e.target.value)}
              placeholder="e.g. Verified cold-room stock balance."
              className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </ConfirmDialog>

      {/* Rejection Dialog */}
      <ConfirmDialog
        isOpen={isRejecting}
        title="Reject Proposed Recommendation"
        variant="danger"
        confirmLabel={isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
        busy={isSubmitting}
        onConfirm={handleRejectSubmit}
        onCancel={() => setIsRejecting(false)}
      >
        <div className="text-xs text-slate-700 space-y-2 py-2">
          <p className="text-rose-700 font-medium">
            Please record a mandatory regulatory or clinical reason for rejecting this proposal.
          </p>
          <div>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Donor facility buffer falls below clinical risk tolerance."
              className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
};

export default RecommendationEvidencePanel;
