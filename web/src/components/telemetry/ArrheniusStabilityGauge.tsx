import React from "react";
import { Activity, AlertTriangle, ShieldCheck, Clock, Flame } from "lucide-react";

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
}: ArrheniusStabilityGaugeProps) {
  const isQuarantine = quarantineRequired || recommendedAction === "MANDATORY_QUARANTINE";
  const isPriority = recommendedAction === "PRIORITY_CONSUMPTION";
  const isOptimal = recommendedAction === "ACCEPT" && !isQuarantine;

  const badgeStyle = isQuarantine
    ? { bg: "#fee2e2", text: "#991b1b", border: "#f87171" }
    : isPriority
    ? { bg: "#fef3c7", text: "#92400e", border: "#fcd34d" }
    : { bg: "#d1fae5", text: "#065f46", border: "#6ee7b7" };

  return (
    <div
      role="region"
      aria-label="Arrhenius Chemical Stability Kinetics Gauge"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm transition-all"
      style={{ borderColor: badgeStyle.border }}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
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
              Batch: <span className="font-mono font-medium">{batchNumber}</span> - {medicineName}
            </p>
          </div>
        </div>
        <span
          className="px-3 py-1 text-xs font-semibold rounded-full border"
          style={{ background: badgeStyle.bg, color: badgeStyle.text, borderColor: badgeStyle.border }}
        >
          {recommendedAction.replace("_", " ")}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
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
            <Flame className="w-4 h-4 text-amber-500 inline" />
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
            <Clock className="w-4 h-4 text-slate-500 inline" />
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
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {sampleCount}
            </span>
            <span className="text-xs text-slate-500">points</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Ea: {activationEnergyKjMol} kJ/mol</span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 text-xs text-slate-500">
        <p className="leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-300">Non-Clinical Operational Boundary:</strong> Kinetic evaluation calculates thermodynamic degradation metrics only. Product release or disposal remains subject to Quality Control (QC) and Pharmacist authorization.
        </p>
      </div>
    </div>
  );
}

