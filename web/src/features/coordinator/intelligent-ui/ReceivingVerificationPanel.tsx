import React, { useState } from 'react';
import { PackageCheck, AlertTriangle, CheckCircle2, XCircle, Barcode, ShieldAlert, Truck } from 'lucide-react';

export interface ScannedItem {
  sku: string;
  medicineName?: string;
  batchNumber: string;
  quantityScanned: number;
  expectedQuantity?: number;
  expiryDate?: string;
  isExpired?: boolean;
}

export interface AsnDiscrepancy {
  type: string;
  description: string;
  severity: 'Warning' | 'Error' | 'Critical';
  sku?: string;
  batchNumber?: string;
}

export interface ReceivingVerificationData {
  trackingNumber: string;
  purchaseOrderId: string;
  supplierName: string;
  status: 'ReadyForReview' | 'Confirmed' | 'DiscrepancyPending' | 'Rejected';
  scannedItems: ScannedItem[];
  discrepancies: AsnDiscrepancy[];
  destinationFacilityId: string;
}

export interface ReceivingVerificationPanelProps {
  data?: ReceivingVerificationData;
  trackingNumber?: string;
  purchaseOrderId?: string;
  supplierName?: string;
  status?: 'ReadyForReview' | 'Confirmed' | 'DiscrepancyPending' | 'Rejected';
  scannedItems?: ScannedItem[];
  discrepancies?: AsnDiscrepancy[];
  destinationFacilityId?: string;
  onConfirmReceipt?: (payload: { trackingNumber: string; notes?: string }) => Promise<void> | void;
}

export const ReceivingVerificationPanel: React.FC<ReceivingVerificationPanelProps> = (props) => {
  const d = props.data || (props as ReceivingVerificationData);
  const trackingNumber = d.trackingNumber || props.trackingNumber || '';
  const purchaseOrderId = d.purchaseOrderId || props.purchaseOrderId || '';
  const supplierName = d.supplierName || props.supplierName || 'Unknown Supplier';
  const initialStatus = d.status || props.status || 'ReadyForReview';
  const scannedItems = d.scannedItems || props.scannedItems || [];
  const discrepancies = d.discrepancies || props.discrepancies || [];
  const destinationFacilityId = d.destinationFacilityId || props.destinationFacilityId || '';
  const onConfirmReceipt = props.onConfirmReceipt;
  const [status, setStatus] = useState(initialStatus);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasCritical = discrepancies.some(d => d.severity === 'Critical');
  const hasErrors = discrepancies.some(d => d.severity === 'Error');

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      if (onConfirmReceipt) {
        await onConfirmReceipt({ trackingNumber, notes });
      } else {
        const response = await fetch('/api/procurement/receiving/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackingNumber,
            facilityId: destinationFacilityId,
            receivingNotes: notes,
            acknowledgedDiscrepancies: discrepancies.length > 0
          }),
        });
        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.message || 'Failed to confirm receipt');
        }
      }
      setStatus('Confirmed');
    } catch (err: unknown) {
      setErrorMessage((err as Error).message || 'An error occurred while confirming receiving.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <PackageCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-base">Advanced ASN Receiving & Verification</h3>
            <p className="text-xs text-muted-foreground">PO: {purchaseOrderId} | Tracking: {trackingNumber}</p>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
          status === 'Confirmed' ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' :
          status === 'DiscrepancyPending' || hasErrors ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
          'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
        }`}>
          {status}
        </span>
      </div>

      {/* Supplier & Facility Info */}
      <div className="grid grid-cols-2 gap-3 p-3 bg-muted/40 rounded-lg text-sm">
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground text-xs">Supplier:</span>
          <span className="font-medium text-foreground text-xs">{supplierName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Barcode className="w-4 h-4 text-muted-foreground" />
          <span className="text-muted-foreground text-xs">Destination:</span>
          <span className="font-medium text-foreground text-xs">{destinationFacilityId}</span>
        </div>
      </div>

      {/* Discrepancies Alert */}
      {discrepancies.length > 0 && (
        <div className="rounded-lg border border-amber-300/50 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-semibold">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>Scanning Discrepancies Detected ({discrepancies.length})</span>
          </div>
          <ul className="text-xs space-y-1 pl-6 list-disc text-amber-900 dark:text-amber-200">
            {discrepancies.map((d, idx) => (
              <li key={idx}>
                <span className="font-medium">[{d.type}]</span> {d.description} {d.batchNumber && `(Batch: ${d.batchNumber})`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Scanned Items Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/20 text-muted-foreground font-medium">
              <th className="py-2 px-3">Item / SKU</th>
              <th className="py-2 px-3">Batch</th>
              <th className="py-2 px-3 text-right">Expected</th>
              <th className="py-2 px-3 text-right">Scanned</th>
              <th className="py-2 px-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {scannedItems.map((item, idx) => {
              const matches = item.expectedQuantity === undefined || item.quantityScanned === item.expectedQuantity;
              return (
                <tr key={idx} className="hover:bg-muted/10">
                  <td className="py-2 px-3 font-medium text-foreground">
                    {item.medicineName || item.sku}
                    <div className="text-[10px] text-muted-foreground">{item.sku}</div>
                  </td>
                  <td className="py-2 px-3 font-mono">{item.batchNumber}</td>
                  <td className="py-2 px-3 text-right">{item.expectedQuantity ?? '-'}</td>
                  <td className="py-2 px-3 text-right font-semibold">{item.quantityScanned}</td>
                  <td className="py-2 px-3">
                    {item.isExpired ? (
                      <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                        <XCircle className="w-3.5 h-3.5" /> Expired
                      </span>
                    ) : matches ? (
                      <span className="inline-flex items-center gap-1 text-green-600 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Matched
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" /> Variance
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Receiving Notes and Actions */}
      {status !== 'Confirmed' && (
        <div className="space-y-3 pt-2 border-t border-border">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Receiving notes or discrepancy reconciliation comments..."
            className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary"
          />

          {errorMessage && (
            <p className="text-xs text-red-600 dark:text-red-400">{errorMessage}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              onClick={handleConfirm}
              disabled={isSubmitting || hasCritical}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              {isSubmitting ? 'Confirming Receipt...' : 'Confirm Physical Receiving & Update Inventory'}
            </button>
          </div>
        </div>
      )}

      {status === 'Confirmed' && (
        <div className="p-3 bg-green-50 dark:bg-green-950/40 rounded-lg flex items-center gap-2 text-green-800 dark:text-green-300 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>Goods receipt confirmed and authoritative inventory updated. PO status transitioned to Received.</span>
        </div>
      )}
    </div>
  );
};
