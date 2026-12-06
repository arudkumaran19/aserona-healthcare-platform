/**
 * EpidemicSurgeEnvelope.tsx
 * Healthcare Intelligence Visualizer distinguishing observed demand from modeled SEIR projections.
 * Adheres strictly to WCAG 2.2 AA reduced motion & screen reader data access.
 */
import React, { useMemo, useState } from "react";
import {
  TrendingUp,
  ShieldAlert,
  Calendar,
  Activity,
  Truck,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Layers,
  Clock,
  HelpCircle,
} from "lucide-react";

export interface TimeSeriesPoint {
  date: string; // ISO date string e.g. "2026-10-20" or "Day 0"
  value: number; // units consumed or projected
  isObserved?: boolean;
  confidenceMin?: number;
  confidenceMax?: number;
}

export interface SurgeScenario {
  id: string;
  name: string; // e.g. "Unmitigated Surge (R0=2.4)", "Moderate Surge (R0=1.6)"
  r0Rate: number;
  surgeMultiplier: number;
  peakDailyDemand: number;
  projectionPoints: TimeSeriesPoint[];
}

export interface UncertaintyBand {
  upperBoundMultiplier: number;
  lowerBoundMultiplier: number;
  confidenceIntervalPct: number;
  description?: string;
}

export interface SourceFreshness {
  lastUpdatedUtc: string;
  telemetrySource: string;
  isStale: boolean;
}

export interface PrepositionProposal {
  donorDepotId: string;
  donorDepotName: string;
  unitsToTransfer: number;
  donorRetainedBufferDays: number;
  estimatedTransitHours: number;
  urgencyLevel: string;
}

export interface EpidemicSurgeEnvelopeProps {
  // Authoritative PROJECT.md props
  historicalDemand?: TimeSeriesPoint[];
  projectedRunRate?: number;
  scenarios?: SurgeScenario[];
  uncertaintyBand?: UncertaintyBand;
  stockCoverDays?: number;
  bufferBreachDate?: string;
  assumptions?: string[];
  sourceFreshness?: SourceFreshness;

  // Backward-compatible legacy props
  diseaseCategory?: string;
  r0Rate?: number;
  surgeMultiplier?: number;
  baselineDailyConsumption?: number;
  projectedPeakDailyConsumption?: number;
  currentStock?: number;
  daysToStockout?: number;
  bufferDeficitUnits?: number;
  prepositionProposals?: PrepositionProposal[];
  recommendations?: string[];
}

