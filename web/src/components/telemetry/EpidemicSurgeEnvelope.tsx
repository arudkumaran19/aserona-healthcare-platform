import React from "react";
import { AlertCircle, TrendingUp, ShieldAlert, PackageCheck, Truck, Calendar, Activity } from "lucide-react";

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
  bufferBreachDate?: string;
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
  bufferBreachDate,
  prepositionProposals = [],
  recommendations = [],
}: EpidemicSurgeEnvelopeProps) {
  const isCritical = daysToStockout < 7.0 || bufferDeficitUnits > 0;

  // Format dynamic breach date label
  const resolvedBreachDate = bufferBreachDate || (() => {
    if (daysToStockout <= 0) return "IMMEDIATE STOCKOUT";
    const d = new Date();
    d.setDate(d.getDate() + Math.ceil(daysToStockout));
    return d.toISOString().split("T")[0];
  })();

  // Calculate normalized points for SVG SEIR surge trajectory
  // Baseline = 20, Peak = 90, Stock Limit line
  const peakHeight = Math.min(95, Math.max(30, 25 * surgeMultiplier));
  const stockHeight = Math.min(100, Math.max(15, (currentStock / Math.max(1, projectedPeakDailyConsumption * 14)) * 100));

  return (
    <div
      role="region"
      aria-label="Epidemiological Surge Demand & Buffer Projection"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4"
      style={{ borderColor: isCritical ? "#fca5a5" : "#e2e8f0" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-xs"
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
        <div className="flex items-center gap-2">
          {isCritical && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs">
              <Calendar className="w-3.5 h-3.5" />
              <span>Breach: {resolvedBreachDate}</span>
            </div>
          )}
          <span
            className="px-3 py-1 text-xs font-semibold rounded-full border shadow-2xs"
            style={{
              background: isCritical ? "#fee2e2" : "#ecfdf5",
              color: isCritical ? "#b91c1c" : "#047857",
              borderColor: isCritical ? "#f87171" : "#6ee7b7",
            }}
          >
            {isCritical ? "CRITICAL SURGE DEFICIT" : "BUFFER ADEQUATE"}
          </span>
        </div>
      </div>

      {/* Primary KPI Grid */}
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

      {/* Dynamic SEIR Surge Envelope Chart */}
      <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-indigo-500" />
            <span>14-Day Epidemiological Demand Trajectory vs Buffer Limit</span>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-normal text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-0.5 bg-slate-400 rounded"></span> Baseline
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-0.5 bg-rose-500 rounded"></span> SEIR Surge
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-0.5 bg-amber-500 border-t border-dashed border-amber-600"></span> Stock Threshold
            </span>
          </div>
        </div>

        <div className="relative h-24 w-full">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 400 90" preserveAspectRatio="none">
            <defs>
              <linearGradient id="surgeGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            <line x1="0" y1="20" x2="400" y2="20" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
            <line x1="0" y1="50" x2="400" y2="50" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
            <line x1="0" y1="80" x2="400" y2="80" stroke="#94a3b8" strokeOpacity="0.3" />

            {/* Baseline constant line */}
            <line x1="0" y1="75" x2="400" y2="75" stroke="#64748b" strokeWidth="1.5" strokeDasharray="4 2" />

            {/* Current Stock Ceiling */}
            <line
              x1="0"
              y1={Math.max(15, 80 - stockHeight * 0.6)}
              x2="400"
              y2={Math.max(15, 80 - stockHeight * 0.6)}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="5 3"
            />

            {/* SEIR Surge Area & Curve */}
            <path
              d={`M 0 75 Q 120 70, 200 ${Math.max(10, 80 - peakHeight * 0.75)} T 400 ${Math.max(25, 80 - peakHeight * 0.45)} L 400 80 L 0 80 Z`}
              fill="url(#surgeGradient)"
            />
            <path
              d={`M 0 75 Q 120 70, 200 ${Math.max(10, 80 - peakHeight * 0.75)} T 400 ${Math.max(25, 80 - peakHeight * 0.45)}`}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="2.5"
            />

            {/* Breach intersection marker if critical */}
            {isCritical && (
              <g>
                <circle cx="160" cy="45" r="4" fill="#e11d48" />
                <circle cx="160" cy="45" r="8" fill="#e11d48" opacity="0.3" className="animate-ping" />
                <text x="170" y="42" fill="#be123c" fontSize="9" fontWeight="bold" fontFamily="monospace">
                  Breach T+{daysToStockout.toFixed(1)}d
                </text>
              </g>
            )}
          </svg>
        </div>

        <div className="flex justify-between text-[10px] font-mono text-slate-400 pt-1">
          <span>Day 0 (Now)</span>
          <span>Day 4 (Acceleration)</span>
          <span>Day 7 (Peak Epidemic Surge)</span>
          <span>Day 14 (Horizon)</span>
        </div>
      </div>

      {/* Preposition Proposals */}
      {prepositionProposals.length > 0 && (
        <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40">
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

      {/* Recommendations list */}
      {recommendations.length > 0 && (
        <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-1">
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
