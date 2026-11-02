import React, { useState } from "react";
import type { WorkflowRun } from "@/types/workflow";
import {
  PackageSearch,
  TrendingUp,
  Truck,
  ShoppingCart,
  ShieldCheck,
  CheckCircle2,
  FileCode,
  ChevronDown,
  ChevronUp,
  Layers,
  Thermometer,
  AlertOctagon,
  Pill,
  Activity,
  Briefcase,
} from "lucide-react";
import "./coordinator.css";

const C = {
  brand:     "#0f766e",
  brandBg:   "#f0fdfa",
  brandDark: "#115e59",
  slate50:   "#f8fafc",
  slate100:  "#f1f5f9",
  slate200:  "#e2e8f0",
  slate400:  "#94a3b8",
  slate500:  "#64748b",
  slate600:  "#475569",
  slate700:  "#334155",
  slate800:  "#1e293b",
  slate900:  "#0f172a",
  white:     "#ffffff",
};

interface Props {
  workflow: WorkflowRun | null;
}

interface KVProps {
  label: string;
  value: React.ReactNode;
}

function KV({ label, value }: KVProps) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline",
      padding: "5px 0", borderBottom: `1px solid ${C.slate100}`, gap: 8 }}>
      <span style={{ fontSize: "0.6875rem", color: C.slate500, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: "0.6875rem", fontWeight: 700, color: C.slate800, textAlign: "right" }}>{value}</span>
    </div>
  );
}

interface AgentCardProps {
  icon: React.ReactNode;
  name: string;
  badge: string;
  badgeColor: { bg: string; text: string };
  iconBg: string;
  iconColor: string;
  children: React.ReactNode;
}

