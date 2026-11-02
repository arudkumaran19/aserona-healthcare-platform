import React from "react";
import { AlertOctagon, CheckCircle2, Truck, ShieldAlert, Lock, ArrowRight } from "lucide-react";

export interface FacilityExposureItem {
  facilityId: string;
  facilityName: string;
  unitsOnHand: number;
  storageLocation: string;
  isFrozen: boolean;
}

export interface ReverseLegItem {
  pickupFacilityId: string;
  pickupFacilityName: string;
  destinationDepotId: string;
  destinationDepotName: string;
  unitsToReturn: number;
  chainOfCustodyHash: string;
  estimatedTransitHours: number;
}

export interface RecallContainmentRadarProps {
  recallId: string;
  batchNumber: string;
  gtin: string;
  recallClass: "CLASS_I" | "CLASS_II" | "CLASS_III";
  containmentStatus: string;
  totalUnitsQuarantined: number;
  affectedFacilities: FacilityExposureItem[];
  reverseManifestId?: string;
  reverseLegs?: ReverseLegItem[];
  actionNotes?: string[];
}

export function RecallContainmentRadar({
  recallId,
  batchNumber,
  gtin,
  recallClass,
  containmentStatus,
  totalUnitsQuarantined,
  affectedFacilities,
  reverseManifestId,
  reverseLegs = [],
  actionNotes = [],
}: RecallContainmentRadarProps) {
  const isClassI = recallClass === "CLASS_I";

  return (
    <div
      role="region"
      aria-label="GS1 Batch Recall & Blast Radius Containment"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4"
      style={{ borderColor: isClassI ? "#f87171" : "#fbbf24" }}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{
              background: isClassI ? "#fee2e2" : "#fef3c7",
              color: isClassI ? "#dc2626" : "#d97706",
            }}
          >
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                GS1 Serialization Containment Radar
              </h4>
              <span
                className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded tracking-wider"
                style={{
                  background: isClassI ? "#ef4444" : "#f59e0b",
                  color: "#ffffff",
                }}
              >
                {recallClass.replace("_", " ")}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Notice: <span className="font-mono font-medium">{recallId}</span> | GTIN: <span className="font-mono">{gtin}</span> | Batch: <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{batchNumber}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">
            {containmentStatus.replace("_", " ")}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Quarantined Units Locked
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
              {totalUnitsQuarantined}
            </span>
            <span className="text-xs text-slate-500">physical units</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Dispensing disabled network-wide</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Exposed Facilities
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
              {affectedFacilities.length}
            </span>
            <span className="text-xs text-slate-500">locations</span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Ward-level isolation confirmed</span>
        </div>

        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 col-span-2 md:col-span-1">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Reverse Manifest
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400">
              {reverseManifestId || "PENDING DISPATCH"}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">
            {reverseLegs.length} pickup legs scheduled
          </span>
        </div>
      </div>

      {affectedFacilities.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Impacted Health Nodes & Isolation Status
          </span>
          <div className="space-y-1.5">
            {affectedFacilities.map((fac, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {fac.facilityName}
                  </span>
                  <span className="text-slate-400">({fac.storageLocation})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                    {fac.unitsOnHand} units
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                    LOCKED
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {reverseLegs.length > 0 && (
        <div className="mt-4 p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40">
          <div className="flex items-center gap-2 mb-2 text-xs font-bold text-indigo-900 dark:text-indigo-300">
            <Truck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Reverse Logistics Transit & Custody Seals
          </div>
          <div className="space-y-2">
            {reverseLegs.map((leg, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900/30 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {leg.pickupFacilityName}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {leg.destinationDepotName}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {leg.unitsToReturn} units (~{leg.estimatedTransitHours.toFixed(1)}h)
                  </span>
                </div>
                <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                  <span>Custody Hash:</span>
                  <span className="text-slate-500 font-semibold">{leg.chainOfCustodyHash}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {actionNotes.length > 0 && (
        <div className="text-xs text-slate-500 space-y-1 pt-2">
          {actionNotes.map((note, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-slate-400">-</span>
              <span>{note}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

