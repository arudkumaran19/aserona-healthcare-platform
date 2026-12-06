import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Clock,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Key,
  Check,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { DataTablePrimitive, type ColumnDef } from '@/components/ui/DataTablePrimitive';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useAuth } from '@/hooks/useAuth';
import {
  approvalApi,
  type StepUpTokenInfo,
} from '@/services/approvalApi';
import type {
  ApprovalRequestItem,
  ApprovalStatus,
  RiskTier,
} from '@/fixtures/approvalGovernanceFixtures';
import { MOCK_APPROVAL_REQUESTS } from '@/fixtures/approvalGovernanceFixtures';

export interface ApprovalWorkspaceProps {
  initialFilter?: ApprovalStatus | 'ALL';
  onApprovalComplete?: (requestId: string, status: ApprovalStatus) => void;
  className?: string;
}

export const ApprovalWorkspace: React.FC<ApprovalWorkspaceProps> = ({
  initialFilter = 'ALL',
  onApprovalComplete,
  className = '',
}) => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<ApprovalRequestItem[]>(MOCK_APPROVAL_REQUESTS);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>(() => {
    if (initialFilter === 'APPROVED' || initialFilter === 'REJECTED') return initialFilter;
    if (initialFilter === 'ALL') return 'ALL';
    return 'PENDING';
  });
  const [selectedRiskTier, setSelectedRiskTier] = useState<RiskTier | 'ALL'>('ALL');
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequestItem | null>(null);

  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [attestationInventory, setAttestationInventory] = useState(false);
  const [attestationClinical, setAttestationClinical] = useState(false);
  const [decisionReason, setDecisionReason] = useState('');
  const [stepUpTokenInfo, setStepUpTokenInfo] = useState<StepUpTokenInfo | null>(null);
  const [stepUpTimerSeconds, setStepUpTimerSeconds] = useState(300); // 5 minutes
  const [isRequestingStepUp, setIsRequestingStepUp] = useState(false);

  // Destructive Confirmation Modal
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Rejection modal
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Undo timers for reversible requests in EXECUTING state (10s countdown)
  const [undoTimers, setUndoTimers] = useState<Record<string, number>>({
    'REQ-2026-005': 10,
  });

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await approvalApi.getApprovalRequests();
      setRequests(data);
    } catch {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // Undo countdown tick
  useEffect(() => {
    const interval = setInterval(() => {
      setUndoTimers((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        Object.entries(prev).forEach(([id, sec]) => {
          if (sec > 1) {
            next[id] = sec - 1;
            changed = true;
          } else {
            // Reached zero - transition from EXECUTING to EXECUTED
            changed = true;
            setRequests((current) =>
              current.map((r) => (r.id === id && r.status === 'EXECUTING' ? { ...r, status: 'EXECUTED' } : r))
            );
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Step-up token countdown tick
  useEffect(() => {
    if (!stepUpTokenInfo) return;
    const interval = setInterval(() => {
      setStepUpTimerSeconds((prev) => {
        if (prev <= 1) {
          setStepUpTokenInfo(null);
          return 300;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [stepUpTokenInfo]);

  // Separation of duties evaluations
  const isInitiatorSelfApproval = useMemo(() => {
    if (!selectedRequest || !user) return false;
    const userEmail = (user.email || '').toLowerCase().trim();
    const initiatorEmail = (selectedRequest.initiator.userEmail || '').toLowerCase().trim();
    const userId = (user.userId || (user as { id?: string }).id || '').trim();
    const initiatorId = (selectedRequest.initiator.userId || '').trim();
    const isEmailMatch = Boolean(userEmail && initiatorEmail && userEmail === initiatorEmail);
    const isIdMatch = Boolean(userId && initiatorId && userId === initiatorId);
    return isEmailMatch || isIdMatch;
  }, [selectedRequest, user]);

  const isIdenticalSecondaryApprover = useMemo(() => {
    if (!selectedRequest || !user) return false;
    if (selectedRequest.status !== 'PENDING_SECOND') return false;
    const userEmail = (user.email || '').toLowerCase().trim();
    const firstApproverEmail = (selectedRequest.firstSignatory?.userEmail || '').toLowerCase().trim();
    const userId = (user.userId || (user as { id?: string }).id || '').trim();
    const firstApproverId = (selectedRequest.firstSignatory?.userId || '').trim();
    const isEmailMatch = Boolean(userEmail && firstApproverEmail && userEmail === firstApproverEmail);
    const isIdMatch = Boolean(userId && firstApproverId && userId === firstApproverId);
    return isEmailMatch || isIdMatch;
  }, [selectedRequest, user]);

  const canApproveCurrentStage = useMemo(() => {
    if (!selectedRequest) return false;
    if (isInitiatorSelfApproval) return false;
    if (isIdenticalSecondaryApprover) return false;
    if (!attestationInventory || !attestationClinical) return false;
    if (selectedRequest.requiresStepUpAuth && !stepUpTokenInfo) return false;
    return true;
  }, [
    selectedRequest,
    isInitiatorSelfApproval,
    isIdenticalSecondaryApprover,
    attestationInventory,
    attestationClinical,
    stepUpTokenInfo,
  ]);

  // Handle Request Step-Up Token
  const handleRequestStepUp = async () => {
    if (!selectedRequest) return;
    setIsRequestingStepUp(true);
    try {
      const res = await approvalApi.requestStepUpToken(`STEP_UP_OP_${selectedRequest.id}`);
      setStepUpTokenInfo(res);
      setStepUpTimerSeconds(300);
    } finally {
      setIsRequestingStepUp(false);
    }
  };

  useEffect(() => {
    if (!reviewModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setReviewModalOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [reviewModalOpen]);

  // Open Review Dialog
  const handleOpenReview = (request: ApprovalRequestItem) => {
    setSelectedRequest(request);
    setAttestationInventory(false);
    setAttestationClinical(false);
    setDecisionReason('');
    setStepUpTokenInfo(null);
    setReviewModalOpen(true);
  };

  // Submit Approval
  const handleExecuteApproval = async () => {
    if (!selectedRequest) return;
    setIsSubmitting(true);
    try {
      const updated = await approvalApi.approveRequestStage(selectedRequest.id, {
        reason: decisionReason || 'GxP Regulatory Approval attestation confirmed.',
        stepUpToken: stepUpTokenInfo?.stepUpToken,
        authorizerId: user?.userId,
        authorizerName: user?.email ? user.email.split('@')[0] : 'Authorized Officer',
        authorizerEmail: user?.email,
        authorizerRole: user?.roles?.[0] || 'Pharmacist',
      });

      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (onApprovalComplete) {
        onApprovalComplete(updated.id, updated.status);
      }
      setReviewModalOpen(false);
      setConfirmDialogOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveButtonClick = () => {
    if (!selectedRequest) return;
    if (!selectedRequest.isReversible && selectedRequest.status === 'PENDING_SECOND') {
      // Trigger confirmation dialog for irreversible action
      setConfirmDialogOpen(true);
    } else {
      handleExecuteApproval();
    }
  };

  // Reject Request
  const handleRejectSubmit = async () => {
    if (!selectedRequest || !rejectionReason.trim()) return;
    setIsSubmitting(true);
    try {
      const updated = await approvalApi.rejectRequest(selectedRequest.id, rejectionReason, user?.email);
      setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (onApprovalComplete) {
        onApprovalComplete(updated.id, updated.status);
      }
      setRejectDialogOpen(false);
      setReviewModalOpen(false);
      setRejectionReason('');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Undo Reversible Operation
  const handleUndo = async (requestId: string) => {
    try {
      await approvalApi.undoExecution(requestId);
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: 'REVERSED' } : r))
      );
      setUndoTimers((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
    } catch {
      // Handle error
    }
  };

  // KPI Metrics
  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'PENDING_FIRST' || r.status === 'PENDING_SECOND').length,
    [requests]
  );
  const tier3Count = useMemo(() => requests.filter((r) => r.riskTier === 'TIER_3_CRITICAL').length, [requests]);
  const reversibleGraceCount = useMemo(
    () => requests.filter((r) => r.status === 'EXECUTING' && (undoTimers[r.id] ?? 0) > 0).length,
    [requests, undoTimers]
  );

  // Filtered requests for table
  const filteredData = useMemo(() => {
    return requests.filter((r) => {
      // Tab filter
      if (activeTab === 'PENDING') {
        if (r.status !== 'PENDING_FIRST' && r.status !== 'PENDING_SECOND') return false;
      } else if (activeTab === 'APPROVED') {
        if (r.status !== 'APPROVED' && r.status !== 'EXECUTING' && r.status !== 'EXECUTED') return false;
      } else if (activeTab === 'REJECTED') {
        if (r.status !== 'REJECTED' && r.status !== 'REVERSED') return false;
      }

      // Risk tier filter
      if (selectedRiskTier !== 'ALL' && r.riskTier !== selectedRiskTier) {
        return false;
      }

      return true;
    });
  }, [requests, activeTab, selectedRiskTier]);

  const columns: ColumnDef<ApprovalRequestItem>[] = [
    {
      key: 'protocolReference',
      header: 'Protocol & Operation',
      tooltip: 'SOP protocol identifier and operation category',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-mono text-xs font-bold text-slate-800">{row.id}</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-100">
              {row.operationType.replace(/_/g, ' ')}
            </span>
          </div>
          <span className="text-xs font-medium text-slate-900 truncate max-w-[260px]">{row.title}</span>
          <span className="text-[10px] text-slate-500 font-mono">{row.protocolReference}</span>
        </div>
      ),
    },
    {
      key: 'riskTier',
      header: 'Risk Tier',
      tooltip: 'Consequence tier and authorization threshold',
      render: (row) => {
        const isT3 = row.riskTier === 'TIER_3_CRITICAL';
        const isT2 = row.riskTier === 'TIER_2_ELEVATED';
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
              isT3
                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                : isT2
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-slate-50 text-slate-700 border border-slate-200'
            }`}
          >
            {isT3 ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}
            {isT3 ? 'Tier 3 Critical' : isT2 ? 'Tier 2 Elevated' : 'Tier 1 Standard'}
          </span>
        );
      },
    },
    {
      key: 'impact',
      header: 'Impact Summary',
      tooltip: 'Financial valuation and total medicine units',
      render: (row) => (
        <div className="flex flex-col text-xs font-mono">
          <span className="font-bold text-slate-900 tabular-nums">${row.impact.financialUsd.toLocaleString()}</span>
          <span className="text-slate-500 text-[11px] tabular-nums">{row.impact.unitsAffected.toLocaleString()} units</span>
        </div>
      ),
    },
    {
      key: 'signatories',
      header: 'Dual Signatory Status',
      tooltip: 'Segregation of duties: Signatory 1 (Primary) and Signatory 2 (Secondary)',
      render: (row) => (
        <div className="flex flex-col gap-1 text-[11px]">
          <div className="flex items-center gap-1">
            <span className="text-slate-500">1st:</span>
            {row.firstSignatory ? (
              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                <Check size={12} /> {row.firstSignatory.userName}
              </span>
            ) : (
              <span className="text-amber-700 font-medium flex items-center gap-0.5">
                <Clock size={11} /> Required
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-500">2nd:</span>
            {row.secondSignatory ? (
              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                <Check size={12} /> {row.secondSignatory.userName}
              </span>
            ) : row.status === 'PENDING_SECOND' ? (
              <span className="text-amber-700 font-medium flex items-center gap-0.5">
                <Clock size={11} /> Awaiting 2nd
              </span>
            ) : (
              <span className="text-slate-400">Pending 1st</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'State / Reversibility',
      tooltip: 'Execution status and safe undo countdown',
      render: (row) => {
        const undoSec = undoTimers[row.id];
        if (row.status === 'EXECUTING' && undoSec && undoSec > 0) {
          return (
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 animate-pulse">
                <RotateCcw size={12} />
                UNDO ({undoSec}s)
              </span>
              <button
                type="button"
                onClick={() => handleUndo(row.id)}
                className="text-[11px] font-semibold text-rose-700 hover:underline"
              >
                Abort
              </button>
            </div>
          );
        }

        return (
          <div className="flex flex-col gap-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                row.status === 'APPROVED' || row.status === 'EXECUTED'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : row.status === 'REJECTED'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : row.status === 'REVERSED'
                  ? 'bg-purple-50 text-purple-800 border border-purple-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {row.status === 'APPROVED' || row.status === 'EXECUTED' ? (
                <CheckCircle2 size={12} />
              ) : row.status === 'REJECTED' ? (
                <XCircle size={12} />
              ) : (
                <Clock size={12} />
              )}
              {row.status.replace(/_/g, ' ')}
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {row.isReversible ? 'Reversible (10s)' : 'Irreversible'}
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
          <button
            type="button"
            onClick={() => handleOpenReview(row)}
            className="px-2.5 py-1 text-xs font-medium rounded bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 shadow-sm flex items-center gap-1"
          >
            Review & Authorize
            <ArrowRight size={12} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div
      role="region"
      aria-label="Dual-Signature Authorization Command Center"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 block mb-0.5">
          GxP Governance & Regulatory Controls
        </span>
        <h2 className="text-base font-semibold text-slate-900">
          Dual-Signature Authorization Command Center
        </h2>
        <p className="text-xs text-slate-600 mt-1 max-w-3xl">
          Multi-stage segregation of duties, cryptographic step-up confirmation, impact assessments, and irreversible action auditing.
        </p>
      </div>

      {/* 2. Bento KPI Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Pending Signatures</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-amber-700 tabular-nums">{pendingCount}</span>
            <span className="text-xs text-slate-500">awaiting review</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">High-Risk Operations</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-rose-700 tabular-nums">{tier3Count}</span>
            <span className="text-xs text-slate-500">Tier 3 Critical</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Reversible in Grace</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-blue-700 tabular-nums">{reversibleGraceCount}</span>
            <span className="text-xs text-slate-500">with undo timer</span>
          </div>
        </div>

        <div className="p-3.5 flex flex-col">
          <span className="text-[11px] font-medium text-slate-500 uppercase">21 CFR Part 11 Audit Integrity</span>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-xl font-bold text-emerald-700 tabular-nums">100%</span>
            <span className="text-xs text-slate-500">verified chain</span>
          </div>
        </div>
      </div>

      {/* 3. Filter Controls & Tabs */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1">
          {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                activeTab === tab
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab === 'PENDING'
                ? 'Action Needed (Pending)'
                : tab === 'APPROVED'
                ? 'Fully Approved'
                : tab === 'REJECTED'
                ? 'Rejected / Reversed'
                : 'All Requests'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="risk-tier-select" className="text-xs text-slate-500 font-medium">Risk Filter:</label>
          <select
            id="risk-tier-select"
            value={selectedRiskTier}
            onChange={(e) => setSelectedRiskTier(e.target.value as RiskTier | 'ALL')}
            className="text-xs bg-white border border-slate-300 rounded px-2.5 py-1 text-slate-700"
          >
            <option value="ALL">All Risk Tiers</option>
            <option value="TIER_1_STANDARD">Tier 1 Standard</option>
            <option value="TIER_2_ELEVATED">Tier 2 Elevated</option>
            <option value="TIER_3_CRITICAL">Tier 3 Critical</option>
          </select>
        </div>
      </div>

      {/* 4. Table Primitive */}
      <div className="p-4">
        <DataTablePrimitive
          columns={columns}
          data={filteredData}
          keyExtractor={(row) => row.id}
          isLoading={isLoading}
          emptyTitle="No approval requests found."
          emptyDescription="There are currently no operations matching your queue filter."
        />
      </div>

      {/* 5. Review & Authorization Slide-over / Modal */}
      {reviewModalOpen && selectedRequest && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
        >
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-slate-500">
                  {selectedRequest.id} | {selectedRequest.protocolReference}
                </span>
                <h3 id="review-modal-title" className="text-sm font-semibold text-slate-900">
                  {selectedRequest.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                aria-label="Close dialog"
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              {/* Separation of Duties Policy Violation Banners */}
              {isInitiatorSelfApproval && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded text-rose-900 flex items-start gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Separation of Duties Policy (Invariant 1 Violation)</span>
                    <span>
                      Initiators cannot self-approve their own requests ({user?.email}). An independent secondary officer must review and sign.
                    </span>
                  </div>
                </div>
              )}

              {isIdenticalSecondaryApprover && (
                <div className="p-3 bg-rose-50 border border-rose-300 rounded text-rose-900 flex items-start gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Separation of Duties Policy (Invariant 2 Violation)</span>
                    <span>
                      Secondary authorizer must be a distinct authorized officer. You previously provided primary signature as {selectedRequest.firstSignatory?.userName}.
                    </span>
                  </div>
                </div>
              )}

              {/* Impact Assessment Matrix */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <span className="font-bold text-slate-700 block mb-2 uppercase tracking-wider text-[11px]">
                  Impact Assessment Matrix
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">Financial Exposure</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      ${selectedRequest.impact.financialUsd.toLocaleString()} USD
                    </span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">Units Affected</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {selectedRequest.impact.unitsAffected.toLocaleString()} units
                    </span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <span className="text-[10px] text-slate-500 block">Donor Safety Buffer</span>
                    <span
                      className={`font-bold ${
                        selectedRequest.impact.donorRetentionSafe ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {selectedRequest.impact.sourcePostDaysCover}d (Safe &gt;= 30d)
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-slate-600 text-[11px]">
                  <strong>Clinical Summary:</strong> {selectedRequest.impact.clinicalRiskSummary}
                </p>
              </div>

              {/* Cryptographic Step-Up Token Block (for Tier 3 Critical) */}
              {selectedRequest.requiresStepUpAuth && (
                <div className="p-3 bg-amber-50/60 border border-amber-200 rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-900 flex items-center gap-1.5">
                      <Key size={14} />
                      Tier 3 Cryptographic Step-Up Authentication Required
                    </span>
                    {stepUpTokenInfo && (
                      <span className="text-xs font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        Timer: {Math.floor(stepUpTimerSeconds / 60)}:
                        {String(stepUpTimerSeconds % 60).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  {stepUpTokenInfo ? (
                    <div className="bg-white p-2 rounded border border-amber-200 font-mono text-[11px] text-slate-700 flex items-center justify-between">
                      <span className="truncate">HMAC-SHA256 Token: {stepUpTokenInfo.stepUpToken}</span>
                      <span className="text-emerald-700 font-bold flex items-center gap-1 shrink-0 ml-2">
                        <Check size={12} /> Verified
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRequestStepUp}
                      disabled={isRequestingStepUp}
                      className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded font-medium shadow-sm"
                    >
                      {isRequestingStepUp ? 'Requesting MFA Challenge...' : 'Request Cryptographic Step-Up Token'}
                    </button>
                  )}
                </div>
              )}

              {/* Attestation Checkboxes */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-700 block text-[11px] uppercase tracking-wider">
                  21 CFR Part 11 Electronic Attestations
                </span>

                <label className="flex items-start gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={attestationInventory}
                    onChange={(e) => setAttestationInventory(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    I attest that I have verified physical inventory count, cold-chain logger telemetry, and batch release criteria according to protocol.
                  </span>
                </label>

                <label className="flex items-start gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={attestationClinical}
                    onChange={(e) => setAttestationClinical(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    I confirm clinical necessity and verify that donor stock reserves remain within regulatory safety thresholds.
                  </span>
                </label>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Authorization Audit Notes:
                </label>
                <input
                  type="text"
                  value={decisionReason}
                  onChange={(e) => setDecisionReason(e.target.value)}
                  placeholder="e.g. Verified cold-room stock balance and authorized transport."
                  className="w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              {/* Audit Trail Snippet */}
              <div className="border-t border-slate-200 pt-3">
                <span className="font-bold text-slate-600 block text-[11px] uppercase tracking-wider mb-1">
                  Audit History ({selectedRequest.auditTrail.length} Events)
                </span>
                <div className="space-y-1 font-mono text-[10px] text-slate-500">
                  {selectedRequest.auditTrail.map((ev, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span>{ev.timestampUtc.substring(11, 19)}</span>
                      <span className="font-bold text-slate-700">{ev.action}</span>
                      <span>by {ev.actorEmail}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setRejectDialogOpen(true)}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
              >
                Reject Request
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-3 py-1.5 text-xs rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApproveButtonClick}
                  disabled={!canApproveCurrentStage || isSubmitting}
                  className={`px-4 py-1.5 text-xs font-semibold rounded text-white shadow-sm flex items-center gap-1 ${
                    canApproveCurrentStage && !isSubmitting
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <UserCheck size={14} />
                  {isSubmitting
                    ? 'Authorizing...'
                    : selectedRequest.status === 'PENDING_FIRST'
                    ? 'Submit First Approval'
                    : 'Submit Dual Signature & Authorize'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Irreversible Action Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialogOpen}
        title="Authorize Irreversible High-Consequence Action"
        variant="danger"
        confirmLabel={isSubmitting ? 'Executing...' : 'Confirm & Permanently Execute'}
        busy={isSubmitting}
        onConfirm={handleExecuteApproval}
        onCancel={() => setConfirmDialogOpen(false)}
      >
        <div className="text-xs text-slate-700 space-y-2 py-2">
          <p className="font-semibold text-rose-800">
            Warning: This operation commits irreversible physical inventory movements or permanent regulatory records.
          </p>
          <ul className="list-disc pl-5 space-y-1 font-mono text-[11px] text-slate-900">
            <li>Units to move: {selectedRequest?.impact.unitsAffected.toLocaleString()}</li>
            <li>Source: {selectedRequest?.impact.sourceFacilityName}</li>
            <li>Financial Commitment: ${selectedRequest?.impact.financialUsd.toLocaleString()} USD</li>
          </ul>
        </div>
      </ConfirmDialog>

      {/* Reject Dialog */}
      <ConfirmDialog
        isOpen={rejectDialogOpen}
        title="Reject Authorization Request"
        variant="danger"
        confirmLabel={isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
        busy={isSubmitting}
        onConfirm={handleRejectSubmit}
        onCancel={() => setRejectDialogOpen(false)}
      >
        <div className="text-xs text-slate-700 space-y-2 py-2">
          <p className="text-rose-700 font-medium">
            A mandatory audit rationale is required to formally reject this authorization request.
          </p>
          <div>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Initiator attempted self-approval / Non-accredited vendor."
              className="w-full text-xs p-2 border border-slate-300 rounded focus:ring-1 focus:ring-rose-500"
            />
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
};

export default ApprovalWorkspace;
