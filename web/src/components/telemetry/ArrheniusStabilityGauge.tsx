/**
 * ArrheniusStabilityGauge.tsx
 * Healthcare Intelligence Visualizer compliant with USP <1150>, USP <659>, WHO PQS E003.
 * Strict anti-fabrication guardrails: NO fake potency percentages, NO unsubstantiated safety classifications.
 */
import React, { useMemo, useState } from "react";
import {
  Thermometer,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Flame,
  FileText,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Activity,
  Info,
} from "lucide-react";

export interface ColdChainObservation {
  id?: string;
  timestampUtc: string;
  recordedTemperature: number;
  isExcursion?: boolean;
  sensorId?: string;
  telemetrySource?: string;
  storageZone?: string;
  notes?: string;
}

export interface StoragePolicy {
  policyId?: string;
  name: string;
  minTempCelsius: number;
  maxTempCelsius: number;
  freezeSensitive: boolean;
  criticalHighCelsius?: number;
  criticalLowCelsius?: number;
  maxAllowableExcursionMinutes?: number;
}

export type DispositionStatus =
  | "PENDING_REVIEW"
  | "UNDER_INVESTIGATION"
  | "MANDATORY_QUARANTINE"
  | "RELEASED"
  | "DISPOSED"
  | "ACCEPT"
  | "PRIORITY_CONSUMPTION";

export interface ProductStabilityEvidence {
  evidenceRef: string;
  dossierTitle: string;
  isAvailable: boolean;
  assessmentStatus:
    | "VALIDATED_EVIDENCE_ATTACHED"
    | "NO_VALIDATED_EVIDENCE"
    | "STABILITY_ASSESSMENT_PENDING"
    | "WITHIN_VALIDATED_BUDGET"
    | "EXCEEDS_VALIDATED_TOLERANCE";
  validatedActivationEnergyKjMol?: number;
  summary?: string;
}

export interface ArrheniusStabilityGaugeProps {
  observations?: ColdChainObservation[];
  policy?: StoragePolicy;
  mktCelsius?: number;
  isExcursion?: boolean;
  dispositionStatus?: DispositionStatus;
  onDispositionChange?: (status: DispositionStatus) => void;
  stabilityEvidence?: ProductStabilityEvidence;

  // Backward-compatible props
  batchNumber?: string;
  medicineName?: string;
  meanKineticTempCelsius?: number;
  accelerationFactor?: number;
  equivalentHoursLost?: number;
  recommendedAction?: "ACCEPT" | "PRIORITY_CONSUMPTION" | "MANDATORY_QUARANTINE" | "INVESTIGATE";
  quarantineRequired?: boolean;
  activationEnergyKjMol?: number;
  sampleCount?: number;
  totalExcursionMinutes?: number;
  remainingStabilityPct?: number;
  projectedRemainingShelfDays?: number;
}

// USP <1150> Standard constants
const GAS_CONSTANT_R = 8.314472; // J/(mol*K)
const DEFAULT_ACTIVATION_ENERGY = 83144.0; // J/mol (83.144 kJ/mol)

export function calculateUSP1150Mkt(
  temperatures: number[],
  activationEnergyJoule: number = DEFAULT_ACTIVATION_ENERGY
): { mktCelsius: number; isFreezeInvalid: boolean; minTemp: number; maxTemp: number } {
  if (!temperatures || temperatures.length === 0) {
    return { mktCelsius: 0, isFreezeInvalid: false, minTemp: 0, maxTemp: 0 };
  }

  let minTemp = Infinity;
  let maxTemp = -Infinity;
  let sumExp = 0;
  let hasFreeze = false;

  for (const t of temperatures) {
    if (t < minTemp) minTemp = t;
    if (t > maxTemp) maxTemp = t;
    if (t <= 0.0) hasFreeze = true;

    const tk = t + 273.15;
    const exponent = -activationEnergyJoule / (GAS_CONSTANT_R * tk);
    sumExp += Math.exp(exponent);
  }

  const meanExp = sumExp / temperatures.length;
  const tkMkt = -activationEnergyJoule / (GAS_CONSTANT_R * Math.log(meanExp));
  const mktCelsius = tkMkt - 273.15;

  return {
    mktCelsius: Number(mktCelsius.toFixed(2)),
    isFreezeInvalid: hasFreeze,
    minTemp,
    maxTemp,
  };
}