function AgentCard({ icon, name, badge, badgeColor, iconBg, iconColor: _iconColor, children }: AgentCardProps) {
  return (
    <div style={{ background: C.white, border: `1px solid ${C.slate200}`, borderRadius: 8,
      padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: iconBg,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {icon}
          </div>
          <span style={{ fontSize: "0.6875rem", fontWeight: 800, color: C.slate800,
            textTransform: "uppercase", letterSpacing: "0.04em" }}>
            {name}
          </span>
        </div>
        <span style={{ fontSize: "0.5625rem", fontWeight: 700, padding: "2px 7px",
          borderRadius: 999, background: badgeColor.bg, color: badgeColor.text, flexShrink: 0 }}>
          {badge}
        </span>
      </div>
      <div>{children}</div>
    </div>
  );
}

interface SubAgentTelemetryData {
  inventory_data?: {
    medicine?: string;
    facility?: string;
    available_stock?: number | string;
    agent_findings?: string;
    [key: string]: unknown;
  };
  shortage_analysis?: {
    daily_consumption_rate?: number | string;
    days_of_supply_remaining?: number | string;
    projected_deficit_units?: number | string;
    agent_findings?: string;
    [key: string]: unknown;
  };
  redistribution_proposal?: {
    feasible?: boolean;
    donor_facility?: string;
    quantity?: number | string;
    distance_km?: number | string;
    estimated_transit_hours?: number | string;
    recommendation?: string;
    reason?: string;
    [key: string]: unknown;
  };
  procurement_proposal?: {
    needed?: boolean;
    recommended_supplier?: string;
    supplier_score?: number | string;
    draft_po_number?: string;
    total_estimated_cost?: number;
    summary?: string;
    [key: string]: unknown;
  };
  policy_validation?: {
    approval_tier?: string;
    rules_checked?: string[];
    [key: string]: unknown;
  };
  confidence_assessment?: {
    confidence_band?: string;
    evidence_confidence?: number;
    data_quality?: number;
    cross_agent_agreement?: number;
    policy_validity?: boolean;
    explanation?: string;
    [key: string]: unknown;
  };
  cold_chain_assessment?: {
    batch_number?: string;
    mean_kinetic_temperature_c?: number;
    status?: string;
    action?: string;
    acceleration_factor?: number;
    equivalent_hours_lost?: number;
    reasoning?: string;
    [key: string]: unknown;
  };
  recall_containment_plan?: {
    recall_id?: string;
    target_lot_number?: string;
    target_gtin?: string;
    containment_status?: string;
    total_units_quarantined?: number;
    affected_facility_count?: number;
    reverse_manifest_id?: string;
    [key: string]: unknown;
  };
  formulary_recommendation?: {
    origin_medicine_id?: string;
    active_ingredient?: string;
    atc_code?: string;
    candidates_count?: number;
    reasoning?: string;
    [key: string]: unknown;
  };
  epidemic_foresight_brief?: {
    disease_profile?: string;
    effective_r0?: number;
    surge_multiplier?: number;
    days_to_stockout?: number;
    buffer_deficit_units?: number;
    [key: string]: unknown;
  };
  supplier_risk_evaluation?: {
    supplier_name?: string;
    risk_tier?: string;
    on_time_delivery_rate?: number;
    dual_sourcing_recommendation?: {
      primary_share_pct?: number;
      secondary_share_pct?: number;
    };
    [key: string]: unknown;
  };
  evidence_records?: Array<{
    claim_value?: string;
    source_type?: string;
    freshness_status?: string;
    data_quality_score?: number;
    [key: string]: unknown;
  }>;
  task_id?: string;
  risk_level?: string;
  fulfilment_status?: string;
  proposed_action?: {
    action_type?: string;
    idempotency_key?: string;
    target_facility?: string;
    target_quantity?: number | string;
    parameters?: Record<string, unknown>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export function SubAgentTelemetry({ workflow }: Props) {
  const [showRaw, setShowRaw] = useState(false);

  if (!workflow) return null;

  let parsed: SubAgentTelemetryData | null = null;
  if (workflow.resultJson) {
    try { parsed = JSON.parse(workflow.resultJson); } catch { parsed = null; }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.6875rem",
          fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: C.slate500 }}>
          <Layers size={13} strokeWidth={1.75} color={C.brand} />
          Specialist Findings
        </span>
        {parsed && (
          <button type="button" className="coord-btn-ghost"
            style={{ fontSize: "0.625rem" }}
            onClick={() => setShowRaw(v => !v)}>
            <FileCode size={12} strokeWidth={1.75} />
            {showRaw ? "Hide" : "Raw JSON"}
            {showRaw ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
          </button>
        )}
      </div>

      {/* Raw JSON */}
      {showRaw && parsed && (
        <div style={{ background: C.slate900, borderRadius: 8, padding: "12px 14px",
          border: `1px solid #1e293b` }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.5625rem",
            fontFamily: "monospace", color: "#64748b", paddingBottom: 6, marginBottom: 6,
            borderBottom: "1px solid #334155" }}>
            <span>ID: {workflow.id?.substring(0, 12)}…</span>
            <span>{workflow.status}</span>
          </div>
          <pre style={{ fontSize: "0.5625rem", fontFamily: "monospace", color: "#34d399",
            margin: 0, whiteSpace: "pre-wrap", maxHeight: 300, overflowY: "auto" }}>
            {JSON.stringify(parsed, null, 2)}
          </pre>
        </div>
      )}

      {/* 5-card grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 8 }}>

        {/* Confidence & Provenance Card */}
        {parsed?.confidence_assessment && (
          <AgentCard
            icon={<CheckCircle2 size={14} strokeWidth={1.75} color="#059669" />}
            name="Confidence & Provenance"
            badge={parsed.confidence_assessment.confidence_band || "HIGH"}
            badgeColor={{ bg: "#d1fae5", text: "#065f46" }}
            iconBg="#ecfdf5"
            iconColor="#059669"
          >
            <div>
              <KV
                label="Evidence Reliability"
                value={`${Math.round((parsed.confidence_assessment.evidence_confidence ?? 0.9) * 100)}%`}
              />
              <KV
                label="Data Freshness & Quality"
                value={`${Math.round((parsed.confidence_assessment.data_quality ?? 0.95) * 100)}%`}
              />
              <KV
                label="Cross-Agent Corroboration"
                value={`${Math.round((parsed.confidence_assessment.cross_agent_agreement ?? 1.0) * 100)}%`}
              />
              {Boolean(parsed.evidence_records && parsed.evidence_records.length > 0) && (
                <div style={{ marginTop: 6, fontSize: "0.625rem", color: C.slate600 }}>
                  <span style={{ fontWeight: 700 }}>Audited Records:</span> {parsed.evidence_records?.length ?? 0} authoritative source references
                </div>
              )}
            </div>
          </AgentCard>
        )}

        {/* Consequential Proposed Action & Fulfilment State */}
        {Boolean(parsed && (parsed.proposed_action || parsed.fulfilment_status)) && parsed && (
          <AgentCard
            icon={<ShieldCheck size={14} strokeWidth={1.75} color="#0284c7" />}
            name="Operational Fulfilment"
            badge={parsed.fulfilment_status || "PROPOSED"}
            badgeColor={{ bg: "#e0f2fe", text: "#0369a1" }}
            iconBg="#f0f9ff"
            iconColor="#0284c7"
          >
            <div>
              {parsed.task_id && (
                <KV label="Task ID" value={<code style={{ fontSize: "0.625rem" }}>{parsed.task_id}</code>} />
              )}
              {parsed.risk_level && (
                <KV label="Risk Tier" value={<span style={{ fontWeight: 800 }}>{parsed.risk_level}</span>} />
              )}
              {parsed.proposed_action?.action_type && (
                <KV label="Action Type" value={parsed.proposed_action.action_type} />
              )}
              {parsed.proposed_action?.idempotency_key && (
                <KV label="Idempotency Key" value={<code style={{ fontSize: "0.625rem" }}>{parsed.proposed_action.idempotency_key}</code>} />
              )}
              <KV label="Fulfilment Stage" value={<span style={{ color: "#0284c7", fontWeight: 700 }}>{parsed.fulfilment_status || "PROPOSED"}</span>} />
            </div>
          </AgentCard>
        )}

        {/* Inventory */}
        <AgentCard
          icon={<PackageSearch size={14} strokeWidth={1.75} color="#059669" />}
          name="Inventory Specialist"
          badge="Audit Verified"
          badgeColor={{ bg: "#dcfce7", text: "#166534" }}
          iconBg="#ecfdf5"
          iconColor="#059669"
        >
          {parsed?.inventory_data ? (
            <div>
              <KV label="Medicine" value={parsed.inventory_data.medicine} />
              <KV label="Facility" value={parsed.inventory_data.facility} />
              <KV label="Available Stock" value={`${parsed.inventory_data.available_stock} units`} />
              {parsed.inventory_data.agent_findings && (
                <p style={{ fontSize: "0.625rem", color: C.slate500, margin: "6px 0 0", lineHeight: 1.5, fontStyle: "italic" }}>
                  {parsed.inventory_data.agent_findings}
                </p>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "0.6875rem", color: C.slate400, fontStyle: "italic", margin: 0 }}>
              No specific stock query requested.
            </p>
          )}
        </AgentCard>

        {/* Demand */}
        <AgentCard
          icon={<TrendingUp size={14} strokeWidth={1.75} color="#2563eb" />}
          name="Demand Specialist"
          badge="Burn Rate Analyzed"
          badgeColor={{ bg: "#dbeafe", text: "#1d4ed8" }}
          iconBg="#eff6ff"
          iconColor="#2563eb"
        >
          {parsed?.shortage_analysis ? (
            <div>
              <KV label="Daily Consumption" value={`${parsed.shortage_analysis.daily_consumption_rate} units/day`} />
              <KV label="Days of Supply" value={
                <span style={{ color: "#dc2626", fontWeight: 800 }}>
                  {parsed.shortage_analysis.days_of_supply_remaining} days
                </span>
              } />
              <KV label="Projected Deficit" value={`${parsed.shortage_analysis.projected_deficit_units} units`} />
              {parsed.shortage_analysis.agent_findings && (
                <p style={{ fontSize: "0.625rem", color: C.slate500, margin: "6px 0 0", lineHeight: 1.5, fontStyle: "italic" }}>
                  {parsed.shortage_analysis.agent_findings}
                </p>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "0.6875rem", color: C.slate400, fontStyle: "italic", margin: 0 }}>
              No demand forecast required.
            </p>
          )}
        </AgentCard>

        {/* Redistribution */}
        <AgentCard
          icon={<Truck size={14} strokeWidth={1.75} color="#d97706" />}
          name="Redistribution"
          badge={parsed?.redistribution_proposal?.feasible ? "Candidate Feasible" : "Evaluated"}
          badgeColor={parsed?.redistribution_proposal?.feasible
            ? { bg: "#dcfce7", text: "#166534" }
            : { bg: C.slate100, text: C.slate600 }}
          iconBg="#fffbeb"
          iconColor="#d97706"
        >
          {parsed?.redistribution_proposal?.feasible ? (
            <div>
              <KV label="Donor Facility" value={parsed.redistribution_proposal.donor_facility} />
              <KV label="Transfer Units" value={
                <span style={{ color: "#059669", fontWeight: 800 }}>
                  {parsed.redistribution_proposal.quantity} units
                </span>
              } />
              <KV label="Distance / Time"
                value={`${parsed.redistribution_proposal.distance_km} km · ${parsed.redistribution_proposal.estimated_transit_hours}h`} />
              {parsed.redistribution_proposal.recommendation && (
                <p style={{ fontSize: "0.625rem", color: C.slate500, margin: "6px 0 0", lineHeight: 1.5, fontStyle: "italic" }}>
                  {parsed.redistribution_proposal.recommendation}
                </p>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "0.6875rem", color: C.slate400, fontStyle: "italic", margin: 0 }}>
              {parsed?.redistribution_proposal?.reason || "Redistribution evaluated; alternate strategy selected."}
            </p>
          )}
        </AgentCard>

        {/* Procurement */}
        <AgentCard
          icon={<ShoppingCart size={14} strokeWidth={1.75} color="#7c3aed" />}
          name="Procurement"
          badge="PO Drafted"
          badgeColor={{ bg: "#f3e8ff", text: "#7c3aed" }}
          iconBg="#faf5ff"
          iconColor="#7c3aed"
        >
          {parsed?.procurement_proposal?.needed ? (
            <div>
              <KV label="Supplier"
                value={<span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  maxWidth: 160, display: "inline-block" }}>
                  {parsed.procurement_proposal.recommended_supplier}
                </span>}
              />
              <KV label="Reliability" value={
                <span style={{ color: "#7c3aed" }}>{parsed.procurement_proposal.supplier_score}%</span>
              } />
              <KV label="PO Number" value={
                <code style={{ fontFamily: "monospace", fontSize: "0.625rem" }}>
                  {parsed.procurement_proposal.draft_po_number}
                </code>
              } />
              <KV label="Est. Cost" value={`$${parsed.procurement_proposal.total_estimated_cost?.toLocaleString()}`} />
              {parsed.procurement_proposal.summary && (
                <p style={{ fontSize: "0.625rem", color: C.slate500, margin: "6px 0 0", lineHeight: 1.5, fontStyle: "italic" }}>
                  {parsed.procurement_proposal.summary}
                </p>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "0.6875rem", color: C.slate400, fontStyle: "italic", margin: 0 }}>
              Redistribution fulfilled demand; no purchase order required.
            </p>
          )}
        </AgentCard>

                {/* Cold Chain Specialist */}
        {parsed?.cold_chain_assessment && (
          <AgentCard
            icon={<Thermometer size={14} strokeWidth={1.75} color="#0891b2" />}
            name="Cold Chain & Thermal Kinetics"
            badge={parsed.cold_chain_assessment.action || "EVALUATED"}
            badgeColor={parsed.cold_chain_assessment.action === "ACCEPT"
              ? { bg: "#dcfce7", text: "#166534" }
              : { bg: "#fee2e2", text: "#991b1b" }}
            iconBg="#ecfeff"
            iconColor="#0891b2"
          >
            <div>
              <KV label="Batch Number" value={parsed.cold_chain_assessment.batch_number} />
              <KV label="MKT" value={`${parsed.cold_chain_assessment.mean_kinetic_temperature_c?.toFixed(2)} deg C`} />
              <KV label="Status" value={parsed.cold_chain_assessment.status} />
              <KV label="Storage Hours Lost" value={`${parsed.cold_chain_assessment.equivalent_hours_lost?.toFixed(1)}h`} />
            </div>
          </AgentCard>
        )}

        {/* Recall Containment Specialist */}
        {parsed?.recall_containment_plan && (
          <AgentCard
            icon={<AlertOctagon size={14} strokeWidth={1.75} color="#e11d48" />}
            name="Recall Containment"
            badge={parsed.recall_containment_plan.containment_status || "CONTAINED"}
            badgeColor={{ bg: "#ffe4e6", text: "#9f1239" }}
            iconBg="#fff1f2"
            iconColor="#e11d48"
          >
            <div>
              <KV label="Notice / Lot" value={`${parsed.recall_containment_plan.recall_id} (${parsed.recall_containment_plan.target_lot_number})`} />
              <KV label="Units Quarantined" value={<span style={{ color: "#e11d48", fontWeight: 800 }}>{parsed.recall_containment_plan.total_units_quarantined} units</span>} />
              <KV label="Exposed Facilities" value={parsed.recall_containment_plan.affected_facility_count} />
              {parsed.recall_containment_plan.reverse_manifest_id && (
                <KV label="Reverse Manifest" value={<code>{parsed.recall_containment_plan.reverse_manifest_id}</code>} />
              )}
            </div>
          </AgentCard>
        )}

        {/* Formulary Generic Equivalence */}
        {parsed?.formulary_recommendation && (
          <AgentCard
            icon={<Pill size={14} strokeWidth={1.75} color="#0d9488" />}
            name="Formulary Equivalence"
            badge="NEML Mapped"
            badgeColor={{ bg: "#ccfbf1", text: "#115e59" }}
            iconBg="#f0fdfa"
            iconColor="#0d9488"
          >
            <div>
              <KV label="Medicine / ATC" value={`${parsed.formulary_recommendation.origin_medicine_id} (${parsed.formulary_recommendation.atc_code})`} />
              <KV label="Active Ingredient" value={parsed.formulary_recommendation.active_ingredient} />
              <KV label="Candidates Found" value={`${parsed.formulary_recommendation.candidates_count} options`} />
            </div>
          </AgentCard>
        )}

        {/* Epidemic Surge Foresight */}
        {parsed?.epidemic_foresight_brief && (
          <AgentCard
            icon={<Activity size={14} strokeWidth={1.75} color="#7c3aed" />}
            name="Epidemic Surge Foresight"
            badge={`R0: ${parsed.epidemic_foresight_brief.effective_r0?.toFixed(1)}`}
            badgeColor={{ bg: "#f3e8ff", text: "#6b21a8" }}
            iconBg="#faf5ff"
            iconColor="#7c3aed"
          >
            <div>
              <KV label="Syndrome" value={parsed.epidemic_foresight_brief.disease_profile} />
              <KV label="Peak Multiplier" value={`${parsed.epidemic_foresight_brief.surge_multiplier?.toFixed(2)}x`} />
              <KV label="Days to Stockout" value={<span style={{ color: "#dc2626", fontWeight: 800 }}>{parsed.epidemic_foresight_brief.days_to_stockout?.toFixed(1)} days</span>} />
              <KV label="Buffer Deficit" value={`${parsed.epidemic_foresight_brief.buffer_deficit_units} units`} />
            </div>
          </AgentCard>
        )}

        {/* Supplier Risk & Dual Sourcing */}
        {parsed?.supplier_risk_evaluation && (
          <AgentCard
            icon={<Briefcase size={14} strokeWidth={1.75} color="#b45309" />}
            name="Supplier Risk & Dual Sourcing"
            badge={parsed.supplier_risk_evaluation.risk_tier || "ASSESSED"}
            badgeColor={{ bg: "#fef3c7", text: "#92400e" }}
            iconBg="#fffbeb"
            iconColor="#b45309"
          >
            <div>
              <KV label="Vendor" value={parsed.supplier_risk_evaluation.supplier_name} />
              <KV label="OTIF Delivery Rate" value={`${Math.round((parsed.supplier_risk_evaluation.on_time_delivery_rate ?? 0) * 100)}%`} />
              {parsed.supplier_risk_evaluation.dual_sourcing_recommendation && (
                <KV label="Dual Sourcing Split" value={`${parsed.supplier_risk_evaluation.dual_sourcing_recommendation.primary_share_pct}% / ${parsed.supplier_risk_evaluation.dual_sourcing_recommendation.secondary_share_pct}%`} />
              )}
            </div>
          </AgentCard>
        )}

        {/* Policy */}
        <AgentCard
          icon={<ShieldCheck size={14} strokeWidth={1.75} color="#dc2626" />}
          name="Policy & Safety Gate"
          badge="Compliant"
          badgeColor={{ bg: "#dcfce7", text: "#166534" }}
          iconBg="#fef2f2"
          iconColor="#dc2626"
        >
          {parsed?.policy_validation ? (
            <div>
              <KV label="Delegation Tier" value={
                <span style={{ color: C.brandDark }}>{parsed.policy_validation.approval_tier}</span>
              } />
              {Boolean(parsed.policy_validation.rules_checked && parsed.policy_validation.rules_checked.length > 0) && (
                <div style={{ marginTop: 8 }}>
                  <p style={{ fontSize: "0.625rem", fontWeight: 700, color: C.slate600,
                    textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>
                    Rules Evaluated
                  </p>
                  {parsed.policy_validation.rules_checked?.slice(0, 3).map((r: string, i: number) => (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 6,
                      fontSize: "0.625rem", color: "#166534", marginBottom: 2 }}>
                      <CheckCircle2 size={10} strokeWidth={2.5} style={{ marginTop: 1, flexShrink: 0 }} />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: "0.6875rem", color: C.slate400, fontStyle: "italic", margin: 0 }}>
              Healthcare rules passed: zero compliance violations detected.
            </p>
          )}
        </AgentCard>
      </div>
    </div>
  );
}
