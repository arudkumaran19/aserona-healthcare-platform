import React, { useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  CheckCircle2,
  XCircle,
  FileCheck,
  AlertTriangle,
  ArrowRight,
  Clock,
} from "lucide-react";
import { DualSignatureModal as BaseDualSignatureModal, type DualSignatureData } from "../DualSignatureModal";
import { workflowApi } from "@/services/workflowApi";

export interface DualSignatureCardData {
  action_type: string;
  proposal_id?: string;
  medicine_name: string;
  quantity: number;
  unit: string;
  source_facility?: string;
  destination_facility?: string;
  supplier_name?: string;
  estimated_cost?: number;
  required_roles?: string[];
  primary_role?: string;
  secondary_role?: string;
  status: "PENDING" | "PRIMARY_SIGNED" | "APPROVED" | "REJECTED";
  notes?: string;
  workflow_id?: string;
  approval_id?: string;
}

interface DualSignatureCardProps {
  data: DualSignatureCardData;
  onSubmitted?: () => void;
  onQuickAction?: (promptText: string) => void;
  className?: string;
}

export function DualSignatureModalCard({
  data,
  onSubmitted,
  onQuickAction,
  className = "",
}: DualSignatureCardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [localStatus, setLocalStatus] = useState<DualSignatureCardData["status"]>(data.status || "PENDING");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isApproved = localStatus === "APPROVED";
  const isRejected = localStatus === "REJECTED";

  const handleConfirmSignature = async (sigData: DualSignatureData) => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      if (data.workflow_id && data.approval_id) {
        await workflowApi.submitApproval(data.workflow_id, data.approval_id, {
          decision: "Approved",
          comments: `Dual-Signature Approved: Primary: ${sigData.primarySignatory.name} (${sigData.primarySignatory.role}), Secondary: ${sigData.secondarySignatory.name} (${sigData.secondarySignatory.role}). Protocol: ${sigData.protocolReference}`,
        });
      }
      setLocalStatus("APPROVED");
      setModalOpen(false);
      onSubmitted?.();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to submit dual signature approval.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm text-xs my-2 ${className}`}
      data-testid="dual-signature-modal-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-amber-200/60 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-amber-100 text-amber-800">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-slate-800 text-[13px]">
              Dual-Signature Human Governance Required
            </span>
            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800">
              Separation of Duties Enforced
            </span>
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            isApproved
              ? "bg-emerald-100 text-emerald-800"
              : isRejected
              ? "bg-rose-100 text-rose-800"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          {localStatus}
        </span>
      </div>

      {/* Proposal Summary */}
      <div className="my-3 space-y-1.5 bg-white p-3 rounded-lg border border-slate-200 text-[11px]">
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium">Action Category:</span>
          <span className="font-semibold text-slate-800">{data.action_type}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium">Catalogue Item:</span>
          <span className="font-semibold text-slate-800">{data.medicine_name}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-500 font-medium">Authorized Volume:</span>
          <span className="font-semibold text-teal-700">
            {data.quantity.toLocaleString()} {data.unit}
          </span>
        </div>
        {data.source_facility && (
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Source / Donor Facility:</span>
            <span className="text-slate-700">{data.source_facility}</span>
          </div>
        )}
        {data.destination_facility && (
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Destination Facility:</span>
            <span className="text-slate-700">{data.destination_facility}</span>
          </div>
        )}
        {data.supplier_name && (
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Verified Supplier:</span>
            <span className="text-slate-700">{data.supplier_name}</span>
          </div>
        )}
        {data.estimated_cost !== undefined && data.estimated_cost !== null && (
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Total Estimated Value:</span>
            <span className="font-semibold text-slate-900">${data.estimated_cost.toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* Governance Notice */}
      <div className="flex items-start gap-2 text-amber-900 bg-amber-100/70 p-2.5 rounded-lg text-[11px] mb-3">
        <Users className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block">Separation of Duties Protocol:</span>
          <span>
            This consequential healthcare supply action cannot be executed autonomously by the AI Coordinator.
            Requires concurrent authorization by <strong>{data.primary_role || "Facility Manager"}</strong> and an independent <strong>{data.secondary_role || "Pharmacist"}</strong>.
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded text-[11px] mb-3">
          {errorMsg}
        </div>
      )}

      {/* Action CTA */}
      <div className="flex items-center justify-between pt-1">
        <div className="text-[11px] text-slate-500 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>Awaiting dual human sign-off</span>
        </div>

        {!isApproved && !isRejected ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <FileCheck className="w-3.5 h-3.5" />
            Open Dual-Signature Portal
          </button>
        ) : isApproved ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
            <CheckCircle2 className="w-4 h-4" />
            Signatures Verified & Logged
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold text-[11px]">
            <XCircle className="w-4 h-4" />
            Proposal Rejected
          </span>
        )}
      </div>

      {/* Modal Dialog */}
      <BaseDualSignatureModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleConfirmSignature}
        proposalDetails={{
          medicineName: data.medicine_name,
          sourceFacility: data.source_facility,
          destinationFacility: data.destination_facility,
          quantity: data.quantity,
          estimatedCost: data.estimated_cost,
          riskTier: "CRITICAL_GOVERNANCE",
        }}
      />
    </div>
  );
}

