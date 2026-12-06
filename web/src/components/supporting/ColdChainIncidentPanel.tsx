import React, { useState, useEffect } from 'react';
import {
  Thermometer,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { ColdChainIncidentRecord } from '@/fixtures/supportingDomainFixtures';
import {
  MOCK_COLD_CHAIN_INCIDENTS,
  MOCK_STORAGE_POLICY,
  MOCK_STABILITY_EVIDENCE_VALIDATED,
} from '@/fixtures/supportingDomainFixtures';

export interface ColdChainIncidentPanelProps {
  incidents?: ColdChainIncidentRecord[];
  selectedIncidentId?: string;
  onSelectIncident?: (incidentId: string) => void;
  storagePolicy?: {
    name: string;
    minTempCelsius: number;
    maxTempCelsius: number;
    freezeSensitive: boolean;
    criticalHighCelsius?: number;
    criticalLowCelsius?: number;
    maxAllowableExcursionMinutes?: number;
  };
  stabilityEvidence?: {
    evidenceRef: string;
    dossierTitle: string;
    isAvailable: boolean;
    assessmentStatus:
      | 'VALIDATED_EVIDENCE_ATTACHED'
      | 'NO_VALIDATED_EVIDENCE'
      | 'STABILITY_ASSESSMENT_PENDING'
      | 'WITHIN_VALIDATED_BUDGET'
      | 'EXCEEDS_VALIDATED_TOLERANCE';
    summary?: string;
  };
  onResolveDisposition?: (
    incidentId: string,
    action: 'RELEASE' | 'DISPOSE' | 'PRIORITY_USE',
    notes: string
  ) => Promise<void> | void;
  canResolveDisposition?: boolean;
  className?: string;
}

export const ColdChainIncidentPanel: React.FC<ColdChainIncidentPanelProps> = ({
  incidents = MOCK_COLD_CHAIN_INCIDENTS,
  selectedIncidentId: selectedIncidentIdProp,
  onSelectIncident,
  storagePolicy = MOCK_STORAGE_POLICY,
  stabilityEvidence = MOCK_STABILITY_EVIDENCE_VALIDATED,
  onResolveDisposition,
  canResolveDisposition = true,
  className = '',
}) => {
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    selectedIncidentIdProp || incidents[0]?.incidentId || ''
  );
  const activeIncidentId = selectedIncidentIdProp || internalSelectedId;
  const currentIncident = incidents.find((inc) => inc.incidentId === activeIncidentId) || incidents[0];

  // Freeze Invalidation Guardrail:
  // If lowest temperature < 0.0C on a freeze-sensitive product, MKT kinetics are INVALID!
  const hasSubZeroFreeze = Boolean(
    currentIncident &&
      (currentIncident.isFreezeInvalidation ||
        (currentIncident.lowestTemperatureCelsius !== undefined && currentIncident.lowestTemperatureCelsius < 0.0))
  );

  const [dispositionAction, setDispositionAction] = useState<'RELEASE' | 'DISPOSE' | 'PRIORITY_USE'>(() =>
    hasSubZeroFreeze ? 'DISPOSE' : 'PRIORITY_USE'
  );
  const [dispositionNotes, setDispositionNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolvedIncidents, setResolvedIncidents] = useState<Record<string, { action: string; notes: string }>>({});

  // Synchronize disposition action state whenever hasSubZeroFreeze is true or active incident changes
  useEffect(() => {
    if (hasSubZeroFreeze) {
      setDispositionAction('DISPOSE');
    }
  }, [hasSubZeroFreeze, activeIncidentId]);

  const handleSelectIncident = (id: string) => {
    setInternalSelectedId(id);
    const targetIncident = incidents.find((inc) => inc.incidentId === id);
    const targetHasFreeze = Boolean(
      targetIncident &&
        (targetIncident.isFreezeInvalidation ||
          (targetIncident.lowestTemperatureCelsius !== undefined && targetIncident.lowestTemperatureCelsius < 0.0))
    );
    if (targetHasFreeze) {
      setDispositionAction('DISPOSE');
    }
    if (onSelectIncident) {
      onSelectIncident(id);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentIncident || !dispositionNotes.trim()) return;

    const effectiveAction: 'RELEASE' | 'DISPOSE' | 'PRIORITY_USE' = hasSubZeroFreeze
      ? 'DISPOSE'
      : dispositionAction;

    setIsSubmitting(true);
    try {
      if (onResolveDisposition) {
        await onResolveDisposition(currentIncident.incidentId, effectiveAction, dispositionNotes);
      }
      setResolvedIncidents((prev) => ({
        ...prev,
        [currentIncident.incidentId]: { action: effectiveAction, notes: dispositionNotes },
      }));
      setDispositionNotes('');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentIncident) {
    return (
      <div className={`p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-lg ${className}`}>
        No active cold chain incidents recorded.
      </div>
    );
  }

  // Missing Stability Evidence Guardrail:
  const isEvidenceMissing =
    !stabilityEvidence ||
    !stabilityEvidence.isAvailable ||
    stabilityEvidence.assessmentStatus === 'NO_VALIDATED_EVIDENCE';

  const resolvedInfo = resolvedIncidents[currentIncident.incidentId];

  return (
    <div
      role="region"
      aria-label="Cold Chain Excursion & GxP Disposition Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header & Incident Selector */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-xs font-bold uppercase rounded bg-indigo-100 text-indigo-900 border border-indigo-200 flex items-center gap-1">
              <Thermometer size={13} />
              USP &lt;1150&gt; MKT Excursion Monitor
            </span>
            <span className="text-xs font-mono text-slate-500">ID: {currentIncident.incidentId}</span>
          </div>
          <h3 className="text-base font-semibold text-slate-900 mt-1">
            {currentIncident.medicineName} (Lot {currentIncident.batchNumber})
          </h3>
          <span className="text-xs text-slate-600">
            {currentIncident.facilityName} | Zone: {currentIncident.storageZone}
          </span>
        </div>

        {incidents.length > 1 && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Select Incident:</span>
            <div className="flex gap-1">
              {incidents.map((inc) => (
                <button
                  key={inc.incidentId}
                  type="button"
                  onClick={() => handleSelectIncident(inc.incidentId)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded border transition-colors ${
                    inc.incidentId === currentIncident.incidentId
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                  }`}
                >
                  {inc.batchNumber}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Anti-Fabrication Notice: Missing Stability Evidence */}
      {isEvidenceMissing && (
        <div className="p-4 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block">
              Regulatory Integrity Guardrail: Missing Stability Evidence Dossier
            </span>
            <p className="leading-relaxed">
              No manufacturer-validated stability study is attached to this lot. Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves.
            </p>
          </div>
        </div>
      )}

      {/* 3. Anti-Fabrication Notice: Sub-Zero Freeze Invalidation */}
      {hasSubZeroFreeze && (
        <div className="p-4 bg-rose-50 border-b border-rose-200 text-xs text-rose-900 flex items-start gap-2.5">
          <ShieldAlert size={16} className="text-rose-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block">
              Critical Guardrail: MKT Kinetics Suspended (Sub-Zero Freeze Invalidation)
            </span>
            <p className="leading-relaxed">
              Lowest recorded temperature was {currentIncident.lowestTemperatureCelsius}°C (&lt; 0.0°C freeze threshold). Mean Kinetic Temperature (MKT) calculations are mathematically INVALID for freeze-sensitive biologics once freezing occurs. Disposition is locked to MANDATORY QUARANTINE / DISPOSE.
            </p>
          </div>
        </div>
      )}

      {/* 4. Empirical Thermal Observations Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Peak Temperature</span>
          <span className="text-lg font-bold text-rose-700 font-mono tabular-nums">
            {currentIncident.peakTemperatureCelsius}°C
          </span>
          <span className="text-[10px] text-slate-400">Limit: {storagePolicy.maxTempCelsius}°C</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Lowest Temperature</span>
          <span
            className={`text-lg font-bold font-mono tabular-nums ${
              hasSubZeroFreeze ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {currentIncident.lowestTemperatureCelsius}°C
          </span>
          <span className="text-[10px] text-slate-400">Min: {storagePolicy.minTempCelsius}°C</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Excursion Duration</span>
          <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">
            {currentIncident.durationMinutes} min
          </span>
          <span className="text-[10px] text-slate-400">Budget: {storagePolicy.maxAllowableExcursionMinutes} min</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">USP &lt;1150&gt; MKT</span>
          {hasSubZeroFreeze ? (
            <span className="text-lg font-bold text-rose-700 font-mono">INVALID</span>
          ) : currentIncident.mktCelsius !== undefined ? (
            <span className="text-lg font-bold text-indigo-700 font-mono tabular-nums">
              {currentIncident.mktCelsius}°C
            </span>
          ) : (
            <span className="text-lg font-bold text-slate-400 font-mono">Pending</span>
          )}
          <span className="text-[10px] text-slate-400">Arrhenius ΔH: 83.14 kJ/mol</span>
        </div>
      </div>

      {/* 5. Telemetry Observation Sequence */}
      <div className="p-4 space-y-4">
        <div>
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Clock size={14} className="text-indigo-600" />
            Sensor Telemetry Log ({currentIncident.observations.length} Readings)
          </h4>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {currentIncident.observations.map((obs, idx) => (
              <div
                key={idx}
                className={`p-2 rounded border text-xs min-w-[110px] flex flex-col font-mono ${
                  obs.isExcursion ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] text-slate-500">{obs.timestampUtc.substring(11, 16)} UTC</span>
                <span className={`text-sm font-bold ${obs.isExcursion ? 'text-rose-700' : 'text-slate-800'}`}>
                  {obs.recordedTemperature}°C
                </span>
                <span className="text-[9px] font-sans font-bold uppercase mt-0.5">
                  {obs.isExcursion ? 'Excursion' : 'Nominal'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 6. GxP Disposition Authorization Form */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-indigo-600" />
              Pharmacist GxP Disposition Decision Gate
            </h4>
            {resolvedInfo && (
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                DISPOSITION RESOLVED: {resolvedInfo.action}
              </span>
            )}
          </div>

          <form onSubmit={handleResolveSubmit} className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-medium text-slate-700">Recommended Action:</span>
              <div className="flex items-center gap-2">
                {(['RELEASE', 'PRIORITY_USE', 'DISPOSE'] as const).map((action) => {
                  const isDisabled = hasSubZeroFreeze && action !== 'DISPOSE';
                  const effectiveAction = hasSubZeroFreeze ? 'DISPOSE' : dispositionAction;
                  return (
                    <button
                      key={action}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => setDispositionAction(action)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
                        effectiveAction === action
                          ? action === 'DISPOSE'
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-indigo-600 text-white border-indigo-600'
                          : isDisabled
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                      }`}
                    >
                      {action === 'RELEASE'
                        ? 'Release to Stock'
                        : action === 'PRIORITY_USE'
                        ? 'Priority Use (Shortened Expiry)'
                        : 'Mandatory Quarantine / Disposal'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                GxP Regulatory Disposition Justification (Mandatory):
              </label>
              <input
                type="text"
                required
                value={dispositionNotes}
                onChange={(e) => setDispositionNotes(e.target.value)}
                placeholder="e.g. MKT verified at 9.4°C without freeze damage; accelerated stability curves confirm 98% potency."
                className="w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!canResolveDisposition || isSubmitting || !dispositionNotes.trim()}
                className={`px-4 py-2 rounded text-xs font-semibold shadow-sm flex items-center gap-1.5 ${
                  canResolveDisposition && !isSubmitting && dispositionNotes.trim()
                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 size={13} />
                {isSubmitting ? 'Recording Disposition...' : 'Commit Pharmacist Disposition'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ColdChainIncidentPanel;