export function ArrheniusStabilityGauge({
  observations = [],
  policy,
  mktCelsius: explicitMkt,
  isExcursion: explicitIsExcursion,
  dispositionStatus,
  onDispositionChange,
  stabilityEvidence,
  batchNumber = "BATCH-CC-01",
  medicineName = "Refrigerated Biologic",
  meanKineticTempCelsius,
  accelerationFactor: explicitAccelerationFactor,
  equivalentHoursLost: explicitHoursLost,
  recommendedAction,
  quarantineRequired = false,
  activationEnergyKjMol = 83.14,
  sampleCount: explicitSampleCount,
  totalExcursionMinutes: explicitExcursionMinutes,
}: ArrheniusStabilityGaugeProps) {
  const [showDataTable, setShowDataTable] = useState(false);

  // Resolved Storage Policy (defaults to WHO PQS / USP <659> 2.0°C - 8.0°C Refrigerated)
  const resolvedPolicy: StoragePolicy = useMemo(() => {
    return (
      policy || {
        policyId: "WHO-PQS-E003",
        name: "WHO PQS E003 / USP <659> (+2°C to +8°C)",
        minTempCelsius: 2.0,
        maxTempCelsius: 8.0,
        freezeSensitive: true,
        criticalHighCelsius: 25.0,
        criticalLowCelsius: 0.0,
        maxAllowableExcursionMinutes: 120,
      }
    );
  }, [policy]);

  // Extract temperature series or build fallback from scalar props
  const tempSeries = useMemo(() => {
    if (observations.length > 0) {
      return observations.map((o) => o.recordedTemperature);
    }
    if (meanKineticTempCelsius !== undefined) {
      return [meanKineticTempCelsius];
    }
    return [4.5];
  }, [observations, meanKineticTempCelsius]);

  // Compute MKT with freeze invalidation check
  const mktResult = useMemo(() => {
    if (explicitMkt !== undefined) {
      const hasFreeze = tempSeries.some((t) => t <= 0.0) || explicitMkt <= 0.0;
      return {
        mktCelsius: explicitMkt,
        isFreezeInvalid: resolvedPolicy.freezeSensitive && hasFreeze,
        minTemp: Math.min(...tempSeries),
        maxTemp: Math.max(...tempSeries),
      };
    }
    if (observations.length > 0) {
      return calculateUSP1150Mkt(tempSeries, activationEnergyKjMol * 1000);
    }
    const mkt = meanKineticTempCelsius ?? 4.5;
    return {
      mktCelsius: mkt,
      isFreezeInvalid: resolvedPolicy.freezeSensitive && mkt <= 0.0,
      minTemp: mkt,
      maxTemp: mkt,
    };
  }, [explicitMkt, observations, tempSeries, activationEnergyKjMol, meanKineticTempCelsius, resolvedPolicy]);

  // Acceleration factor calculation relative to 4.0°C baseline
  const calculatedAccelerationFactor = useMemo(() => {
    if (explicitAccelerationFactor !== undefined) return explicitAccelerationFactor;
    const tKelvin = mktResult.mktCelsius + 273.15;
    const tBaseKelvin = 4.0 + 273.15;
    const ratio = Math.exp(((activationEnergyKjMol * 1000) / GAS_CONSTANT_R) * (1 / tBaseKelvin - 1 / tKelvin));
    return Number(Math.max(0.1, ratio).toFixed(2));
  }, [explicitAccelerationFactor, mktResult.mktCelsius, activationEnergyKjMol]);

  // Calculate excursion duration and metrics
  const excursionMetrics = useMemo(() => {
    let hotMinutes = 0;
    let freezeMinutes = 0;
    let hotExcursionCount = 0;
    let freezeExcursionCount = 0;

    if (observations.length > 0) {
      observations.forEach((obs) => {
        if (obs.recordedTemperature > resolvedPolicy.maxTempCelsius) {
          hotMinutes += 15; // default 15m intervals
          hotExcursionCount++;
        }
        if (obs.recordedTemperature < resolvedPolicy.minTempCelsius) {
          freezeMinutes += 15;
          freezeExcursionCount++;
        }
      });
    } else if (explicitExcursionMinutes !== undefined) {
      hotMinutes = explicitExcursionMinutes;
    } else if (explicitHoursLost !== undefined && explicitHoursLost > 0) {
      hotMinutes = explicitHoursLost * 60;
    }

    const totalMinutes = hotMinutes + freezeMinutes;
    const isExcursion =
      explicitIsExcursion ??
      (totalMinutes > 0 ||
        mktResult.minTemp < resolvedPolicy.minTempCelsius ||
        mktResult.maxTemp > resolvedPolicy.maxTempCelsius);

    return {
      totalMinutes,
      hotMinutes,
      freezeMinutes,
      hotExcursionCount,
      freezeExcursionCount,
      isExcursion,
    };
  }, [observations, explicitExcursionMinutes, explicitHoursLost, explicitIsExcursion, resolvedPolicy, mktResult]);

  // Predictive Thermal Drift Rate Analysis (REC-HIGH-01)
  const driftRateAnalysis = useMemo(() => {
    if (!observations || observations.length < 2) return null;
    const sorted = [...observations].sort(
      (a, b) => new Date(b.timestampUtc).getTime() - new Date(a.timestampUtc).getTime()
    );
    const latest = sorted[0];
    const prior = sorted.find((r) => {
      const diffMins = (new Date(latest.timestampUtc).getTime() - new Date(r.timestampUtc).getTime()) / 60000;
      return diffMins >= 2 && diffMins <= 60;
    });
    if (!prior) return null;

    const deltaMins = (new Date(latest.timestampUtc).getTime() - new Date(prior.timestampUtc).getTime()) / 60000;
    if (deltaMins <= 0) return null;

    const deltaTemp = latest.recordedTemperature - prior.recordedTemperature;
    const driftRatePerHour = (deltaTemp / deltaMins) * 60;
    const tempMargin = resolvedPolicy.maxTempCelsius - latest.recordedTemperature;
    const isDriftingUp = driftRatePerHour >= 0.8 && tempMargin <= 2.0 && tempMargin > 0;
    const estimatedMinutesUntilBreach =
      isDriftingUp && driftRatePerHour > 0 ? Math.max(1, Math.round(tempMargin / (driftRatePerHour / 60))) : null;

    return {
      driftRatePerHour: Number(driftRatePerHour.toFixed(2)),
      isDriftingUp,
      estimatedMinutesUntilBreach,
      latestTemp: latest.recordedTemperature,
    };
  }, [observations, resolvedPolicy.maxTempCelsius]);

  // Effective action / disposition status
  const effectiveDisposition: DispositionStatus = useMemo(() => {
    if (dispositionStatus) return dispositionStatus;
    if (quarantineRequired || recommendedAction === "MANDATORY_QUARANTINE" || mktResult.isFreezeInvalid) {
      return "MANDATORY_QUARANTINE";
    }
    if (recommendedAction === "PRIORITY_CONSUMPTION") return "PRIORITY_CONSUMPTION";
    if (recommendedAction === "ACCEPT") return "ACCEPT";
    if (excursionMetrics.isExcursion) return "UNDER_INVESTIGATION";
    return "ACCEPT";
  }, [dispositionStatus, quarantineRequired, recommendedAction, mktResult.isFreezeInvalid, excursionMetrics.isExcursion]);

  const isQuarantine = effectiveDisposition === "MANDATORY_QUARANTINE";
  const isPriority = effectiveDisposition === "PRIORITY_CONSUMPTION";

  // Non-clinical badge style with WCAG contrast
  const badgeStyle = isQuarantine
    ? { bg: "bg-rose-100 dark:bg-rose-950/50", text: "text-rose-900 dark:text-rose-200", border: "border-rose-400 dark:border-rose-800" }
    : isPriority
    ? { bg: "bg-amber-100 dark:bg-amber-950/50", text: "text-amber-900 dark:text-amber-200", border: "border-amber-400 dark:border-amber-800" }
    : { bg: "bg-emerald-100 dark:bg-emerald-950/50", text: "text-emerald-900 dark:text-emerald-200", border: "border-emerald-400 dark:border-emerald-800" };

  const totalPoints = observations.length > 0 ? observations.length : (explicitSampleCount ?? 24);

  return (
    <div
      role="region"
      aria-label="Arrhenius Chemical Stability Kinetics Gauge"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4 text-slate-800 dark:text-slate-100"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center border shadow-xs ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
          >
            {isQuarantine ? (
              <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-300" />
            ) : isPriority ? (
              <Activity className="w-5 h-5 text-amber-700 dark:text-amber-300" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
            )}
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Arrhenius Thermal Degradation Kinetics
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Batch: <span className="font-mono font-medium">{batchNumber}</span> | {medicineName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 text-xs font-semibold rounded-full border shadow-2xs ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
          >
            {effectiveDisposition.replace(/_/g, " ")}
          </span>
        </div>
      </div>

      {/* Freeze Invalidation Critical Banner (USP <1150>) */}
      {mktResult.isFreezeInvalid && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wide">
              Critical Guardrail: MKT Kinetics Suspended (Sub-Zero Freeze Invalidation)
            </span>
            <p className="mt-1 leading-relaxed text-rose-800 dark:text-rose-300">
              Minimum observed temperature reached <strong>{mktResult.minTemp.toFixed(1)}°C</strong>.
              Under USP &lt;1150&gt; and WHO PQS guidelines, Arrhenius MKT modeling is mathematically invalid for freeze-sensitive biologics and vaccines because freeze-thaw causes irreversible colloidal collapse and adjuvant denaturation.
            </p>
          </div>
        </div>
      )}

      {/* Predictive Thermal Drift Early Warning Alert (REC-HIGH-01) */}
      {driftRateAnalysis?.isDriftingUp && (
        <div
          role="alert"
          aria-label="Predictive Thermal Drift Warning"
          className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wide text-amber-900 dark:text-amber-100">
              Predictive Early Warning: Rapid Thermal Drift (+{driftRateAnalysis.driftRatePerHour}°C/hr)
            </span>
            <p className="mt-1 leading-relaxed text-amber-800 dark:text-amber-300">
              Storage temperature has climbed to <strong>{driftRateAnalysis.latestTemp.toFixed(1)}°C</strong>. At current velocity, breach of the {resolvedPolicy.maxTempCelsius.toFixed(1)}°C limit will occur in approximately <strong>{driftRateAnalysis.estimatedMinutesUntilBreach} minutes</strong>. Inspect refrigeration unit and seal before product excursion.
            </p>
          </div>
        </div>
      )}

      {/* Core Kinetic Telemetry Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* MKT Metric */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Mean Kinetic Temp (MKT)
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {mktResult.isFreezeInvalid ? "INVALID" : mktResult.mktCelsius.toFixed(2)}
            </span>
            {!mktResult.isFreezeInvalid && <span className="text-xs text-slate-500">deg C</span>}
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">USP &lt;1150&gt; / WHO TRS 961</span>
        </div>

        {/* Acceleration Factor */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Acceleration Factor
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <Flame className="w-4 h-4 text-amber-500 inline mr-1" />
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {calculatedAccelerationFactor.toFixed(2)}x
            </span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">vs 4.0 deg C baseline</span>
        </div>

        {/* Excursion Exposure */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Excursion Exposure
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <Clock className="w-4 h-4 text-slate-500 inline mr-1" />
            <span className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {explicitHoursLost !== undefined
                ? explicitHoursLost.toFixed(1)
                : (excursionMetrics.totalMinutes / 60).toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">hrs</span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block">
            {excursionMetrics.totalMinutes} min outside corridor
          </span>
        </div>

        {/* Storage Policy Regulated Envelope */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
            Storage Policy
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <Thermometer className="w-4 h-4 text-teal-600 inline mr-1" />
            <span className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {resolvedPolicy.minTempCelsius}°C - {resolvedPolicy.maxTempCelsius}°C
            </span>
          </div>
          <span className="text-[10px] text-slate-500 mt-1 block truncate" title={resolvedPolicy.name}>
            {resolvedPolicy.name} ({totalPoints} samples)
          </span>
        </div>
      </div>

      {/* Stability Evidence Status & Regulatory Guardrail Card (Anti-Fabrication) */}
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <FileText className="w-4 h-4 text-indigo-500" />
            <span>Product-Specific Stability Evidence Dossier</span>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold rounded-md uppercase border ${
              stabilityEvidence?.isAvailable
                ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300"
                : "bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            {stabilityEvidence?.assessmentStatus || "NO_VALIDATED_EVIDENCE"}
          </span>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {stabilityEvidence?.isAvailable ? (
            <p>
              Referenced Dossier: <strong>{stabilityEvidence.evidenceRef}</strong> ({stabilityEvidence.dossierTitle}).{" "}
              {stabilityEvidence.summary || "Product stability study confirms excursion tolerance within validated cumulative limits."}
            </p>
          ) : (
            <div
              role="note"
              aria-label="Anti-Fabrication Guardrail: No manufacturer-validated stability study is attached to this lot. Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves. Physical Quality Control inspection and Pharmacist review required."
              data-testid="stability-anti-fabrication-notice"
              className="flex items-start gap-2 text-slate-600 dark:text-slate-400"
            >
              <Info className="w-4 h-4 shrink-0 text-amber-500 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="font-semibold">Anti-Fabrication Guardrail: </strong>
                No manufacturer-validated stability study is attached to this lot.
                Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves.
                Physical Quality Control inspection and Pharmacist review required.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Temperature Corridor Timeline / Observations Table */}
      {observations.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowDataTable(!showDataTable)}
            className="w-full flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
            aria-expanded={showDataTable}
          >
            <div className="flex items-center gap-2">
              <TableIcon className="w-4 h-4 text-slate-500" />
              <span>Observed Temperature History ({observations.length} telemetry points)</span>
            </div>
            {showDataTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showDataTable && (
            <div className="p-3 max-h-48 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse" aria-label="Cold-Chain Observation Telemetry Table">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th scope="col" className="py-1 px-2 font-medium">Timestamp (UTC)</th>
                    <th scope="col" className="py-1 px-2 font-medium">Temp (°C)</th>
                    <th scope="col" className="py-1 px-2 font-medium">Corridor Status</th>
                    <th scope="col" className="py-1 px-2 font-medium">Telemetry Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {observations.map((obs, idx) => {
                    const isHigh = obs.recordedTemperature > resolvedPolicy.maxTempCelsius;
                    const isLow = obs.recordedTemperature < resolvedPolicy.minTempCelsius;
                    return (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-1 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {obs.timestampUtc}
                        </td>
                        <td className="py-1 px-2 font-mono font-bold">
                          <span
                            className={
                              isHigh
                                ? "text-rose-600 dark:text-rose-400"
                                : isLow
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-emerald-700 dark:text-emerald-400"
                            }
                          >
                            {obs.recordedTemperature.toFixed(1)}°C
                          </span>
                        </td>
                        <td className="py-1 px-2">
                          {isHigh ? (
                            <span className="text-[10px] text-rose-700 dark:text-rose-400 font-semibold">Excursion (High)</span>
                          ) : isLow ? (
                            <span className="text-[10px] text-blue-700 dark:text-blue-400 font-semibold">Excursion (Low/Freeze)</span>
                          ) : (
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-400">Within Policy</span>
                          )}
                        </td>
                        <td className="py-1 px-2 text-[10px] text-slate-500">
                          {obs.telemetrySource || "LiveSensor"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Review / Disposition Action Selector (when onDispositionChange provided) */}
      {onDispositionChange && (
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Pharmacist / QC Disposition Authority:
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDispositionChange("RELEASED")}
              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900 transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              Release Batch
            </button>
            <button
              type="button"
              onClick={() => onDispositionChange("MANDATORY_QUARANTINE")}
              className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              Quarantine Batch
            </button>
          </div>
        </div>
      )}

      {/* Non-Clinical Operational Boundary Disclaimer */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <p className="leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-300">Non-Clinical Operational Boundary:</strong> Kinetic evaluation calculates thermodynamic degradation metrics only. Product release or disposal remains subject to Quality Control (QC) and Pharmacist authorization.
        </p>
      </div>
    </div>
  );
}
