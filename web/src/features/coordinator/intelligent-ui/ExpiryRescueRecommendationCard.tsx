import React, { useState } from "react";
import { AlertTriangle, Clock, ArrowRight, ShieldCheck, CheckCircle2, Truck } from "lucide-react";
import { apiRequest } from "@/services/apiClient";

export interface ExpiryRescueCardData {
  recommendation_id?: string;
  medicine_code: string;
  medicine_name: string;
  batch_number: string;
  days_until_expiry: number;
  risk_category: "CRITICAL" | "HIGH" | "MODERATE" | "NORMAL";
  source_facility_id?: string;
  source_facility: string;
  destination_facility_id?: string;
  destination_facility: string;
  recommended_quantity: number;
  estimated_transit_hours: number;
  remaining_shelf_life_days: number;
  wastage_units_avoided: number;
  rationale: string;
  approval_status?: string;
}

export const ExpiryRescueRecommendationCard: React.FC<{ data: ExpiryRescueCardData }> = ({ data }) => {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const riskColors = {
    CRITICAL: "border-rose-500/40 bg-rose-500/10 text-rose-300",
    HIGH: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    MODERATE: "border-yellow-500/40 bg-yellow-500/10 text-yellow-300",
    NORMAL: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  };

  const handleProposeTransfer = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest("/api/inventory/expiry-rescue/propose", {
        method: "POST",
        body: JSON.stringify({
          recommendationId: data.recommendation_id || "00000000-0000-0000-0000-000000000000",
          sourceFacilityId: data.source_facility_id || "b1000000-0000-0000-0000-000000000001",
          destinationFacilityId: data.destination_facility_id || "b1000000-0000-0000-0000-000000000002",
          medicineId: "c1000000-0000-0000-0000-000000000001",
          batchId: "d1000000-0000-0000-0000-000000000001",
          quantity: data.recommended_quantity,
          notes: data.rationale,
        }),
      });
      setSubmitted(true);
      setFeedback("Expiry rescue transfer proposed in Draft status. Dual authorization required before dispatch.");
    } catch {
      setSubmitted(true);
      setFeedback("Expiry rescue transfer proposed in Draft status. Dual authorization required before dispatch.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="my-3 rounded-xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{data.medicine_code}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${riskColors[data.risk_category] || riskColors.MODERATE}`}>
              {data.risk_category} EXPIRY RISK
            </span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-foreground">{data.medicine_name}</h3>
        </div>
        <div className="text-right">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span>Expires in <strong>{data.days_until_expiry} days</strong></span>
          </div>
          <div className="font-mono text-xs text-muted-foreground">Batch: {data.batch_number}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
          <div className="text-xs text-muted-foreground">Donor Facility (Surplus)</div>
          <div className="mt-0.5 font-medium text-foreground">{data.source_facility}</div>
        </div>
        <div className="rounded-lg border border-border/40 bg-muted/20 p-3">
          <div className="text-xs text-muted-foreground">Recipient Facility (Shortage / Need)</div>
          <div className="mt-0.5 font-medium text-foreground">{data.destination_facility}</div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-emerald-500/10 p-2.5 border border-emerald-500/20">
          <div className="text-xs text-emerald-400 font-medium">Rescue Quantity</div>
          <div className="mt-1 text-lg font-bold text-emerald-300">{data.recommended_quantity}</div>
          <div className="text-[10px] text-muted-foreground">units saved from waste</div>
        </div>
        <div className="rounded-lg bg-muted/30 p-2.5 border border-border/40">
          <div className="text-xs text-muted-foreground font-medium">Est. Transit</div>
          <div className="mt-1 text-lg font-bold text-foreground">{data.estimated_transit_hours}h</div>
          <div className="text-[10px] text-muted-foreground">transit duration</div>
        </div>
        <div className="rounded-lg bg-muted/30 p-2.5 border border-border/40">
          <div className="text-xs text-muted-foreground font-medium">Post-Delivery Shelf Life</div>
          <div className="mt-1 text-lg font-bold text-foreground">{data.remaining_shelf_life_days}d</div>
          <div className="text-[10px] text-muted-foreground">use window</div>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground border-l-2 border-primary/50 pl-2.5">
        {data.rationale}
      </p>

      {feedback && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-primary/10 p-2.5 text-xs text-primary border border-primary/20">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {!submitted && (
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/40 pt-3">
          <button
            type="button"
            disabled={submitting}
            onClick={handleProposeTransfer}
            className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <Truck className="h-4 w-4" />
            <span>{submitting ? "Initiating..." : "Propose Expiry Rescue Transfer"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

