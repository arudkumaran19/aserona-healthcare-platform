import React, { useState } from 'react';
import {
  Activity,
  Briefcase,
  Truck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import type {
  ScenarioDomainType,
  ScenarioDefinition,
} from '@/fixtures/supportingDomainFixtures';
import {
  MOCK_EPIDEMIC_SCENARIOS,
  MOCK_SUPPLIER_SCENARIOS,
  MOCK_ROUTE_SCENARIOS,
} from '@/fixtures/supportingDomainFixtures';

export interface ScenarioComparisonPanelProps {
  domain?: ScenarioDomainType;
  scenarios?: ScenarioDefinition[];
  activeBaselineId?: string;
  activeComparisonId?: string;
  onSelectBaseline?: (id: string) => void;
  onSelectComparison?: (id: string) => void;
  onApplyScenarioProposal?: (scenarioId: string) => Promise<void> | void;
  className?: string;
}

export const ScenarioComparisonPanel: React.FC<ScenarioComparisonPanelProps> = ({
  domain: initialDomain = 'EPIDEMIC_SURGE',
  scenarios: scenariosProp,
  activeBaselineId: baselineIdProp,
  activeComparisonId: comparisonIdProp,
  onSelectBaseline: _onSelectBaseline,
  onSelectComparison: _onSelectComparison,
  onApplyScenarioProposal,
  className = '',
}) => {
  const [selectedDomain, setSelectedDomain] = useState<ScenarioDomainType>(initialDomain);

  // Scenarios per domain
  const availableScenarios =
    scenariosProp ||
    (selectedDomain === 'EPIDEMIC_SURGE'
      ? MOCK_EPIDEMIC_SCENARIOS
      : selectedDomain === 'SUPPLIER_DISRUPTION'
      ? MOCK_SUPPLIER_SCENARIOS
      : MOCK_ROUTE_SCENARIOS);

  const [selectedBaselineId, setSelectedBaselineId] = useState<string>(
    baselineIdProp || availableScenarios.find((s) => s.isBaseline)?.id || availableScenarios[0]?.id || ''
  );
  const [selectedComparisonId, setSelectedComparisonId] = useState<string>(
    comparisonIdProp || availableScenarios.find((s) => !s.isBaseline)?.id || availableScenarios[1]?.id || ''
  );

  const baseline = availableScenarios.find((s) => s.id === selectedBaselineId) || availableScenarios[0];
  const comparison = availableScenarios.find((s) => s.id === selectedComparisonId) || availableScenarios[1];

  const [isApplying, setIsApplying] = useState(false);

  const handleApply = async () => {
    if (!comparison || !onApplyScenarioProposal) return;
    setIsApplying(true);
    try {
      await onApplyScenarioProposal(comparison.id);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="What-If Scenario Simulation & Comparison Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header & Domain Switcher */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 block mb-0.5">
            What-If Scenario Simulation &amp; Optimization
          </span>
          <h3 className="text-base font-semibold text-slate-900">
            Comparative Scenario Impact Analysis
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Empirical baseline telemetry contrasted against deterministic projections with transparent parameter disclosures.
          </p>
        </div>

        {/* Domain Tabs */}
        <div className="flex items-center gap-1 bg-slate-200/60 p-1 rounded-lg">
          {(
            [
              { id: 'EPIDEMIC_SURGE', label: 'Epidemic Surge (SEIR)', icon: Activity },
              { id: 'SUPPLIER_DISRUPTION', label: 'Supplier Disruption', icon: Briefcase },
              { id: 'ROUTE_CONSOLIDATION', label: 'Route Consolidation', icon: Truck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isSelected = selectedDomain === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedDomain(item.id);
                  const nextScenarios =
                    item.id === 'EPIDEMIC_SURGE'
                      ? MOCK_EPIDEMIC_SCENARIOS
                      : item.id === 'SUPPLIER_DISRUPTION'
                      ? MOCK_SUPPLIER_SCENARIOS
                      : MOCK_ROUTE_SCENARIOS;
                  setSelectedBaselineId(nextScenarios[0]?.id || '');
                  setSelectedComparisonId(nextScenarios[1]?.id || '');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon size={13} />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Side-by-Side Scenario Cards */}
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Baseline Card (Solid border, Observed data) */}
        {baseline && (
          <div className="p-4 rounded-lg border-2 border-slate-300 bg-white flex flex-col gap-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-800 border border-slate-300">
                  Observed Baseline
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {baseline.confidenceIntervalPct}% CI
                </span>
              </div>
              <span className="text-xs font-bold text-slate-500">SOLID INDICATOR</span>
            </div>

            <h4 className="text-sm font-bold text-slate-900">{baseline.name}</h4>

            {/* Parameters */}
            <div className="p-2.5 bg-slate-50 rounded border border-slate-200 space-y-1 text-xs">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Baseline Parameters
              </span>
              {Object.entries(baseline.parameters).map(([k, v]) => (
                <div key={k} className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-600">{k}:</span>
                  <span className="font-semibold text-slate-900">{v}</span>
                </div>
              ))}
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {baseline.metrics.stockCoverDays !== undefined && (
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Stock Cover</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">
                    {baseline.metrics.stockCoverDays} days
                  </span>
                </div>
              )}
              {baseline.metrics.totalCostUsd !== undefined && (
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Total Cost</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">
                    ${baseline.metrics.totalCostUsd.toLocaleString()}
                  </span>
                </div>
              )}
              {baseline.metrics.co2eKg !== undefined && (
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Transport CO2e</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">
                    {baseline.metrics.co2eKg} kg
                  </span>
                </div>
              )}
              {baseline.metrics.riskScore !== undefined && (
                <div className="p-2 bg-slate-50 rounded border border-slate-200">
                  <span className="text-[10px] text-slate-500 block">Risk Score</span>
                  <span className="font-bold text-slate-900 text-sm tabular-nums">
                    {baseline.metrics.riskScore} / 100
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Simulated Comparison Card (Dashed border, (SIMULATED) badges) */}
        {comparison && (
          <div className="p-4 rounded-lg border-2 border-dashed border-indigo-400 bg-indigo-50/20 flex flex-col gap-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-indigo-100 text-indigo-900 border border-dashed border-indigo-400 flex items-center gap-1">
                  <Sparkles size={11} />
                  (SIMULATED) PROJECTION
                </span>
                <span className="text-[11px] text-indigo-700 font-mono">
                  {comparison.confidenceIntervalPct}% CI Modelled
                </span>
              </div>
              <span className="text-xs font-bold text-indigo-600 font-mono">DASHED INDICATOR</span>
            </div>

            <h4 className="text-sm font-bold text-indigo-950">{comparison.name}</h4>

            {/* Parameters */}
            <div className="p-2.5 bg-white rounded border border-dashed border-indigo-200 space-y-1 text-xs">
              <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider block mb-1">
                Simulation Model Parameters (SIMULATED)
              </span>
              {Object.entries(comparison.parameters).map(([k, v]) => (
                <div key={k} className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-600">{k}:</span>
                  <span className="font-semibold text-slate-900">{v}</span>
                </div>
              ))}
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {comparison.metrics.stockCoverDays !== undefined && (
                <div className="p-2 bg-white rounded border border-dashed border-indigo-200">
                  <span className="text-[10px] text-slate-500 block">Stock Cover (SIMULATED)</span>
                  <span className="font-bold text-indigo-950 text-sm tabular-nums">
                    {comparison.metrics.stockCoverDays} days
                  </span>
                </div>
              )}
              {comparison.metrics.totalCostUsd !== undefined && (
                <div className="p-2 bg-white rounded border border-dashed border-indigo-200">
                  <span className="text-[10px] text-slate-500 block">Total Cost (SIMULATED)</span>
                  <span className="font-bold text-indigo-950 text-sm tabular-nums">
                    ${comparison.metrics.totalCostUsd.toLocaleString()}
                  </span>
                </div>
              )}
              {comparison.metrics.co2eKg !== undefined && (
                <div className="p-2 bg-white rounded border border-dashed border-indigo-200">
                  <span className="text-[10px] text-slate-500 block">Transport CO2e (SIMULATED)</span>
                  <span className="font-bold text-emerald-800 text-sm tabular-nums">
                    {comparison.metrics.co2eKg} kg
                  </span>
                </div>
              )}
              {comparison.metrics.riskScore !== undefined && (
                <div className="p-2 bg-white rounded border border-dashed border-indigo-200">
                  <span className="text-[10px] text-slate-500 block">Risk Score (SIMULATED)</span>
                  <span className="font-bold text-indigo-950 text-sm tabular-nums">
                    {comparison.metrics.riskScore} / 100
                  </span>
                </div>
              )}
            </div>

            {/* Apply Proposal Button */}
            {onApplyScenarioProposal && (
              <div className="pt-2 border-t border-indigo-100 flex justify-end">
                <button
                  type="button"
                  onClick={handleApply}
                  disabled={isApplying}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-sm flex items-center gap-1.5"
                >
                  <CheckCircle2 size={13} />
                  {isApplying ? 'Applying Proposal...' : 'Stage This Proposal'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Strict Time-Series & Points Differentiation Display */}
      {comparison && comparison.timeSeries.length > 0 && (
        <div className="p-4 border-t border-slate-200 space-y-2">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Trajectory Observation vs Simulation Points
          </h4>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {comparison.timeSeries.map((pt, idx) => (
              <div
                key={idx}
                className={`p-2 rounded text-xs min-w-[120px] flex flex-col font-mono ${
                  pt.isObserved
                    ? 'bg-slate-100 border-2 border-slate-400 text-slate-900'
                    : 'bg-indigo-50/60 border-2 border-dashed border-indigo-300 text-indigo-950'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <span className="text-slate-500">{pt.date}</span>
                  <span
                    className={`font-sans font-bold px-1 rounded text-[9px] ${
                      pt.isObserved ? 'bg-slate-200 text-slate-800' : 'bg-indigo-200 text-indigo-900'
                    }`}
                  >
                    {pt.isObserved ? 'OBSERVED' : '(SIMULATED)'}
                  </span>
                </div>
                <span className="text-sm font-bold tabular-nums">{pt.value}</span>
                {pt.confidenceMin !== undefined && pt.confidenceMax !== undefined && (
                  <span className="text-[10px] text-slate-500 mt-0.5">
                    [{pt.confidenceMin} – {pt.confidenceMax}]
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ScenarioComparisonPanel;
