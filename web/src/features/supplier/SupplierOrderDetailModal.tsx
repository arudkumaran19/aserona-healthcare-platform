import React, { useEffect, useState } from "react";
import {
  supplierPortalApi,
  type SupplierPurchaseOrderDetail,
} from "../../services/supplierPortalApi";
import styles from "../procurement/ProcurementPages.module.css";
import {
  Building2,
  Package,
  Calendar,
  Truck,
  CheckCircle2,
  Clock,
  X,
  AlertCircle,
} from "lucide-react";

interface SupplierOrderDetailModalProps {
  orderId: string;
  onClose: () => void;
  onOpenAsnModal: () => void;
}

export function SupplierOrderDetailModal({
  orderId,
  onClose,
  onOpenAsnModal,
}: SupplierOrderDetailModalProps) {
  const [order, setOrder] = useState<SupplierPurchaseOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDetail() {
      setIsLoading(true);
      setError(null);
      try {
        const data = await supplierPortalApi.getPurchaseOrderById(orderId);
        setOrder(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load order details.");
      } finally {
        setIsLoading(false);
      }
    }
    void fetchDetail();
  }, [orderId]);

  return (
    <div className={styles.modalOverlay} role="dialog" aria-modal="true">
      <div className={styles.modalContent} style={{ maxWidth: 740 }}>
        <div className={styles.modalHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Package size={24} color="var(--color-primary-700, #0f766e)" />
            <div>
              <h2 className={styles.modalTitle}>Purchase Order Details</h2>
              <span className={styles.textMuted} style={{ fontSize: 13 }}>
                Order #{orderId.slice(0, 8)}
              </span>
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

        <div className={styles.modalBody}>
          {isLoading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <Clock size={28} className={styles.spin} />
              <p style={{ marginTop: 8, color: "var(--text-secondary)" }}>Loading order details...</p>
            </div>
          ) : error ? (
            <div className={styles.alertError}>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
          ) : order ? (
            <div>
              {/* Facility & Lifecycle Summary */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 16,
                  backgroundColor: "var(--bg-card-alt, #f8fafc)",
                  padding: 14,
                  borderRadius: 8,
                  marginBottom: 18,
                  border: "1px solid var(--border-color, #e2e8f0)",
                }}
              >
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                    Destination Facility
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>{order.facilityName}</div>
                  <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>{order.facilityAddress}</div>
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                    Authoritative Status
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: 12,
                        fontSize: 12,
                        fontWeight: 600,
                        backgroundColor:
                          order.status === "Approved"
                            ? "#dcfce7"
                            : order.status === "Received"
                            ? "#e0e7ff"
                            : "#f1f5f9",
                        color:
                          order.status === "Approved"
                            ? "#15803d"
                            : order.status === "Received"
                            ? "#3730a3"
                            : "#475569",
                      }}
                    >
                      {order.status}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 6 }}>
                    Requested: {new Date(order.requestedAt).toLocaleDateString()}
                    {order.approvedAt && ` • Approved: ${new Date(order.approvedAt).toLocaleDateString()}`}
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <h4 style={{ margin: "0 0 10px 0", fontSize: 15, fontWeight: 600 }}>Formulary Items</h4>
              <div className={styles.tableCard} style={{ marginBottom: 20 }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Medicine Name</th>
                      <th>Unit</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td><code>{item.medicineCode}</code></td>
                        <td><strong>{item.medicineName}</strong></td>
                        <td>{item.unit}</td>
                        <td>{item.requestedQuantity.toLocaleString()}</td>
                        <td>${item.unitPrice.toFixed(2)}</td>
                        <td>${item.totalPrice.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Delivery History */}
              <h4 style={{ margin: "0 0 10px 0", fontSize: 15, fontWeight: 600 }}>
                Shipment & ASN Telemetry
              </h4>
              {order.deliveries.length === 0 ? (
                <div style={{ padding: 14, backgroundColor: "var(--bg-card-alt)", borderRadius: 8, fontSize: 13, color: "var(--text-secondary)" }}>
                  No Advance Shipping Notice has been submitted yet for this order.
                </div>
              ) : (
                <div className={styles.tableCard}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Tracking Number</th>
                        <th>Carrier</th>
                        <th>Status</th>
                        <th>Dispatched</th>
                        <th>ETA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.deliveries.map((d) => (
                        <tr key={d.id}>
                          <td><strong>{d.trackingNumber || "Pending"}</strong></td>
                          <td>{d.carrierName || "Direct Carrier"}</td>
                          <td>
                            <span
                              style={{
                                padding: "2px 8px",
                                borderRadius: 10,
                                fontSize: 11,
                                fontWeight: 600,
                                backgroundColor: d.status === "Delivered" ? "#dcfce7" : "#eff6ff",
                                color: d.status === "Delivered" ? "#166534" : "#1d4ed8",
                              }}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td>{d.dispatchedAt ? new Date(d.dispatchedAt).toLocaleDateString() : "-"}</td>
                          <td>{d.expectedAt ? new Date(d.expectedAt).toLocaleDateString() : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className={styles.modalFooter}>
          <button type="button" className={styles.btnSecondary} onClick={onClose}>
            Close
          </button>
          {order && order.status === "Approved" && (
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={() => {
                onClose();
                onOpenAsnModal();
              }}
            >
              <Truck size={16} style={{ marginRight: 6 }} />
              Submit Advance Shipping Notice
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
