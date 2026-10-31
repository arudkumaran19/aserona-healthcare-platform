import React from 'react';
import { BrainCircuit, Sparkles } from 'lucide-react';

interface MullingIndicatorProps {
  phaseText?: string;
  subagentName?: string;
}

export const MullingThinkingIndicator: React.FC<MullingIndicatorProps> = ({
  phaseText = 'Synthesizing operational strategy...',
  subagentName,
}) => {
  return (
    <div className="flex items-start gap-3 my-3 max-w-2xl">
      {/* Animated Brain Icon Container with Glow */}
      <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-linear-to-tr from-blue-600 to-indigo-600 text-white shadow-md shrink-0 animate-pulse">
        <BrainCircuit size={16} />
        <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-300"></span>
        </span>
      </div>

      {/* Mulling Shimmer Card */}
      <div className="flex-1 bg-white/90 backdrop-blur-md border border-blue-200/80 rounded-2xl p-4 shadow-xs space-y-2.5 overflow-hidden relative">
        {/* Shimmer sweep effect */}
        <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-linear-to-r from-transparent via-blue-50/50 to-transparent pointer-events-none" />

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-blue-900">
            <Sparkles size={13} className="text-blue-600 animate-spin" />
            <span>{phaseText}</span>
          </div>
          {subagentName && (
            <span className="text-[10px] font-mono font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
              {subagentName}
            </span>
          )}
        </div>

        {/* Multi-line Skeleton Shimmer */}
        <div className="space-y-1.5 pt-1">
          <div className="h-2 bg-slate-100 rounded-full w-5/6 animate-pulse" />
          <div className="h-2 bg-slate-100 rounded-full w-4/6 animate-pulse" />
          <div className="h-2 bg-slate-100 rounded-full w-3/6 animate-pulse" />
        </div>
      </div>
    </div>
  );
};

