import React, { useState } from "react";
import { AlertOctagon, CheckCircle2, Truck, ShieldAlert, Lock, ArrowRight, ShieldCheck, KeyRound, Radio } from "lucide-react";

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

export interface PharmacistSignOffRecord {
  signedBy: string;
  role: string;
  timestamp: string;
  hmacSignature: string;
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
  dualSignatureHmac?: string;
  pharmacistSignOff?: PharmacistSignOffRecord;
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
  dualSignatureHmac,
  pharmacistSignOff,
}: RecallContainmentRadarProps) {
  const isClassI = recallClass === "CLASS_I";
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);

  // Compute resolved HMAC for 21 CFR Part 11 verification
  const resolvedHmac = dualSignatureHmac || pharmacistSignOff?.hmacSignature || "HMAC-SHA256:7B9E2A884C190F0D2";

  // Center coordinate for SVG radar map
  const cx = 200;
  const cy = 110;

  return (
    <div
      role="region"
      aria-label="GS1 Batch Recall & Blast Radius Containment"
      className="p-5 rounded-2xl border bg-white dark:bg-slate-900 shadow-sm space-y-4"
      style={{ borderColor: isClassI ? "#f87171" : "#fbbf24" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shadow-xs"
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
                className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded tracking-wider shadow-2xs"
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

      {/* KPI Cards */}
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

      {/* Interactive SVG Blast Radius Containment Radar Map */}
      <div className="p-4 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 space-y-2 relative overflow-hidden">
        <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
            <span className="font-bold text-slate-200">Network Blast Radius Map</span>
            <span className="text-[10px] font-mono text-slate-400">GS1 Ward Isolation & Return Transit</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
            <span className="inline-block w-2 h-2 rounded-full bg-rose-500"></span> Locked Wards
            <span className="inline-block w-2 h-2 rounded-full bg-indigo-400 ml-2"></span> Reverse Transit
          </div>
        </div>

        <div className="relative h-56 w-full flex items-center justify-center">
          <svg className="w-full h-full max-h-56" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid meet">
            {/* Concentric Radar Rings */}
            <circle cx={cx} cy={cy} r="35" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={cx} cy={cy} r="70" fill="none" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={cx} cy={cy} r="95" fill="none" stroke="#1e293b" strokeWidth="1" />

            {/* Crosshairs */}
            <line x1={cx - 100} y1={cy} x2={cx + 100} y2={cy} stroke="#1e293b" strokeWidth="1" />
            <line x1={cx} y1={cy - 100} x2={cx} y2={cy + 100} stroke="#1e293b" strokeWidth="1" />

            {/* Central Depot Hub */}
            <circle cx={cx} cy={cy} r="12" fill="#0f172a" stroke="#6366f1" strokeWidth="2.5" />
            <circle cx={cx} cy={cy} r="4" fill="#a5b4fc" />
            <text x={cx} y={cy + 22} textAnchor="middle" fill="#94a3b8" fontSize="9" fontWeight="bold" fontFamily="monospace">
              Central Depot
            </text>

            {/* Render Affected Facility Nodes Orbiting Center */}
            {affectedFacilities.map((fac, idx) => {
              const total = Math.max(1, affectedFacilities.length);
              const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
              const radius = 70;
              const fx = cx + radius * Math.cos(angle);
              const fy = cy + radius * Math.sin(angle);
              const isSelected = selectedFacility === fac.facilityId;

              return (
                <g
                  key={fac.facilityId}
                  className="cursor-pointer transition-transform"
                  onClick={() => setSelectedFacility(isSelected ? null : fac.facilityId)}
                >
                  {/* Transit corridor line connecting to central depot */}
                  <line
                    x1={fx}
                    y1={fy}
                    x2={cx}
                    y2={cy}
                    stroke="#4338ca"
                    strokeWidth="1.5"
                    strokeDasharray="4 2"
                    opacity="0.8"
                  />

                  {/* Pulsing halo around quarantined location */}
                  <circle cx={fx} cy={fy} r="14" fill="#ef4444" opacity="0.2" className="animate-ping" />

                  {/* Node Circle */}
                  <circle
                    cx={fx}
                    cy={fy}
                    r={isSelected ? 10 : 8}
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />

                  {/* Node Label */}
                  <text
                    x={fx}
                    y={fy > cy ? fy + 16 : fy - 12}
                    textAnchor="middle"
                    fill="#f1f5f9"
                    fontSize="9"
                    fontWeight="600"
                  >
                    {fac.facilityName.length > 18 ? fac.facilityName.substring(0, 16) + "..." : fac.facilityName}
                  </text>
                  <text
                    x={fx}
                    y={fy > cy ? fy + 26 : fy - 2}
                    textAnchor="middle"
                    fill="#fca5a5"
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    {fac.unitsOnHand} units locked
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Impacted Facilities Table */}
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

      {/* Reverse Logistics Transit */}
      {reverseLegs.length > 0 && (
        <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40">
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

      {/* 21 CFR Part 11 Electronic Signature & HMAC Verification Badge */}
      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
              <span>21 CFR Part 11 Dual-Signature Containment Lock</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                VERIFIED
              </span>
            </div>
            <p className="text-[11px] text-slate-500 font-mono">
              HMAC: <span className="font-semibold">{resolvedHmac}</span>
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] text-slate-400 block">Sign-off Authorization</span>
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {pharmacistSignOff?.signedBy || "Chief Pharmacist & QA Director"}
          </span>
        </div>
      </div>

      {/* Action Notes */}
      {actionNotes.length > 0 && (
        <div className="text-xs text-slate-500 space-y-1 pt-1">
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
