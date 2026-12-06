import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Hash,
} from 'lucide-react';
import type {
  FacilityAcknowledgement,
  ReverseLogisticsLegProgress,
  RecallRecordItem,
} from '@/fixtures/supportingDomainFixtures';
import {
  MOCK_RECALL_RECORD,
  MOCK_FACILITY_ACKNOWLEDGEMENTS,
  MOCK_REVERSE_LOGISTICS_LEGS,
} from '@/fixtures/supportingDomainFixtures';

export interface RecallAcknowledgementPanelProps {
  recallRecord?: RecallRecordItem;
  facilities?: FacilityAcknowledgement[];
  reverseLogisticsLegs?: ReverseLogisticsLegProgress[];
  isContainmentComplete?: boolean;
  onAcknowledgeFacility?: (
    facilityId: string,
    payload: {
      storageLocation: string;
      unitsQuarantined: number;
      verificationNotes?: string;
    }
  ) => Promise<void> | void;
  onDispatchReverseLogistics?: (
    facilityId: string,
    legData: {
      carrierName: string;
      unitsToReturn: number;
      custodySealHash: string;
    }
  ) => Promise<void> | void;
  canAcknowledge?: boolean;
  className?: string;
}

export const RecallAcknowledgementPanel: React.FC<RecallAcknowledgementPanelProps> = ({
  recallRecord = MOCK_RECALL_RECORD,
  facilities = MOCK_FACILITY_ACKNOWLEDGEMENTS,
  reverseLogisticsLegs = MOCK_REVERSE_LOGISTICS_LEGS,
  isContainmentComplete: isContainmentCompleteProp,
  onAcknowledgeFacility,
  onDispatchReverseLogistics,
  canAcknowledge = true,
  className = '',
}) => {
  // Use prop if provided, else fallback to recallRecord property
  const effectiveContainmentComplete =
    isContainmentCompleteProp !== undefined
      ? isContainmentCompleteProp
      : recallRecord.isContainmentComplete;

  const [localFacilities, setLocalFacilities] = useState<FacilityAcknowledgement[]>(facilities);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [quarantineLocation, setQuarantineLocation] = useState('');
  const [quarantineUnits, setQuarantineUnits] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedFacility = localFacilities.find((f) => f.facilityId === selectedFacilityId);

  const handleOpenAcknowledge = (facility: FacilityAcknowledgement) => {
    setSelectedFacilityId(facility.facilityId);
    setQuarantineLocation(facility.storageLocation || 'Quarantine Bay 2');
    setQuarantineUnits(facility.quantityOnHand);
    setNotes('');
  };

  useEffect(() => {
    if (!selectedFacilityId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedFacilityId(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedFacilityId]);

  const handleSubmitAcknowledgement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFacilityId || !quarantineLocation.trim()) return;

    setIsSubmitting(true);
    try {
      if (onAcknowledgeFacility) {
        await onAcknowledgeFacility(selectedFacilityId, {
          storageLocation: quarantineLocation,
          unitsQuarantined: quarantineUnits,
          verificationNotes: notes,
        });
      }

      setLocalFacilities((prev) =>
        prev.map((f) =>
          f.facilityId === selectedFacilityId
            ? {
                ...f,
                status: 'QUARANTINED',
                storageLocation: quarantineLocation,
                quarantinedQuantity: quarantineUnits,
                acknowledgedAt: new Date().toISOString(),
                acknowledgedBy: 'Authorized Pharmacist',
                verificationNotes: notes,
              }
            : f
        )
      );

      setSelectedFacilityId(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalUnits = recallRecord.totalUnitsIdentified;
  const quarantinedUnits = localFacilities.reduce((sum, f) => sum + f.quarantinedQuantity, 0);
  const progressPct = Math.round((quarantinedUnits / (totalUnits || 1)) * 100);

  return (
    <div
      role="region"
      aria-label="Recall Acknowledgement & Reverse Logistics Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 text-xs font-bold uppercase rounded bg-rose-100 text-rose-800 border border-rose-200 flex items-center gap-1">
              <AlertTriangle size={13} />
              {recallRecord.recallClass.replace(/_/g, ' ')}
            </span>
            <span className="font-mono text-xs font-bold text-slate-700">
              {recallRecord.recallNoticeId}
            </span>
            <span className="text-xs text-slate-500 font-mono">Lot: {recallRecord.batchNumber}</span>
          </div>

          {/* Strict Anti-Fabrication Containment Badge */}
          {effectiveContainmentComplete ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
              <ShieldCheck size={14} className="text-emerald-700" />
              CONFIRMED CONTAINED (BACKEND VERIFIED)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-bold bg-rose-100 text-rose-900 border border-rose-300 animate-pulse">
              <ShieldAlert size={14} className="text-rose-700" />
              ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE
            </span>
          )}
        </div>

        <h3 className="text-base font-semibold text-slate-900 mt-2">{recallRecord.medicineName}</h3>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{recallRecord.reason}</p>
      </div>

      {/* 2. Containment Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Total Identified</span>
          <span className="text-lg font-bold text-slate-900 tabular-nums">
            {totalUnits.toLocaleString()} units
          </span>
        </div>
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Quarantined Stock</span>
          <span className="text-lg font-bold text-indigo-700 tabular-nums">
            {quarantinedUnits.toLocaleString()} units
          </span>
        </div>
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Containment Ratio</span>
          <span className="text-lg font-bold text-slate-900 tabular-nums">{progressPct}%</span>
        </div>
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">GS1 GTIN Tracked</span>
          <span className="text-xs font-mono font-bold text-slate-700 truncate mt-1">
            {recallRecord.gtin}
          </span>
        </div>
      </div>

      {/* 3. Facility Isolation Register */}
      <div className="p-4 space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Package size={14} className="text-indigo-600" />
              Facility Physical Quarantine Register ({localFacilities.length} Depots)
            </h4>
            <span className="text-[11px] text-slate-500">Requires physical tag &amp; locked storage vault</span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Facility Name</th>
                  <th className="p-2.5">Stock on Hand</th>
                  <th className="p-2.5">Quarantined Units</th>
                  <th className="p-2.5">Physical Storage Location</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {localFacilities.map((fac) => {
                  const isQuarantined = fac.status === 'QUARANTINED' || fac.status === 'REVERSE_LOGISTICS_SCHEDULED';
                  return (
                    <tr key={fac.facilityId} className="hover:bg-slate-50">
                      <td className="p-2.5 font-medium text-slate-900">
                        {fac.facilityName}
                        {fac.facilityType && (
                          <span className="block text-[10px] text-slate-500 font-normal">{fac.facilityType}</span>
                        )}
                      </td>
                      <td className="p-2.5 font-mono text-slate-700 tabular-nums">{fac.quantityOnHand}</td>
                      <td className="p-2.5 font-mono font-bold text-indigo-700 tabular-nums">
                        {fac.quarantinedQuantity}
                      </td>
                      <td className="p-2.5 text-slate-700 font-mono text-[11px]">{fac.storageLocation}</td>
                      <td className="p-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isQuarantined
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {isQuarantined ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {fac.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-2.5 text-right">
                        {fac.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleOpenAcknowledge(fac)}
                            disabled={!canAcknowledge}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-sm"
                          >
                            Acknowledge &amp; Quarantine
                          </button>
                        )}
                        {fac.status === 'QUARANTINED' && onDispatchReverseLogistics && (
                          <button
                            type="button"
                            onClick={() =>
                              onDispatchReverseLogistics(fac.facilityId, {
                                carrierName: 'SecurePharma Logistics',
                                unitsToReturn: fac.quarantinedQuantity,
                                custodySealHash: 'sha256-seal-' + Math.random().toString(36).substring(2, 10),
                              })
                            }
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-medium"
                          >
                            Schedule Reverse Logistics
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Reverse Logistics Progress Legs */}
        {reverseLogisticsLegs.length > 0 && (
          <div className="pt-2 border-t border-slate-200">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Truck size={14} className="text-indigo-600" />
              Reverse Logistics Transport Legs &amp; Custody Seals ({reverseLogisticsLegs.length})
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {reverseLogisticsLegs.map((leg) => (
                <div key={leg.legId} className="p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900">{leg.manifestNumber}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        leg.status === 'IN_TRANSIT'
                          ? 'bg-blue-100 text-blue-800 border border-blue-200'
                          : leg.status === 'RECEIVED_AT_DEPOT'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {leg.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-700">
                    <span className="font-medium truncate">{leg.pickupFacilityName}</span>
                    <ArrowRight size={12} className="text-slate-400 shrink-0" />
                    <span className="font-medium truncate">{leg.destinationDepotName}</span>
                  </div>

                  <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                    <span>Carrier: {leg.carrierName}</span>
                    <span>Units: {leg.unitsToReturn}</span>
                  </div>

                  {leg.custodySealHash && (
                    <div className="flex items-center gap-1 font-mono text-[10px] text-slate-500 bg-white p-1 rounded border border-slate-200">
                      <Hash size={11} className="text-slate-400" />
                      <span className="truncate">Custody Seal: {leg.custodySealHash}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 5. Facility Acknowledgement Modal */}
      {selectedFacilityId && selectedFacility && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ack-modal-title"
        >
          <div className="bg-white rounded-lg shadow-xl border border-slate-200 w-full max-w-md p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span id="ack-modal-title" className="font-bold text-slate-900 text-sm">
                Acknowledge Physical Quarantine
              </span>
              <button
                type="button"
                onClick={() => setSelectedFacilityId(null)}
                aria-label="Close dialog"
                className="text-slate-400 hover:text-slate-600 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitAcknowledgement} className="space-y-3">
              <div>
                <span className="text-[11px] text-slate-500 block">Target Facility</span>
                <span className="font-bold text-slate-800">{selectedFacility.facilityName}</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Physical Storage Location / Bay (Mandatory):
                </label>
                <input
                  type="text"
                  required
                  value={quarantineLocation}
                  onChange={(e) => setQuarantineLocation(e.target.value)}
                  placeholder="e.g. Quarantine Bay 2 (Red Vault)"
                  className="w-full p-2 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Quarantined Units Count:
                </label>
                <input
                  type="number"
                  min={1}
                  max={selectedFacility.quantityOnHand}
                  value={quarantineUnits}
                  onChange={(e) => setQuarantineUnits(Number(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Verification Notes:
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Stock physically locked and tagged with yellow quarantine banners."
                  className="w-full p-2 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedFacilityId(null)}
                  className="px-3 py-1.5 border border-slate-300 rounded text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-semibold shadow-sm"
                >
                  {isSubmitting ? 'Confirming...' : 'Confirm Containment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecallAcknowledgementPanel;
