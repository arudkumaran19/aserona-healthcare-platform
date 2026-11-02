import React from "react";
import { Activity, AlertTriangle, ShieldCheck, Clock, Flame, Gauge } from "lucide-react";

export interface ArrheniusStabilityGaugeProps {
  batchNumber: string;
  medicineName: string;
  meanKineticTempCelsius: number;
  accelerationFactor: number;
  equivalentHoursLost: number;
  recommendedAction: "ACCEPT" | "PRIORITY_CONSUMPTION" | "MANDATORY_QUARANTINE" | "INVESTIGATE";
  quarantineRequired: boolean;
  activationEnergyKjMol?: number;
  sampleCount?: number;
  remainingStabilityPct?: number;
  totalExcursionMinutes?: number;
  projectedRemainingShelfDays?: number;
}

export function ArrheniusStabilityGauge({
  batchNumber,
  medicineName,
  meanKineticTempCelsius,
  accelerationFactor,
  equivalentHoursLost,
  recommendedAction,
  quarantineRequired,
  activationEnergyKjMol = 83.14,
  sampleCount = 24,
  remainingStabilityPct,
  totalExcursionMinutes,
  projectedRemainingShelfDays,
}: ArrheniusStabilityGaugeProps) {
  const isQuarantine = quarantineRequired || recommendedAction === "MANDATORY_QUARANTINE";
  const isPriority = recommendedAction === "PRIORITY_CONSUMPTION";
  const isOptimal = recommendedAction === "ACCEPT" && !isQuarantine;

  // Dynamic potency estimation from kinetic parameters if not explicitly provided
  const computedPotency = remainingStabilityPct !== undefined
    ? remainingStabilityPct
    : Math.max(0, Math.min(100, Math.round(100 - (equivalentHoursLost * 0.45))));

  // Dynamic color shift based on clinical stability thresholds (>90% Emerald, 80-90% Amber, <80% Crimson)
  const potencyColor = computedPotency >= 90
    ? { stroke: "#10b981", text: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/30" }
    : computedPotency >= 80
    ? { stroke: "#f59e0b", text: "text-amber-700 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30" }
    : { stroke: "#ef4444", text: "text-rose-700 dark:text-rose-400", bg: "bg-rose-50 dark:bg-rose-950/30" };

  const badgeStyle = isQuarantine
    ? { bg: "#fee2e2", text: "#991b1b", border: "#f87171" }
    : isPriority
    ? { bg: "#fef3c7", text: "#92400e", border: "#fcd34d" }
    : { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7" };

  // Radial arc stroke calculations
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (computedPotency / 100) * (circumference * 0.75);

  return (
    <div
      role="region"
      aria-label="Arrhenius Chemical Stability Kinetics Gauge"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm transition-all space-y-4"
      style={{ borderColor: badgeStyle.border }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-xs"
            style={{ background: badgeStyle.bg, color: badgeStyle.text }}
          >
            {isQuarantine ? (
              <AlertTriangle className="w-5 h-5" />
            ) : isPriority ? (
              <Activity className="w-5 h-5" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Arrhenius Thermal Degradation Kinetics
            </h4>
            <p className="text-xs text-slate-500">
              Batch: <span className="font-mono font-medium">{batchNumber}</span> | {medicineName}
            </p>
          </div>
        </div>
        <span
          className="px-3 py-1 text-xs font-semibold rounded-full border shadow-2xs"
          style={{ background: badgeStyle.bg, color: badgeStyle.text, borderColor: badgeStyle.border }}
        >
          {recommendedAction.replace("_", " ")}
        </span>
      </div>

      {/* Main Visualizer Area: Radial SVG Stability Arc alongside telemetry grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* Radial Arc Stability Meter */}
        <div className="flex items-center justify-center p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <div className="relative flex items-center justify-center">
            <svg className="w-28 h-28 transform -rotate-135" viewBox="0 0 100 100">
              {/* Background Track */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke="currentColor"
                strokeWidth="8"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * 0.25}
                className="text-slate-200 dark:text-slate-700"
                strokeLinecap="round"
              />
              {/* Dynamic Potency Arc */}
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke={potencyColor.stroke}
                strokeWidth="8"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xl font-extrabold font-mono text-slate-900 dark:text-slate-100">
                {computedPotency.toFixed(1)}%
              </span>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                Viable Potency
              </span>
            </div>
          </div>
        </div>

        {/* Core MKT & Excursion Metrics */}
        <div className="md:col-span-2 grid grid-cols-2 gap-3">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Mean Kinetic Temp (MKT)
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                {meanKineticTempCelsius.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500">deg C</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">USP / WHO GDP Annex 5</span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Acceleration Factor
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <Flame className="w-4 h-4 text-amber-500 inline mr-1" />
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                {accelerationFactor.toFixed(2)}x
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">vs 4.0 deg C baseline</span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Storage Shelf-Life Lost
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <Clock className="w-4 h-4 text-slate-500 inline mr-1" />
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                {equivalentHoursLost.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500">hrs</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">Equivalent degradation</span>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Telemetry Samples
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <Gauge className="w-4 h-4 text-slate-400 inline mr-1" />
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                {sampleCount}
              </span>
              <span className="text-xs text-slate-500">points</span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">Ea: {activationEnergyKjMol} kJ/mol</span>
          </div>
        </div>
      </div>

      {/* Non-Clinical Operational Boundary Note */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 text-xs text-slate-500">
        <p className="leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-300">Non-Clinical Operational Boundary:</strong> Kinetic evaluation calculates thermodynamic degradation metrics only. Product release or disposal remains subject to Quality Control (QC) and Pharmacist authorization.
        </p>
      </div>
    </div>
  );
}
