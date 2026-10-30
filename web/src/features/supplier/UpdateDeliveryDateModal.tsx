import React, { useState } from "react";
import {
  supplierPortalApi,
  type SupplierPurchaseOrderSummary,
} from "../../services/supplierPortalApi";
import styles from "../procurement/ProcurementPages.module.css";
import { Calendar, AlertCircle, X } from "lucide-react";

interface UpdateDeliveryDateModalProps {
  order: SupplierPurchaseOrderSummary;
  onClose: () => void;
  onSuccess: (updatedDate: string) => void;
}

export function UpdateDeliveryDateModal({
  order,
  onClose,
  onSuccess,
}: UpdateDeliveryDateModalProps) {
  const [deliveryDate, setDeliveryDate] = useState(
    order.expectedAt ? order.expectedAt.split("T")[0] : ""
  );
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!deliveryDate) {
      setError("Please select a target delivery date.");
      return;
    }

    const selectedDate = new Date(deliveryDate);
    if (selectedDate < new Date(new Date().setHours(0, 0, 0, 0))) {
      setError("Expected delivery date cannot be in the past.");
      return;
    }

    setIsSubmitting(true);
    try {
      await supplierPortalApi.updateDeliveryDate(order.id, deliveryDate, notes.trim() || undefined);
      onSuccess(deliveryDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update delivery date.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className={styles.modalOverlay} role="dialog" aria-modal="true">
      <div className={styles.modalContent} style={{ maxWidth: 480 }}>
        <div className={styles.modalHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Calendar size={22} color="var(--color-primary-700, #0f766e)" />
            <h2 className={styles.modalTitle}>Set Estimated Delivery Date</h2>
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
            {error && (
              <div className={styles.alertError} style={{ marginBottom: 14 }}>
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Target Delivery Date (ETA) *</label>
              <input
                type="date"
                className={styles.formInput}
                value={deliveryDate}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) => setDeliveryDate(e.target.value)}
                required
              />
              <span className={styles.textMuted} style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                Hospital facility: {order.facilityName}
              </span>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Status Notes / Comments</label>
              <textarea
                className={styles.formInput}
                rows={3}
                placeholder="e.g. Scheduled for courier pickup tomorrow morning."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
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
              {isSubmitting ? "Updating..." : "Save Delivery Date"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
