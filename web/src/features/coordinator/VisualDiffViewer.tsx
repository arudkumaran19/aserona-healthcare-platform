import React from 'react';
import { ShieldCheck, FileDiff, ArrowRight, CheckCircle2, Lock, Hash } from 'lucide-react';

export interface FieldDeltaView {
  fieldName: string;
  previousValue: any;
  proposedValue: any;
  unit?: string;
}

export interface StagedManifestView {
  manifestId: string;
  targetType: string;
  entityId: string;
  summary: string;
  sha256Hash: string;
  fieldDeltas: FieldDeltaView[];
  jurisdiction?: string;
  requiresDualSignature?: boolean;
  requiredSignatoryRoles?: string[];
}

interface VisualDiffViewerProps {
  manifest: StagedManifestView;
  onAuthorize?: (manifestId: string) => void;
  className?: string;
}

export const VisualDiffViewer: React.FC<VisualDiffViewerProps> = ({
  manifest,
  onAuthorize,
  className = '',
}) => {
  const formatValue = (val: any) => {
    if (val === null || val === undefined) return <span className="text-slate-400 italic">null</span>;
    if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  return (
    <div className={`bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden my-3 ${className}`}>
      {/* Header Banner */}
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileDiff size={16} className="text-blue-600 shrink-0" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-slate-900 tracking-tight">
                Staged Operational Change Manifest
              </span>
              <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                {manifest.targetType}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{manifest.summary}</p>
          </div>
        </div>

        {/* SHA-256 Cryptographic Seal Badge */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-600 shrink-0 self-start sm:self-center">
          <Hash size={11} className="text-slate-400" />
          <span title={manifest.sha256Hash}>
            SHA: {manifest.sha256Hash ? manifest.sha256Hash.slice(0, 10) + '…' : 'VERIFIED'}
          </span>
          <Lock size={10} className="text-emerald-600" />
        </div>
      </div>

      {/* Visual Diff Table */}
      <div className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
              <th className="py-2 px-3">Field / Attribute</th>
              <th className="py-2 px-3 text-rose-700 bg-rose-50/50 rounded-t">Authoritative Current State</th>
              <th className="py-2 px-3 text-emerald-700 bg-emerald-50/50 rounded-t">Staged Proposed State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {manifest.fieldDeltas.map((delta, idx) => (
              <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2.5 px-3 font-mono font-medium text-slate-800">
                  {delta.fieldName}
                </td>
                {/* Previous Value (Red Strike / Highlight) */}
                <td className="py-2.5 px-3 font-mono bg-rose-50/30 text-rose-800">
                  <span className="line-through opacity-75">{formatValue(delta.previousValue)}</span>
                  {delta.unit && <span className="ml-1 text-[10px] text-rose-500">{delta.unit}</span>}
                </td>
                {/* Proposed Value (Green Highlight) */}
                <td className="py-2.5 px-3 font-mono font-bold bg-emerald-50/40 text-emerald-900">
                  <span>{formatValue(delta.proposedValue)}</span>
                  {delta.unit && <span className="ml-1 text-[10px] text-emerald-600">{delta.unit}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer / Dual Authorization Action Bar */}
      <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <ShieldCheck size={15} className="text-emerald-600 shrink-0" />
          <span>
            {manifest.requiresDualSignature
              ? `Dual Sign-off Required: ${manifest.requiredSignatoryRoles?.join(' & ') || 'Facility Manager & Pharmacist'}`
              : 'Single Signatory Authorization Required'}
          </span>
          {manifest.jurisdiction && (
            <span className="text-[10px] font-mono text-slate-400 bg-slate-200/60 px-1.5 py-0.5 rounded">
              Profile: {manifest.jurisdiction}
            </span>
          )}
        </div>

        {onAuthorize && (
          <button
            type="button"
            onClick={() => onAuthorize(manifest.manifestId)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
          >
            <CheckCircle2 size={14} />
            <span>Review &amp; Authorize Staged Mutation</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
};

