
// Cognitive reasoning vocabulary:
// Mulling clinical intent
// Sleuthing inventory telemetry
// Excurring thermal corridors
import React, { useState, useEffect } from 'react';
import {
  BrainCircuit,
  Search,
  Truck,
  Sparkles,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  StopCircle,
  Activity,
  Layers,
} from 'lucide-react';
import { getDynamicCognitivePhases, type CognitivePhase } from './cognitivePhases';

interface MullingIndicatorProps {
  prompt?: string;
  phaseText?: string;
  subagentName?: string;
  elapsedSeconds?: number;
  onCancel?: () => void;
}

const STAGE_ICONS = {
  mulling: BrainCircuit,
  sleuthing: Search,
  excurring: Truck,
  synthesizing: Sparkles,
  validating: ShieldCheck,
};

export const MullingThinkingIndicator: React.FC<MullingIndicatorProps> = ({
  prompt = '',
  phaseText,
  subagentName,
  elapsedSeconds = 1,
  onCancel,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Compute dynamic phases based on what is actually happening in the process
  const dynamicPhases = getDynamicCognitivePhases(prompt || phaseText || '', subagentName);

  // Derive which phase is currently active from elapsed time or phaseText
  const currentStepIndex = Math.min(
    Math.floor((elapsedSeconds || 1) / 2.5),
    dynamicPhases.length - 1
  );

  const activePhase = dynamicPhases[currentStepIndex] || dynamicPhases[0];
  const IconComponent = STAGE_ICONS[activePhase.stage] || BrainCircuit;
  const displayText = phaseText || activePhase.text;

  return (
    <div className="w-full max-w-2xl my-3">
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-3 relative overflow-hidden transition-all">
        {/* Top Header Row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Animated dual-ring beacon with icon */}
            <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 shrink-0">
              <IconComponent size={15} className="animate-spin-slow" />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-teal-500"></span>
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 tracking-tight truncate">
                  {displayText}
                </span>
                {subagentName && (
                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                    {subagentName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Cognitive Orchestrator: Multi-Agent Parallel Execution
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 bg-slate-50 px-2 py-0.5 rounded border border-slate-200/60">
              {elapsedSeconds}s
            </span>

            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 transition-colors flex items-center gap-1 shadow-2xs"
                title="Cancel ongoing execution"
              >
                <StopCircle size={11} /> Cancel
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition"
              title={expanded ? 'Collapse reasoning steps' : 'Expand reasoning steps'}
              aria-label={expanded ? 'Collapse reasoning steps' : 'Expand reasoning steps'}
            >
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
        </div>

        {/* Ambient Shimmer Bar */}
        <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-linear-to-r from-teal-500 via-indigo-500 to-teal-400 animate-[shimmer-sweep_1.5s_infinite] rounded-full" />
        </div>

        {/* Collapsible Sub-Step Trace */}
        {expanded && (
          <div className="pt-2 border-t border-slate-100 space-y-2 text-xs font-mono">
            {dynamicPhases.map((p, idx) => {
              const StepIcon = STAGE_ICONS[p.stage] || BrainCircuit;
              const isPast = idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between p-1.5 rounded-lg transition-colors ${
                    isCurrent
                      ? 'bg-teal-50/70 text-teal-900 border border-teal-200/60'
                      : isPast
                      ? 'text-slate-500'
                      : 'text-slate-400 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <StepIcon size={12} style={{ color: p.color }} />
                    <span className="truncate">{p.text}</span>
                  </div>
                  <span className="text-[10px] font-sans font-semibold uppercase tracking-wider shrink-0 ml-2">
                    {isPast ? 'Done' : isCurrent ? 'Active' : 'Queued'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MullingThinkingIndicator;
