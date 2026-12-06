import React from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import type { ActionButton } from './dynamicCanvasTypes';

interface ActionGateProps {
  requiredRole?: string;
  explanation?: string;
  actions: ActionButton[];
  localState: Record<string, unknown>;
  onExecuteAction: (actionId: string, resolvedPayload: Record<string, unknown>) => void;
}

export const ActionGatePrimitive: React.FC<ActionGateProps> = ({
  requiredRole = 'FacilityManager',
  explanation,
  actions,
  localState,
  onExecuteAction,
}) => {
  const resolvePayload = (mapping?: Record<string, string>): Record<string, unknown> => {
    if (!mapping) return {};
    const resolved: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(mapping)) {
      if (typeof val === 'string' && val.startsWith('$')) {
        const stateKey = val.slice(1);
        resolved[key] = localState[stateKey] ?? null;
      } else {
        resolved[key] = val;
      }
    }
    return resolved;
  };

  const getButtonStyles = (variant?: string) => {
    switch (variant) {
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-700 text-white';
      case 'secondary':
        return 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300';
      case 'outline':
        return 'bg-transparent hover:bg-blue-50 text-blue-700 border border-blue-300';
      default:
        return 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs';
    }
  };

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">Governance Gate:</span>
          <span className="text-[11px] font-mono bg-slate-200/70 text-slate-800 px-2 py-0.5 rounded">
            Role: {requiredRole}
          </span>
        </div>

        {actions.some((a) => a.requiresDualSignature) && (
          <span className="text-[11px] font-medium text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded flex items-center gap-1">
            <ShieldCheck size={12} /> Dual Electronic Sign-off Required
          </span>
        )}
      </div>

      {explanation && (
        <p className="text-xs text-slate-600 leading-relaxed italic">{explanation}</p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {actions.map((act) => (
          <button
            key={act.actionId}
            onClick={() => onExecuteAction(act.actionId, resolvePayload(act.payloadMapping))}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${getButtonStyles(
              act.variant
            )}`}
          >
            <span>{act.label}</span>
            <ArrowRight size={13} />
          </button>
        ))}
      </div>
    </div>
  );
};

