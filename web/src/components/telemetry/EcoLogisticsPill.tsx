import React from "react";
import { Leaf, Truck, TrendingDown, Percent, CheckCircle2 } from "lucide-react";

export interface EcoLogisticsPillProps {
  carbonEmissionsSavedKg: number;
  vehicleCapacityUtilizationPct: number;
  efficiencyScore?: number;
  milkRunSavingsPct?: number;
  routeCount?: number;
  compact?: boolean;
}

export function EcoLogisticsPill({
  carbonEmissionsSavedKg,
  vehicleCapacityUtilizationPct,
  efficiencyScore = 92.5,
  milkRunSavingsPct = 28.0,
  routeCount = 3,
  compact = false,
}: EcoLogisticsPillProps) {
  const isHighEfficiency = efficiencyScore >= 85.0;

  if (compact) {
    return (
      <span
        role="status"
        aria-label={`EcoLogistics: ${carbonEmissionsSavedKg.toFixed(1)}kg CO2e emissions saved`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shadow-2xs"
      >
        <Leaf className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>-{carbonEmissionsSavedKg.toFixed(1)} kg CO2e</span>
      </span>
    );
  }

  return (
    <div
      role="region"
      aria-label="EcoLogistics Green Freight & Carbon Efficiency Badge"
      className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-r from-emerald-50/80 to-teal-50/50 dark:from-emerald-950/20 dark:to-teal-950/10 shadow-xs space-y-3"
    >
      <div className="flex items-center justify-between pb-2 border-b border-emerald-100 dark:border-emerald-900/40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
            <Leaf className="w-4 h-4" />
          </div>
          <div>
            <h5 className="text-xs font-bold text-emerald-950 dark:text-emerald-100">
              EcoLogistics Green Freight & Milk-Run Efficiency
            </h5>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
              Consolidated Multi-Depot Freight Routing
            </p>
          </div>
        </div>

        <span className="px-2.5 py-0.5 text-[10px] font-extrabold uppercase rounded-full bg-emerald-600 text-white shadow-2xs">
          {isHighEfficiency ? "OPTIMAL ESG ROUTING" : "STANDARD ROUTING"}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100 dark:border-emerald-900/50">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
            CO2e Emissions Saved
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-600 inline" />
            <span className="text-base font-bold font-mono text-emerald-800 dark:text-emerald-300">
              {carbonEmissionsSavedKg.toFixed(1)}
            </span>
            <span className="text-[11px] text-slate-500">kg CO2e</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">vs point-to-point</span>
        </div>

        <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100 dark:border-emerald-900/50">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
            Vehicle Utilization
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <Truck className="w-3.5 h-3.5 text-teal-600 inline" />
            <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {vehicleCapacityUtilizationPct.toFixed(0)}%
            </span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Reefer truck cargo hold</span>
        </div>

        <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100 dark:border-emerald-900/50">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
            Freight Efficiency
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
            <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {efficiencyScore.toFixed(1)}
            </span>
            <span className="text-[11px] text-slate-500">/ 100</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Composite ESG score</span>
        </div>

        <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100 dark:border-emerald-900/50">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
            Fuel Spend Saved
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <Percent className="w-3.5 h-3.5 text-emerald-600 inline" />
            <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-400">
              {milkRunSavingsPct.toFixed(0)}%
            </span>
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Across {routeCount} depots</span>
        </div>
      </div>
    </div>
  );
}
