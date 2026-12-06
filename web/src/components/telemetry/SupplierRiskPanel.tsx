/**
 * SupplierRiskPanel.tsx
 * Healthcare Intelligence Visualizer for Procurement Operational Risk & Physical Delivery Telemetry.
 * Strict Anti-Fabrication Guardrail:
 * - NO fabricated financial/solvency metrics (Altman Z, synthetic balance sheets).
 * - Sample-size gating: displays INSUFFICIENT_DATA when deliveries < 3 or orders < 3.
 * - All indicators grounded in empirical ASN timestamps, PO fulfillment, and BLE cold-chain logs.
 */
import React, { useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Building2,
  Calendar,
  FileText,
  Percent,
  Split,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";

export type RiskTier = "LOW" | "MEDIUM" | "HIGH" | "INSUFFICIENT_DATA";

export interface DeliveryHistoryItem {
  deliveryId: string;
  purchaseOrderId: string;
  expectedDateUtc: string;
  deliveredDateUtc: string;
  leadTimeDays: number;
  isOnTime: boolean;
  isInFull: boolean;
  temperatureExcursionDetected: boolean;
  transitHours?: number;
}

export interface SupplierPerformanceMetrics {
  supplierId: string;
  supplierName: string;
  statedLeadTimeDays: number;
  totalOrders: number;
  completedDeliveries: number;
  onTimeDeliveries: number;
  onTimeInFullRatePct: number;
  averageLeadTimeDays: number;
  leadTimeVarianceDays: number; // σ²
  leadTimeStdDevDays?: number;  // σ
  fulfillmentRatePct: number;
  cancelledOrders: number;
  riskTier: RiskTier;
  dataQualityCaveats: string[];
  lastOrderDateUtc?: string;
  calculatedAtUtc: string;
  history?: DeliveryHistoryItem[];
}

export interface DualSourcingScenario {
  planId?: string;
  medicineName: string;
  totalRequiredQuantity: number;
  primarySupplierName: string;
  primarySplitPercent: number;
  primaryAllocatedQuantity: number;
  primarySupplierRiskScore: number;
  secondarySupplierName: string;
  secondarySplitPercent: number;
  secondaryAllocatedQuantity: number;
  secondarySupplierRiskScore: number;
  estimatedTotalCost: number;
  requiresDualApproval: boolean;
  riskMitigationRationale: string;
}

export interface EvidenceRiskIndicator {
  indicatorKey: string;
  title: string;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  metricValue: string | number;
  evidenceSource: string;
  observedTimestampUtc: string;
  impactDescription: string;
}

export interface SupplierConcentrationInfo {
  categoryName: string;
  herfindahlIndex: number; // HHI (0 - 10,000)
  concentrationLevel: "LOW" | "MODERATE" | "HIGH";
  marketSharePct: number;
  singleSourceExposureCount: number;
  isSingleSourceEssential: boolean;
  activeSuppliersInCategoryCount: number;
}

export interface SupplierRiskPanelProps {
  supplier: SupplierPerformanceMetrics;
  dualSourcingPlan?: DualSourcingScenario;
  riskIndicators: EvidenceRiskIndicator[];
  concentration?: SupplierConcentrationInfo;
  onInitiateDualSourcing?: (supplierId: string) => void;
  onViewDeliveryAuditTrail?: (supplierId: string) => void;
  className?: string;
}

const TIER_CONFIG: Record<
  RiskTier,
  { label: string; bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }
> = {
  LOW: {
    label: "LOW OPERATIONAL RISK",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-300 dark:border-emerald-800",
    icon: ShieldCheck,
  },
  MEDIUM: {
    label: "MODERATE OPERATIONAL RISK",
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-300 dark:border-amber-800",
    icon: AlertTriangle,
  },
  HIGH: {
    label: "HIGH OPERATIONAL RISK",
    bg: "bg-rose-50 dark:bg-rose-950/40",
    text: "text-rose-700 dark:text-rose-300",
    border: "border-rose-300 dark:border-rose-800",
    icon: ShieldAlert,
  },
  INSUFFICIENT_DATA: {
    label: "INSUFFICIENT OBSERVATION DATA",
    bg: "bg-slate-100 dark:bg-slate-800",
    text: "text-slate-700 dark:text-slate-300",
    border: "border-slate-300 dark:border-slate-700",
    icon: HelpCircle,
  },
};

export function SupplierRiskPanel({
  supplier,
  dualSourcingPlan,
  riskIndicators = [],
  concentration,
  onInitiateDualSourcing,
  className = "",
}: SupplierRiskPanelProps) {
  const [showHistory, setShowHistory] = useState(false);

  // Strict sample size gating guardrail:
  // If fewer than 3 orders or fewer than 3 completed deliveries, force INSUFFICIENT_DATA
  const effectiveTier: RiskTier =
    supplier.totalOrders < 3 || supplier.completedDeliveries < 3
      ? "INSUFFICIENT_DATA"
      : supplier.riskTier;

  const tier = TIER_CONFIG[effectiveTier] || TIER_CONFIG.INSUFFICIENT_DATA;
  const TierIcon = tier.icon;

  const leadTimeDelta = supplier.averageLeadTimeDays - supplier.statedLeadTimeDays;
  const isSlipping = leadTimeDelta > 1.0;

  return (
    <div
      role="region"
      aria-label="Supplier Risk & Operational Reliability Telemetry Panel"
      className={`p-5 rounded-2xl border ${tier.border} bg-white dark:bg-slate-900 shadow-sm space-y-5 text-slate-800 dark:text-slate-100 ${className}`}
    >
      {/* 1. Header with Risk Tier Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${tier.bg} ${tier.text} flex items-center justify-center shadow-xs border ${tier.border}`}>
            <TierIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              {supplier.supplierName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stated SLA Lead-Time: <span className="font-semibold text-slate-700 dark:text-slate-300">{supplier.statedLeadTimeDays} days</span>
              {" "}| History: <span className="font-mono">{supplier.totalOrders} POs</span> ({supplier.completedDeliveries} completed)
            </p>
          </div>
        </div>

        <span
          role="status"
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${tier.bg} ${tier.text} border ${tier.border} shadow-2xs`}
        >
          <TierIcon className="w-3.5 h-3.5" />
          <span>{tier.label}</span>
        </span>
      </div>

      {/* 2. Insufficient Data Warning Banner (Anti-Fabrication Guardrail) */}
      {effectiveTier === "INSUFFICIENT_DATA" && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
          <HelpCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wide">
              Statistical Invariance Guardrail: Sample Size Gated
            </span>
            <p className="mt-1 leading-relaxed">
              Only {supplier.totalOrders} purchase orders and {supplier.completedDeliveries} deliveries recorded. A minimum of 3 completed deliveries is mathematically required for statistical reliability scoring. Risk ratings remain uncalculated to prevent misleading certainty.
            </p>
          </div>
        </div>
      )}

      {/* 3. Operational Telemetry Bento Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* On-Time In-Full (OTIF) */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>On-Time In-Full (OTIF)</span>
            <Percent className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {supplier.onTimeInFullRatePct.toFixed(1)}%
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {supplier.onTimeDeliveries} of {supplier.completedDeliveries} on time (4h grace)
          </span>
        </div>

        {/* Lead-Time Variance */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Lead-Time Variance (σ²)</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {supplier.leadTimeVarianceDays.toFixed(2)}
            </span>
            <span className="text-xs text-slate-500 font-medium">days²</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            σ = {Math.sqrt(Math.max(0, supplier.leadTimeVarianceDays)).toFixed(2)} days dispersion
          </span>
        </div>

        {/* Average Lead Time vs SLA */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Observed Lead Time</span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {supplier.averageLeadTimeDays.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">days</span>
          </div>
          <span className={`text-[11px] font-medium mt-0.5 block ${isSlipping ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
            {leadTimeDelta > 0 ? `+${leadTimeDelta.toFixed(1)}d lag vs ${supplier.statedLeadTimeDays}d SLA` : `On schedule (${leadTimeDelta.toFixed(1)}d)`}
          </span>
        </div>

        {/* Fulfillment Rate */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Fulfillment Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {supplier.fulfillmentRatePct.toFixed(1)}%
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {supplier.cancelledOrders} rejections / cancellations
          </span>
        </div>
      </div>

      {/* 4. Concentration Index & Single-Source Exposure */}
      {concentration && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Category Concentration (HHI): {concentration.categoryName}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              concentration.concentrationLevel === "HIGH"
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300"
                : concentration.concentrationLevel === "MODERATE"
                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300"
                : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300"
            }`}>
              HHI: {concentration.herfindahlIndex} ({concentration.concentrationLevel})
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-400">Supplier Share: </span>
              <span className="font-mono font-semibold">{concentration.marketSharePct.toFixed(1)}% of category spend</span>
            </div>
            <div>
              <span className="text-slate-400">Active Vendors: </span>
              <span className="font-mono font-semibold">{concentration.activeSuppliersInCategoryCount} registered in formulary</span>
            </div>
            <div>
              <span className="text-slate-400">Single-Source Exposure: </span>
              <span className={`font-mono font-bold ${concentration.singleSourceExposureCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-300"}`}>
                {concentration.singleSourceExposureCount} essential medicines
              </span>
            </div>
          </div>

          {concentration.isSingleSourceEssential && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                Sole authorized supplier for essential pharmaceuticals. High disruption risk.
              </span>
              {onInitiateDualSourcing && (
                <button
                  type="button"
                  onClick={() => onInitiateDualSourcing(supplier.supplierId)}
                  className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[10px] transition-colors focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  Configure Dual-Sourcing
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. Dual-Sourcing Recommended Scenario */}
      {dualSourcingPlan && (
        <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
              <Split className="w-4 h-4 text-indigo-600" />
              Dual-Sourcing Allocation Model: {dualSourcingPlan.medicineName}
            </span>
            {dualSourcingPlan.requiresDualApproval && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                Requires Dual Approval (&ge; $10k)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900/60">
              <span className="text-[10px] uppercase font-bold text-indigo-800 dark:text-indigo-300 block">
                Primary Supplier ({dualSourcingPlan.primarySplitPercent}%)
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">{dualSourcingPlan.primarySupplierName}</p>
              <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                <span>Allocation: {dualSourcingPlan.primaryAllocatedQuantity} units</span>
                <span>Risk: {(dualSourcingPlan.primarySupplierRiskScore * 100).toFixed(0)}%</span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900/60">
              <span className="text-[10px] uppercase font-bold text-indigo-800 dark:text-indigo-300 block">
                Secondary Supplier ({dualSourcingPlan.secondarySplitPercent}%)
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-100">{dualSourcingPlan.secondarySupplierName}</p>
              <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                <span>Allocation: {dualSourcingPlan.secondaryAllocatedQuantity} units</span>
                <span>Risk: {(dualSourcingPlan.secondarySupplierRiskScore * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            {dualSourcingPlan.riskMitigationRationale}
          </p>
        </div>
      )}

      {/* 6. Evidence-Backed Risk Indicators & Telemetry History */}
      {riskIndicators.length > 0 && (
        <div className="space-y-2 pt-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-slate-500" />
            Operational Telemetry Evidence Trail ({riskIndicators.length} records)
          </h4>

          <div className="space-y-1.5">
            {riskIndicators.map((ind) => (
              <div
                key={ind.indicatorKey}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-xs flex items-start justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <span>{ind.title}</span>
                    <span className="text-[10px] text-slate-400 font-mono">[{ind.evidenceSource}]</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {ind.impactDescription}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0">
                  {ind.metricValue}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. Collapsible Delivery Log */}
      {supplier.history && supplier.history.length > 0 && (
        <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            aria-expanded={showHistory}
            aria-controls="supplier-delivery-history-table"
            className="flex items-center justify-between w-full text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
          >
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Delivery History Log ({supplier.history.length} audit entries)
            </span>
            {showHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showHistory && (
            <div id="supplier-delivery-history-table" className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300" aria-label="Supplier Delivery History Table">
                <thead className="bg-slate-100 dark:bg-slate-800 text-[11px] uppercase font-bold text-slate-500">
                  <tr>
                    <th scope="col" className="p-2">PO #</th>
                    <th scope="col" className="p-2">Expected</th>
                    <th scope="col" className="p-2">Delivered</th>
                    <th scope="col" className="p-2">Cycle</th>
                    <th scope="col" className="p-2">On-Time</th>
                    <th scope="col" className="p-2">In-Full</th>
                    <th scope="col" className="p-2">Cold-Chain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplier.history.map((h) => (
                    <tr key={h.deliveryId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="p-2 font-mono text-[11px] font-medium">{h.purchaseOrderId}</td>
                      <td className="p-2 text-[11px]">{h.expectedDateUtc.split("T")[0]}</td>
                      <td className="p-2 text-[11px]">{h.deliveredDateUtc.split("T")[0]}</td>
                      <td className="p-2 font-mono text-[11px]">{h.leadTimeDays.toFixed(1)}d</td>
                      <td className="p-2">
                        {h.isOnTime ? (
                          <span className="text-emerald-600 font-bold">YES</span>
                        ) : (
                          <span className="text-rose-600 font-bold">LATE</span>
                        )}
                      </td>
                      <td className="p-2">
                        {h.isInFull ? (
                          <span className="text-emerald-600 font-bold">100%</span>
                        ) : (
                          <span className="text-rose-600 font-bold">PARTIAL</span>
                        )}
                      </td>
                      <td className="p-2">
                        {h.temperatureExcursionDetected ? (
                          <span className="text-rose-600 font-bold">EXCURSION</span>
                        ) : (
                          <span className="text-emerald-600">PASS</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 8. Anti-Fabrication Notice Footer */}
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <strong>Supply Chain Integrity Notice:</strong> All risk indicators and OTIF calculations are strictly derived from physical order delivery timestamps, ASN dock receipts, and cold-chain telemetry logs. Financial health and solvency metrics are not estimated or fabricated.
        </div>
      </div>
    </div>
  );
}
