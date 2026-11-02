import React, { useState } from "react";
import { Pill, ShieldCheck, ArrowRightLeft, FileCheck2, AlertCircle, CheckCircle, UserCheck } from "lucide-react";

export interface GenericEquivalentItem {
  medicineCode: string;
  brandName: string;
  activeIngredient: string;
  strength: string;
  dosageForm: string;
  atcCode: string;
  conversionFactor: number;
  nemlListed: boolean;
  bioavailabilityPct?: number;
}

export interface ChiefPharmacistSignOffRecord {
  signedBy: string;
  licenseNumber: string;
  approvedAt: string;
  remarks?: string;
}

export interface ATCSubstitutionMatrixProps {
  originMedicineId: string;
  originMedicineName: string;
  activeIngredient: string;
  atcCode: string;
  candidates: GenericEquivalentItem[];
  neededQuantity?: number;
  onSelectCandidate?: (candidate: GenericEquivalentItem) => void;
  selectedCandidateCode?: string;
  chiefPharmacistSignOff?: ChiefPharmacistSignOffRecord;
}

export function ATCSubstitutionMatrix({
  originMedicineId,
  originMedicineName,
  activeIngredient,
  atcCode,
  candidates,
  neededQuantity = 100,
  onSelectCandidate,
  selectedCandidateCode,
  chiefPharmacistSignOff,
}: ATCSubstitutionMatrixProps) {
  const [internalSelectedCode, setInternalSelectedCode] = useState<string | undefined>(selectedCandidateCode);

  const activeCode = selectedCandidateCode !== undefined ? selectedCandidateCode : internalSelectedCode;

  const handleSelect = (candidate: GenericEquivalentItem) => {
    setInternalSelectedCode(candidate.medicineCode);
    if (onSelectCandidate) {
      onSelectCandidate(candidate);
    }
  };

  return (
    <div
      role="region"
      aria-label="ATC Classification & Generic Equivalence Substitution"
      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-teal-50 dark:bg-teal-950/30 text-teal-600 dark:text-teal-400 shadow-xs">
            <Pill className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Formulary Generic Equivalence Matrix
              </h4>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 rounded">
                ATC {atcCode}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Stockout Item: <span className="font-semibold text-slate-800 dark:text-slate-200">{originMedicineName}</span> ({originMedicineId}) - Active: {activeIngredient}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>WHO NEML Aligned</span>
        </div>
      </div>

      {/* Candidate Formulations List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
            Candidate Bio-Equivalent Formulations ({candidates.length} identified)
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Base Demand: {neededQuantity} units
          </span>
        </div>

        {candidates.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
            No mapped generic alternatives found in current formulary registry.
          </div>
        ) : (
          <div className="space-y-2">
            {candidates.map((cand) => {
              const convertedUnits = Math.ceil(neededQuantity * cand.conversionFactor);
              const isSelected = activeCode === cand.medicineCode;

              return (
                <div
                  key={cand.medicineCode}
                  onClick={() => handleSelect(cand)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between text-xs ${
                    isSelected
                      ? "border-teal-500 bg-teal-50/50 dark:bg-teal-950/20 shadow-xs ring-1 ring-teal-500/30"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20 hover:border-slate-300"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {cand.brandName}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        ({cand.medicineCode})
                      </span>
                      {cand.nemlListed && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                          NEML CORE
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 text-[11px] flex items-center gap-2">
                      <span>{cand.strength}</span>
                      <span>|</span>
                      <span>{cand.dosageForm}</span>
                      <span>|</span>
                      <span className="font-mono text-teal-700 dark:text-teal-400 font-semibold">
                        Conversion: {cand.conversionFactor}x
                      </span>
                      {cand.bioavailabilityPct && (
                        <>
                          <span>|</span>
                          <span className="text-slate-500">Bioavail: {cand.bioavailabilityPct}%</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                        Equivalent Required
                      </span>
                      <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                        {convertedUnits} units
                      </span>
                    </div>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors ${
                      isSelected
                        ? "border-teal-600 bg-teal-600 text-white"
                        : "border-slate-300 dark:border-slate-700 text-slate-400 hover:text-slate-600"
                    }`}>
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chief Pharmacist Sign-Off Authorization Banner */}
      {chiefPharmacistSignOff ? (
        <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs text-emerald-950 dark:text-emerald-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-100">
                <span>Clinical Substitution Approved</span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-200 dark:bg-emerald-800 text-emerald-900 dark:text-emerald-100">
                  SIGNED
                </span>
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                Authorized by {chiefPharmacistSignOff.signedBy} (Lic #{chiefPharmacistSignOff.licenseNumber}) on {chiefPharmacistSignOff.approvedAt}
              </p>
            </div>
          </div>
          {chiefPharmacistSignOff.remarks && (
            <span className="text-[11px] italic text-emerald-800 dark:text-emerald-300">
              "{chiefPharmacistSignOff.remarks}"
            </span>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300">
          <FileCheck2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Mandatory Non-Clinical Verification:</strong> Aserona calculates physical packaging units and logistical equivalence only. Dispensing any alternate generic formulation requires signed clinical authorization by the licensed Chief Pharmacist.
          </p>
        </div>
      )}
    </div>
  );
}
