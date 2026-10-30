import React, { useState } from 'react';
import { Play, AlertTriangle, ShieldCheck, TrendingDown, Layers, Info, CheckCircle2 } from 'lucide-react';

export interface SimulationDayDataPoint {
  dayIndex: number;
  date: string;
  baselineStock: number;
  shockStock: number;
  mitigatedStock: number;
}

export interface SupplyShockScenarioData {
  runId?: string;
  scenarioName: string;
  disruptionType: string;
  baselineRunwayDays: number;
  shockRunwayDays: number;
  daysLost: number;
  stockoutOccurred: boolean;
  estimatedStockoutDay?: number | null;
  projectedShortfallUnits: number;
  facilitiesAffectedCount: number;
  dailyProjections?: SimulationDayDataPoint[];
  recommendedMitigation: string;
  mitigationEffectivenessScore: number;
  simulatedNotice?: string;
}

export const SupplyShockScenarioBuilder: React.FC<{ data?: SupplyShockScenarioData } & Partial<SupplyShockScenarioData>> = (props) => {
  const d = props.data || props;
  const projections = d.dailyProjections || [];

  return (
    <div className="my-3 rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
      {/* Prominent Simulation Warning Banner */}
      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-semibold uppercase tracking-wider">
        <Info className="h-4 w-4 shrink-0 text-amber-500" />
        <span>SIMULATION ONLY - NOT LIVE OPERATIONAL DATA</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div>
          <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
            <span>{d.scenarioName || 'Supply-Shock Stress Test'}</span>
            <span className="text-xs bg-muted px-2 py-0.5 rounded text-muted-foreground font-mono">
              {d.disruptionType}
            </span>
          </h3>
          <p className="text-xs text-muted-foreground">Prospective disruption impact assessment & mitigation simulation</p>
        </div>
        <div className="flex items-center gap-2">
          {d.stockoutOccurred ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/30">
              Stockout Day {d.estimatedStockoutDay ?? '?'}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
              Resilient Buffer Maintained
            </span>
          )}
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Baseline Runway</span>
          <div className="text-base font-bold text-foreground">{d.baselineRunwayDays} days</div>
          <span className="text-[10px] text-muted-foreground">Normal consumption</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Shock Runway</span>
          <div className="text-base font-bold text-rose-500">{d.shockRunwayDays} days</div>
          <span className="text-[10px] text-rose-400">-{d.daysLost} days lost</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Shortfall Units</span>
          <div className="text-base font-bold text-foreground">{d.projectedShortfallUnits}</div>
          <span className="text-[10px] text-muted-foreground">Cumulative deficit</span>
        </div>
        <div className="p-3 rounded-lg bg-muted/30 border border-border/40 space-y-1">
          <span className="text-muted-foreground text-[11px]">Facilities Affected</span>
          <div className="text-base font-bold text-foreground">{d.facilitiesAffectedCount}</div>
          <span className="text-[10px] text-muted-foreground">Regional scope</span>
        </div>
      </div>

      {/* Trajectory comparison summary */}
      {projections.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-semibold text-foreground">30-Day Simulated Trajectory Preview:</span>
          <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] bg-muted/20 p-2.5 rounded-lg border border-border/30">
            {projections.filter((_, idx) => idx % 6 === 0).map((pt) => (
              <div key={pt.dayIndex} className="space-y-1">
                <span className="text-muted-foreground font-mono">Day {pt.dayIndex}</span>
                <div className="text-emerald-500 font-semibold">{pt.baselineStock}u</div>
                <div className="text-rose-500 font-semibold">{pt.shockStock}u</div>
                <div className="text-primary font-semibold">{pt.mitigatedStock}u</div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Baseline</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Shock Trajectory</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" /> Mitigated Trajectory</span>
          </div>
        </div>
      )}

      {/* Recommended Mitigation Strategy */}
      <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 text-xs text-foreground space-y-1">
        <div className="font-semibold text-primary flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>Recommended Evidence-Backed Mitigation Strategy</span>
        </div>
        <p className="leading-relaxed text-muted-foreground">{d.recommendedMitigation}</p>
      </div>
    </div>
  );
};