export function EpidemicSurgeEnvelope({
  historicalDemand = [],
  projectedRunRate: explicitRunRate,
  scenarios = [],
  uncertaintyBand,
  stockCoverDays: explicitCoverDays,
  bufferBreachDate: explicitBreachDate,
  assumptions = [],
  sourceFreshness,
  diseaseCategory = "RESPIRATORY_VIRAL",
  r0Rate: legacyR0 = 2.4,
  surgeMultiplier: legacyMultiplier = 3.24,
  baselineDailyConsumption = 30,
  projectedPeakDailyConsumption: legacyPeak = 97,
  currentStock = 120,
  daysToStockout: legacyDaysToStockout,
  bufferDeficitUnits = 450,
  prepositionProposals = [],
  recommendations = [],
}: EpidemicSurgeEnvelopeProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    scenarios.length > 0 ? scenarios[0].id : "default"
  );
  const [showDataTable, setShowDataTable] = useState<boolean>(false);

  // Active scenario resolution
  const activeScenario = useMemo(() => {
    if (scenarios.length > 0) {
      return scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0];
    }
    return {
      id: "default",
      name: `SEIR Model (R0=${legacyR0.toFixed(2)})`,
      r0Rate: legacyR0,
      surgeMultiplier: legacyMultiplier,
      peakDailyDemand: legacyPeak,
      projectionPoints: [],
    };
  }, [scenarios, selectedScenarioId, legacyR0, legacyMultiplier, legacyPeak]);

  // Observed consumption run-rate
  const observedRunRate = useMemo(() => {
    if (explicitRunRate !== undefined) return explicitRunRate;
    if (historicalDemand.length > 0) {
      const sum = historicalDemand.reduce((acc, p) => acc + p.value, 0);
      return Math.round(sum / historicalDemand.length);
    }
    return baselineDailyConsumption;
  }, [explicitRunRate, historicalDemand, baselineDailyConsumption]);

  // Days to stockout / cover days
  const resolvedCoverDays = useMemo(() => {
    if (explicitCoverDays !== undefined) return explicitCoverDays;
    if (legacyDaysToStockout !== undefined) return legacyDaysToStockout;
    if (observedRunRate <= 0) return 999;
    return Number((currentStock / observedRunRate).toFixed(1));
  }, [explicitCoverDays, legacyDaysToStockout, currentStock, observedRunRate]);

  const isCritical = resolvedCoverDays < 7.0 || bufferDeficitUnits > 0;

  // Potential Buffer Breach Date
  const resolvedBreachDate = useMemo(() => {
    if (explicitBreachDate) return explicitBreachDate;
    if (resolvedCoverDays <= 0) return "IMMEDIATE STOCKOUT";
    const d = new Date();
    d.setDate(d.getDate() + Math.ceil(resolvedCoverDays));
    return d.toISOString().split("T")[0];
  }, [explicitBreachDate, resolvedCoverDays]);

  // Uncertainty band multipliers (defaults to 95% CI)
  const resolvedUncertainty: UncertaintyBand = useMemo(() => {
    return (
      uncertaintyBand || {
        upperBoundMultiplier: 1.3,
        lowerBoundMultiplier: 0.75,
        confidenceIntervalPct: 95,
        description: "95% Confidence Interval based on transmission variance",
      }
    );
  }, [uncertaintyBand]);

  // SVG Dimension & Normalized Heights
  const peakHeight = Math.min(95, Math.max(30, 25 * activeScenario.surgeMultiplier));
  const stockHeight = Math.min(100, Math.max(15, (currentStock / Math.max(1, activeScenario.peakDailyDemand * 14)) * 100));

  // Default scenario assumptions if none provided
  const resolvedAssumptions = useMemo(() => {
    if (assumptions.length > 0) return assumptions;
    return [
      `Epidemiological transmission profile calibrated to R0 = ${activeScenario.r0Rate.toFixed(2)}.`,
      `Baseline daily consumption rate observed at ${observedRunRate} units/day.`,
      `Unmitigated demand peak reaches ${activeScenario.surgeMultiplier.toFixed(2)}x baseline by Day 7.`,
      "Hospital admission assumption: Standard dispensing of 1 primary therapy pack per reported case.",
    ];
  }, [assumptions, activeScenario, observedRunRate]);

  return (
    <div
      role="region"
      aria-label="Epidemiological Surge Demand & Buffer Projection"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4 text-slate-800 dark:text-slate-100"
      style={{ borderColor: isCritical ? "#fca5a5" : "#e2e8f0" }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-xs ${
              isCritical
                ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
            }`}
          >
            {isCritical ? <ShieldAlert className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Epidemic Transmission Dynamics & Stock Surge
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Profile: <span className="font-semibold">{diseaseCategory}</span> (R0: {activeScenario.r0Rate.toFixed(2)})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isCritical && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs">
              <Calendar className="w-3.5 h-3.5" />
              <span>Breach: {resolvedBreachDate}</span>
            </div>
          )}
          <span
            className={`px-3 py-1 text-xs font-semibold rounded-full border shadow-2xs ${
              isCritical
                ? "bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800"
                : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800"
            }`}
          >
            {isCritical ? "CRITICAL SURGE DEFICIT" : "BUFFER ADEQUATE"}
          </span>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Peak Multiplier
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {activeScenario.surgeMultiplier.toFixed(2)}x
            </span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            Peak: {activeScenario.peakDailyDemand.toFixed(0)} units/day
          </span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Observed Run-Rate
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {observedRunRate.toFixed(0)}
            </span>
            <span className="text-xs text-slate-500">units/day</span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">Empirical baseline demand</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Days to Stockout
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              className={`text-xl font-bold font-mono ${
                resolvedCoverDays < 7.0 ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {resolvedCoverDays.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">days</span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">On-hand: {currentStock} units</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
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
          <span className="text-[10px] text-slate-500 mt-1 block">Target reserve shortage</span>
        </div>
      </div>

      {/* Scenario Selector (when multiple scenarios provided) */}
      {scenarios.length > 1 && (
        <div className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
          <Layers className="w-4 h-4 text-slate-500" />
          <span className="font-semibold text-slate-700 dark:text-slate-300">Surge Scenario:</span>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedScenarioId(sc.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none ${
                  selectedScenarioId === sc.id
                    ? "bg-indigo-600 text-white shadow-2xs"
                    : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 hover:bg-slate-100"
                }`}
              >
                {sc.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Dynamic SEIR Surge Envelope Chart with Observed vs Modelled Boundary */}
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 gap-2">
          <div className="flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-indigo-500" />
            <span>14-Day Epidemiological Demand Trajectory vs Buffer Limit</span>
          </div>

          {/* Differentiated Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-normal text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1 bg-slate-500 rounded"></span> Observed History
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1 bg-rose-500 rounded border-dashed"></span> Modelled Surge (SEIR)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-2 bg-rose-300/40 dark:bg-rose-900/30 rounded border border-rose-400"></span> 95% Confidence Band
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-500 border-t border-dashed border-amber-600"></span> Stock Threshold
            </span>
          </div>
        </div>

        {/* SVG Graphic Area */}
        <div className="relative h-28 w-full">
          <svg
            role="img"
            aria-label="Epidemiological Surge Demand and Buffer Projection Chart displaying observed history versus modeled SEIR surge curves"
            className="w-full h-full overflow-visible"
            viewBox="0 0 500 100"
            preserveAspectRatio="none"
          >
            <title>Epidemic Surge Trajectory Graphic</title>
            <desc>Shows historical consumption, T0 baseline, projected surge peak, and stock cover breach point</desc>
            <defs>
              <linearGradient id="surgeGradientEnvelope" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            <line x1="0" y1="20" x2="500" y2="20" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
            <line x1="0" y1="50" x2="500" y2="50" stroke="#94a3b8" strokeDasharray="3 3" strokeOpacity="0.2" />
            <line x1="0" y1="85" x2="500" y2="85" stroke="#94a3b8" strokeOpacity="0.3" />

            {/* Vertical T0 (Today / Observation Boundary) Separator */}
            <line x1="120" y1="5" x2="120" y2="95" stroke="#6366f1" strokeWidth="1.5" strokeDasharray="2 2" />
            <text x="125" y="14" fill="#6366f1" fontSize="9" fontWeight="bold">
              T0: Current Date
            </text>

            {/* Observed Historical Demand (Left of T0) */}
            <path
              d="M 10 78 L 35 76 L 60 74 L 85 75 L 120 74"
              fill="none"
              stroke="#475569"
              strokeWidth="2.5"
            />
            {/* Historical data dots */}
            <circle cx="10" cy="78" r="2.5" fill="#475569" />
            <circle cx="35" cy="76" r="2.5" fill="#475569" />
            <circle cx="60" cy="74" r="2.5" fill="#475569" />
            <circle cx="85" cy="75" r="2.5" fill="#475569" />
            <circle cx="120" cy="74" r="3" fill="#6366f1" />

            {/* Current Stock Ceiling Threshold */}
            <line
              x1="0"
              y1={Math.max(15, 85 - stockHeight * 0.65)}
              x2="500"
              y2={Math.max(15, 85 - stockHeight * 0.65)}
              stroke="#f59e0b"
              strokeWidth="1.5"
              strokeDasharray="5 3"
            />

            {/* 95% Confidence / Uncertainty Envelope Area */}
            <path
              d={`M 120 74 
                  Q 240 ${Math.max(5, 85 - peakHeight * 0.95)}, 320 ${Math.max(5, 85 - peakHeight * 0.90)} 
                  T 500 ${Math.max(15, 85 - peakHeight * 0.55)}
                  L 500 ${Math.max(35, 85 - peakHeight * 0.35)}
                  Q 320 ${Math.max(25, 85 - peakHeight * 0.60)}, 240 ${Math.max(30, 85 - peakHeight * 0.65)}
                  T 120 74 Z`}
              fill="url(#surgeGradientEnvelope)"
            />

            {/* Modelled SEIR Median Surge Projection Curve (Right of T0) */}
            <path
              d={`M 120 74 Q 240 ${Math.max(10, 85 - peakHeight * 0.8)}, 320 ${Math.max(10, 85 - peakHeight * 0.75)} T 500 ${Math.max(25, 85 - peakHeight * 0.45)}`}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="2.5"
              strokeDasharray="4 2"
            />

            {/* Buffer Breach Intersection Indicator (WCAG 2.2 AA Reduced-Motion Compliant) */}
            {isCritical && (
              <g>
                <circle cx="210" cy="48" r="4.5" fill="#e11d48" />
                {/* Accessible pulse replacing unconstrained animate-ping */}
                <circle cx="210" cy="48" r="9" fill="#e11d48" opacity="0.25" className="motion-safe:animate-pulse" />
                <rect x="222" y="38" width="92" height="18" rx="4" fill="#fee2e2" stroke="#fca5a5" />
                <text x="227" y="50" fill="#991b1b" fontSize="9" fontWeight="bold" fontFamily="monospace">
                  Breach T+{resolvedCoverDays.toFixed(1)}d
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Timeline Axis Labels */}
        <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700/60">
          <span>Day -7 (Observed)</span>
          <span className="font-bold text-indigo-600 dark:text-indigo-400">Day 0 (T0 Surveillance)</span>
          <span>Day 4 (Acceleration)</span>
          <span className="font-bold text-rose-600 dark:text-rose-400">Day 7 (Peak Surge)</span>
          <span>Day 14 (Forecast Horizon)</span>
        </div>
      </div>

      {/* Scenario Assumptions & Data Freshness Banner */}
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 gap-2">
          <div className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-indigo-500" />
            <span>Epidemiological Scenario Assumptions</span>
          </div>
          {sourceFreshness && (
            <div className="flex items-center gap-1 text-[11px] font-normal text-slate-500">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Freshness: {sourceFreshness.telemetrySource} ({sourceFreshness.lastUpdatedUtc})
              </span>
            </div>
          )}
        </div>

        <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1 list-disc pl-4">
          {resolvedAssumptions.map((assump, idx) => (
            <li key={idx} className="leading-relaxed">
              {assump}
            </li>
          ))}
        </ul>
      </div>

      {/* Accessible Data Table Toggle (WCAG 2.2 AA) */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDataTable(!showDataTable)}
          className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
          aria-expanded={showDataTable}
          aria-controls="epidemic-surge-data-table"
        >
          <div className="flex items-center gap-2">
            <TableIcon className="w-4 h-4 text-slate-500" />
            <span>Accessible Projection Data Table (Screen Readers & Numerical Inspection)</span>
          </div>
          {showDataTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showDataTable && (
          <div id="epidemic-surge-data-table" className="p-3 max-h-48 overflow-y-auto">
            <table className="w-full text-left text-xs border-collapse" aria-label="Surge Demand and Stock Cover Table">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  <th scope="col" className="py-1 px-2 font-medium">Timeline</th>
                  <th scope="col" className="py-1 px-2 font-medium">Type</th>
                  <th scope="col" className="py-1 px-2 font-medium">Demand (Units/day)</th>
                  <th scope="col" className="py-1 px-2 font-medium">95% Uncertainty Range</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                <tr>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">Day -7</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-300">Observed History</td>
                  <td className="py-1 px-2 font-bold">{observedRunRate}</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">Empirical (±0)</td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-indigo-600 dark:text-indigo-400 font-bold">Day 0 (T0)</td>
                  <td className="py-1 px-2 text-indigo-600 dark:text-indigo-300 font-semibold">Surveillance Current</td>
                  <td className="py-1 px-2 font-bold">{observedRunRate}</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">Observed baseline</td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-rose-600 dark:text-rose-400">Day 4</td>
                  <td className="py-1 px-2 text-rose-600 dark:text-rose-300">Modelled Surge</td>
                  <td className="py-1 px-2 font-bold">{Math.round(observedRunRate * 1.8)}</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">
                    {Math.round(observedRunRate * 1.8 * resolvedUncertainty.lowerBoundMultiplier)} -{" "}
                    {Math.round(observedRunRate * 1.8 * resolvedUncertainty.upperBoundMultiplier)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-rose-600 dark:text-rose-400 font-bold">Day 7</td>
                  <td className="py-1 px-2 text-rose-600 dark:text-rose-300 font-bold">Projected Peak</td>
                  <td className="py-1 px-2 font-bold">{Math.round(activeScenario.peakDailyDemand)}</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">
                    {Math.round(activeScenario.peakDailyDemand * resolvedUncertainty.lowerBoundMultiplier)} -{" "}
                    {Math.round(activeScenario.peakDailyDemand * resolvedUncertainty.upperBoundMultiplier)}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">Day 14</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-300">Horizon</td>
                  <td className="py-1 px-2 font-bold">{Math.round(activeScenario.peakDailyDemand * 0.65)}</td>
                  <td className="py-1 px-2 text-slate-600 dark:text-slate-400">
                    {Math.round(activeScenario.peakDailyDemand * 0.65 * resolvedUncertainty.lowerBoundMultiplier)} -{" "}
                    {Math.round(activeScenario.peakDailyDemand * 0.65 * resolvedUncertainty.upperBoundMultiplier)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Prepositioning Proposals */}
      {prepositionProposals.length > 0 && (
        <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40">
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
                  <span className="text-slate-500 ml-2">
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
