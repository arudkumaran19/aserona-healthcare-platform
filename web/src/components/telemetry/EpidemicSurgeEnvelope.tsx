import React from "react";
import { AlertCircle, TrendingUp, ShieldAlert, PackageCheck, Truck } from "lucide-react";

export interface PrepositionProposal {
  donorDepotId: string;
  donorDepotName: string;
  unitsToTransfer: number;
  donorRetainedBufferDays: number;
  estimatedTransitHours: number;
  urgencyLevel: string;
}

export interface EpidemicSurgeEnvelopeProps {
  diseaseCategory: string;
  r0Rate: number;
  surgeMultiplier: number;
  baselineDailyConsumption: number;
  projectedPeakDailyConsumption: number;
  currentStock: number;
  daysToStockout: number;
  bufferDeficitUnits: number;
  prepositionProposals?: PrepositionProposal[];
  recommendations?: string[];
}

export function EpidemicSurgeEnvelope({
  diseaseCategory,
  r0Rate,
  surgeMultiplier,
  baselineDailyConsumption,
  projectedPeakDailyConsumption,
  currentStock,
  daysToStockout,
  bufferDeficitUnits,
  prepositionProposals = [],
  recommendations = [],
}: EpidemicSurgeEnvelopeProps) {
  const isCritical = daysToStockout < 7.0 || bufferDeficitUnits > 0;

  return (
    <div
      role="region"
      aria-label="Epidemiological Surge Demand & Buffer Projection"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4"
      style={{ borderColor: isCritical ? "#fca5a5" : "#e2e8f0" }}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{
              background: isCritical ? "#fee2e2" : "#f1f5f9",
              color: isCritical ? "#dc2626" : "#475569",
            }}
          >
            {isCritical ? <ShieldAlert className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Epidemic Transmission Dynamics & Stock Surge
            </h4>
            <p className="text-xs text-slate-500">
              Profile: <span className="font-semibold">{diseaseCategory}</span> (R0: {r0Rate.toFixed(2)})
            </p>
          </div>
        </div>
        <span
          className="px-3 py-1 text-xs font-semibold rounded-full border"
          style={{
            background: isCritical ? "#fee2e2" : "#ecfdf5",
            color: isCritical ? "#b91c1c" : "#047857",
            borderColor: isCritical ? "#f87171" : "#6ee7b7",
          }}
        >
          {isCritical ? "CRITICAL SURGE DEFICIT" : "BUFFER ADEQUATE"}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Peak Multiplier
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {surgeMultiplier.toFixed(2)}x
            </span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">
            Peak: {projectedPeakDailyConsumption.toFixed(0)} units/day
          </span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Baseline Burn
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {baselineDailyConsumption.toFixed(0)}
            </span>
            <span className="text-xs text-slate-500">units/day</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Pre-outbreak rate</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Days to Stockout
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-xl font-bold font-mono ${
                daysToStockout < 7.0 ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {daysToStockout.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">days</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">On-hand: {currentStock} units</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Forward Buffer Deficit
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-xl font-bold font-mono ${
                bufferDeficitUnits > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {bufferDeficitUnits > 0 ? `-${bufferDeficitUnits}` : "0"}
            </span>
            <span className="text-xs text-slate-500">units</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Target reserve shortage</span>
        </div>
      </div>

      {prepositionProposals.length > 0 && (
        <div className="mt-4 p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40">
          <div className="flex items-center gap-2 mb-2 text-xs font-bold text-blue-900 dark:text-blue-300">
            <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Recommended Surge Pre-Positioning Transfers
          </div>
          <div className="space-y-2">
            {prepositionProposals.map((prop, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-white dark:bg-slate-900 border border-blue-100 dark:border-blue-900/30"
              >
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {prop.donorDepotName}
                  </span>
                  <span className="text-slate-400 ml-2">
                    (Retains {prop.donorRetainedBufferDays.toFixed(0)}d local reserve)
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-blue-700 dark:text-blue-400">
                    +{prop.unitsToTransfer} units
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 font-semibold">
                    ~{prop.estimatedTransitHours.toFixed(1)}h transit
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-2">
          {recommendations.map((rec, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-slate-400">-</span>
              <span>{rec}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

