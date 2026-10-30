import React, { useState } from "react";
import {
  supplierPortalApi,
  type SupplierPurchaseOrderSummary,
  type AdvanceShippingNoticeRequest,
  type AsnSubmissionResponse,
} from "../../services/supplierPortalApi";
import styles from "../procurement/ProcurementPages.module.css";
import {
  Truck,
  Package,
  Calendar,
  AlertCircle,
  CheckCircle2,
  X,
  ShieldAlert,
} from "lucide-react";

interface AdvanceShippingNoticeModalProps {
  order: SupplierPurchaseOrderSummary;
  onClose: () => void;
  onSuccess: (response: AsnSubmissionResponse) => void;
}

export function AdvanceShippingNoticeModal({
  order,
  onClose,
  onSuccess,
}: AdvanceShippingNoticeModalProps) {
  const [carrierName, setCarrierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize batch items with sample or default inputs
  const [batchItems, setBatchItems] = useState(() =>
    Array.from({ length: Math.max(1, order.itemsCount) }, (_, idx) => ({
      // If items are populated from order, use medicineId, otherwise temporary placeholder
      medicineId: "33333333-3333-3333-3333-333333333333", // Amoxicillin or default medicine
      batchNumber: `BATCH-${Date.now().toString().slice(-6)}-${idx + 1}`,
      expiryDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      manufacturingDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      quantity: 50,
    }))
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!carrierName.trim()) {
      setError("Please specify the logistics carrier / shipping company.");
      return;
    }

    if (!trackingNumber.trim()) {
      setError("Please provide a valid shipment tracking number.");
      return;
    }

    if (!estimatedDeliveryDate) {
      setError("Please specify the estimated delivery date.");
      return;
    }

    const etaDate = new Date(estimatedDeliveryDate);
    if (etaDate <= new Date()) {
      setError("Estimated delivery date must be in the future.");
      return;
    }

    for (const item of batchItems) {
      if (!item.batchNumber.trim()) {
        setError("All items must include a valid batch number for clinical traceability.");
        return;
      }
      if (item.quantity <= 0) {
        setError("Shipped quantity must be greater than zero.");
        return;
      }
      const expDate = new Date(item.expiryDate);
      const minExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      if (expDate <= minExpiry) {
        setError("Expiry date must be at least 30 days in the future.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload: AdvanceShippingNoticeRequest = {
        carrierName: carrierName.trim(),
        trackingNumber: trackingNumber.trim(),
        estimatedDeliveryDate,
        notes: notes.trim() || undefined,
        items: batchItems.map((b) => ({
          medicineId: b.medicineId,
          batchNumber: b.batchNumber.trim(),
          expiryDate: b.expiryDate,
          manufacturingDate: b.manufacturingDate || undefined,
          quantity: Number(b.quantity),
        })),
      };

      const res = await supplierPortalApi.submitAsn(order.id, payload);
      onSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit Advance Shipping Notice.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.modalOverlay} role="dialog" aria-modal="true">
      <div className={styles.modalContent} style={{ maxWidth: 680 }}>
        <div className={styles.modalHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Truck size={24} color="var(--color-primary-700, #0f766e)" />
            <div>
              <h2 className={styles.modalTitle}>Advance Shipping Notice (ASN)</h2>
              <p className={styles.textMuted} style={{ margin: 0, fontSize: 13 }}>
                Order #{order.id.slice(0, 8)} • Destination: {order.facilityName}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.modalBody}>
            {/* Regulatory Notice Banner */}
            <div
              style={{
                backgroundColor: "var(--color-info-50, #eff6ff)",
                border: "1px solid var(--color-info-200, #bfdbfe)",
                borderRadius: 8,
                padding: "12px 14px",
                marginBottom: 16,
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <ShieldAlert size={20} color="var(--color-info-700, #1d4ed8)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, color: "var(--color-info-900, #1e3a8a)", lineHeight: 1.4 }}>
                <strong>Quality Assurance Notice:</strong> Submitting an ASN transmits shipment telemetry and batch details to the hospital receiving dock. Physical inventory will <strong>not</strong> be credited until hospital staff complete receiving inspection upon arrival.
              </div>
            </div>

            {error && (
              <div className={styles.alertError} style={{ marginBottom: 16 }}>
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Carrier / Logistics Provider *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. DHL Express, Central Fleet"
                  value={carrierName}
                  onChange={(e) => setCarrierName(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Shipment Tracking Number *</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="e.g. TRK-2026-98124"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Estimated Delivery Date (ETA) *</label>
                <input
                  type="date"
                  className={styles.formInput}
                  value={estimatedDeliveryDate}
                  min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
                  onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Dispatch Notes (Optional)</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder="Temperature controlled: 2°C - 8°C"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Batch & Item Details</h4>
                <span style={{ fontSize: 12, color: "var(--text-secondary, #64748b)" }}>
                  Mandatory clinical traceability
                </span>
              </div>

              {batchItems.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: "var(--bg-card-alt, #f8fafc)",
                    border: "1px solid var(--border-color, #e2e8f0)",
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11, fontWeight: 500, color: "var(--text-secondary)" }}>
                        Batch Number *
                      </label>
                      <input
                        type="text"
                        className={styles.formInput}
                        value={item.batchNumber}
                        onChange={(e) => {
                          const updated = [...batchItems];
                          updated[idx].batchNumber = e.target.value;
                          setBatchItems(updated);
                        }}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 11, fontWeight: 500, color: "var(--text-secondary)" }}>
                        Expiry Date *
                      </label>
                      <input
                        type="date"
                        className={styles.formInput}
                        value={item.expiryDate}
                        onChange={(e) => {
                          const updated = [...batchItems];
                          updated[idx].expiryDate = e.target.value;
                          setBatchItems(updated);
                        }}
                        required
                      />
                    </div>

                    <div>
                      <label style={{ fontSize: 11, fontWeight: 500, color: "var(--text-secondary)" }}>
                        Shipped Quantity *
                      </label>
                      <input
                        type="number"
                        min={1}
                        className={styles.formInput}
                        value={item.quantity}
                        onChange={(e) => {
                          const updated = [...batchItems];
                          updated[idx].quantity = Number(e.target.value);
                          setBatchItems(updated);
                        }}
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.btnPrimary}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting Notice..." : "Confirm & Dispatch ASN"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
