import React, { useState, useEffect, useCallback } from "react";
import {
  supplierPortalApi,
  type SupplierSummary,
  type SupplierPurchaseOrderSummary,
  type SupplierDeliverySummary,
  type AsnSubmissionResponse,
} from "../../services/supplierPortalApi";
import { PageHeader, KPICard } from "../../components/ui";
import { AdvanceShippingNoticeModal } from "./AdvanceShippingNoticeModal";
import { UpdateDeliveryDateModal } from "./UpdateDeliveryDateModal";
import { SupplierOrderDetailModal } from "./SupplierOrderDetailModal";
import styles from "../procurement/ProcurementPages.module.css";
import {
  Building2,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Search,
  Eye,
  Send,
  ShieldCheck,
} from "lucide-react";

export function SupplierPortalPage() {
  const [profile, setProfile] = useState<SupplierSummary | null>(null);
  const [orders, setOrders] = useState<SupplierPurchaseOrderSummary[]>([]);
  const [deliveries, setDeliveries] = useState<SupplierDeliverySummary[]>([]);
  const [activeTab, setActiveTab] = useState<"orders" | "deliveries">("orders");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal states
  const [selectedOrderForDetail, setSelectedOrderForDetail] = useState<string | null>(null);
  const [selectedOrderForAsn, setSelectedOrderForAsn] = useState<SupplierPurchaseOrderSummary | null>(null);
  const [selectedOrderForDate, setSelectedOrderForDate] = useState<SupplierPurchaseOrderSummary | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [profData, poData, delivData] = await Promise.all([
        supplierPortalApi.getProfile().catch(() => null),
        supplierPortalApi.getPurchaseOrders(),
        supplierPortalApi.getDeliveries(),
      ]);
      setProfile(profData);
      setOrders(poData);
      setDeliveries(delivData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier portal data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Filter orders
  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.facilityName.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || o.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const totalAwarded = orders.length;
  const pendingDispatch = orders.filter((o) => o.status === "Approved").length;
  const inTransit = deliveries.filter((d) => d.status === "Dispatched").length;
  const delivered = deliveries.filter((d) => d.status === "Delivered").length;

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Multi-Tenant B2B Supplier Portal"
        title={profile ? profile.name : "Supplier Collaboration Console"}
        subtitle="Authoritative purchase order management, expected delivery scheduling, and Advance Shipping Notice (ASN) dispatch."
      />

      {/* Profile & KPI Summary */}
      {profile && (
        <div
          style={{
            backgroundColor: "var(--bg-card, #ffffff)",
            border: "1px solid var(--border-color, #e2e8f0)",
            borderRadius: 12,
            padding: "16px 20px",
            marginBottom: 24,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                backgroundColor: "var(--color-primary-50, #f0fdfa)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Building2 size={26} color="var(--color-primary-700, #0f766e)" />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{profile.name}</h3>
                <span
                  style={{
                    backgroundColor: "#dcfce7",
                    color: "#15803d",
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: 12,
                  }}
                >
                  Verified Commercial Supplier
                </span>
              </div>
              <p style={{ margin: "4px 0 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
                Contact: {profile.contactPerson || "Supplier Officer"} • {profile.email} • Lead Time: {profile.leadTimeDays} days
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <ShieldCheck size={18} color="var(--color-primary-600)" />
            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Tenant Isolation Active: Zero access to hospital internal stock.
            </span>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className={styles.kpiGrid}>
        <KPICard
          label="Awarded Orders"
          value={totalAwarded.toString()}
          context="Allocated purchase orders"
          icon={<Package size={22} />}
        />
        <KPICard
          label="Awaiting Dispatch"
          value={pendingDispatch.toString()}
          context="Ready for ASN submission"
          icon={<Clock size={22} />}
        />
        <KPICard
          label="In-Transit ASNs"
          value={inTransit.toString()}
          context="Dispatched shipments"
          icon={<Truck size={22} />}
        />
        <KPICard
          label="Completed Deliveries"
          value={delivered.toString()}
          context="Physically inspected & received"
          icon={<CheckCircle2 size={22} />}
        />
      </div>

      {/* Notifications */}
      {successMessage && (
        <div
          style={{
            backgroundColor: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#166534",
            padding: "12px 16px",
            borderRadius: 8,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className={styles.alertError} style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: "flex", gap: 12, borderBottom: "1px solid var(--border-color, #e2e8f0)", marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => setActiveTab("orders")}
          style={{
            padding: "10px 16px",
            border: "none",
            background: "none",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            borderBottom: activeTab === "orders" ? "2px solid var(--color-primary-700, #0f766e)" : "none",
            color: activeTab === "orders" ? "var(--color-primary-700, #0f766e)" : "var(--text-secondary)",
          }}
        >
          Awarded Purchase Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("deliveries")}
          style={{
            padding: "10px 16px",
            border: "none",
            background: "none",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            borderBottom: activeTab === "deliveries" ? "2px solid var(--color-primary-700, #0f766e)" : "none",
            color: activeTab === "deliveries" ? "var(--color-primary-700, #0f766e)" : "var(--text-secondary)",
          }}
        >
          Advance Shipping Notices & Shipments ({deliveries.length})
        </button>
      </div>

      {activeTab === "orders" && (
        <>
          {/* Filters */}
          <div className={styles.toolbar}>
            <div className={styles.searchGroup}>
              <Search size={18} className={styles.searchIcon} />
              <input
                type="text"
                placeholder="Search orders by ID or hospital destination..."
                className={styles.searchInput}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <select
                className={styles.formSelect}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Approved">Approved (Awaiting Dispatch)</option>
                <option value="Dispatched">Dispatched</option>
                <option value="Received">Received</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Orders Table */}
          <div className={styles.tableCard}>
            {isLoading ? (
              <div style={{ textAlign: "center", padding: "40px 0" }}>
                <Clock size={28} className={styles.spin} />
                <p style={{ marginTop: 8, color: "var(--text-secondary)" }}>Loading awarded purchase orders...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0" }}>
                <Package size={36} color="var(--text-secondary)" style={{ opacity: 0.5 }} />
                <p style={{ marginTop: 12, fontWeight: 500 }}>No purchase orders found.</p>
                <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  Orders awarded to your organization will appear here.
                </span>
              </div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Destination Facility</th>
                    <th>Order Date</th>
                    <th>Items</th>
                    <th>Total Value</th>
                    <th>Status</th>
                    <th>Expected ETA</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((po) => (
                    <tr key={po.id}>
                      <td>
                        <strong>#{po.id.slice(0, 8)}</strong>
                      </td>
                      <td>
                        <div><strong>{po.facilityName}</strong></div>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{po.facilityAddress}</span>
                      </td>
                      <td>{new Date(po.requestedAt).toLocaleDateString()}</td>
                      <td>{po.itemsCount} lines</td>
                      <td><strong>${po.totalAmount.toFixed(2)}</strong></td>
                      <td>
                        <span
                          style={{
                            padding: "4px 10px",
                            borderRadius: 12,
                            fontSize: 12,
                            fontWeight: 600,
                            backgroundColor:
                              po.status === "Approved"
                                ? "#dcfce7"
                                : po.status === "Received"
                                ? "#e0e7ff"
                                : po.status === "Rejected"
                                ? "#fee2e2"
                                : "#f1f5f9",
                            color:
                              po.status === "Approved"
                                ? "#15803d"
                                : po.status === "Received"
                                ? "#3730a3"
                                : po.status === "Rejected"
                                ? "#b91c1c"
                                : "#475569",
                          }}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td>
                        {po.expectedAt ? (
                          <span>{new Date(po.expectedAt).toLocaleDateString()}</span>
                        ) : (
                          <span style={{ color: "var(--text-secondary)", fontStyle: "italic" }}>Not Set</span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className={styles.btnSecondary}
                            style={{ padding: "6px 10px", fontSize: 12 }}
                            onClick={() => setSelectedOrderForDetail(po.id)}
                            title="View PO Details"
                          >
                            <Eye size={14} style={{ marginRight: 4 }} />
                            Details
                          </button>

                          {po.status === "Approved" && (
                            <>
                              <button
                                type="button"
                                className={styles.btnSecondary}
                                style={{ padding: "6px 10px", fontSize: 12 }}
                                onClick={() => setSelectedOrderForDate(po)}
                                title="Update Delivery Date"
                              >
                                <Calendar size={14} style={{ marginRight: 4 }} />
                                Set ETA
                              </button>

                              <button
                                type="button"
                                className={styles.btnPrimary}
                                style={{ padding: "6px 10px", fontSize: 12 }}
                                onClick={() => setSelectedOrderForAsn(po)}
                                title="Submit Advance Shipping Notice"
                              >
                                <Send size={14} style={{ marginRight: 4 }} />
                                Submit ASN
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {activeTab === "deliveries" && (
        <div className={styles.tableCard}>
          {deliveries.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <Truck size={36} color="var(--text-secondary)" style={{ opacity: 0.5 }} />
              <p style={{ marginTop: 12, fontWeight: 500 }}>No shipments dispatched yet.</p>
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                Submit an Advance Shipping Notice against an approved purchase order to dispatch a shipment.
              </span>
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Tracking Number</th>
                  <th>Carrier / Provider</th>
                  <th>Status</th>
                  <th>Dispatched Date</th>
                  <th>Estimated Delivery Date</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {deliveries.map((del) => (
                  <tr key={del.id}>
                    <td><strong>{del.trackingNumber || "Pending"}</strong></td>
                    <td>{del.carrierName || "Direct Dispatch"}</td>
                    <td>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: 12,
                          fontSize: 12,
                          fontWeight: 600,
                          backgroundColor: del.status === "Delivered" ? "#dcfce7" : "#eff6ff",
                          color: del.status === "Delivered" ? "#15803d" : "#1d4ed8",
                        }}
                      >
                        {del.status}
                      </span>
                    </td>
                    <td>{del.dispatchedAt ? new Date(del.dispatchedAt).toLocaleDateString() : "-"}</td>
                    <td>{del.expectedAt ? new Date(del.expectedAt).toLocaleDateString() : "-"}</td>
                    <td><span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{del.notes || "-"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Modals */}
      {selectedOrderForDetail && (
        <SupplierOrderDetailModal
          orderId={selectedOrderForDetail}
          onClose={() => setSelectedOrderForDetail(null)}
          onOpenAsnModal={() => {
            const ord = orders.find((o) => o.id === selectedOrderForDetail);
            if (ord) setSelectedOrderForAsn(ord);
          }}
        />
      )}

      {selectedOrderForDate && (
        <UpdateDeliveryDateModal
          order={selectedOrderForDate}
          onClose={() => setSelectedOrderForDate(null)}
          onSuccess={(newDate) => {
            setSelectedOrderForDate(null);
            setSuccessMessage(`Delivery ETA updated to ${new Date(newDate).toLocaleDateString()}.`);
            void loadData();
          }}
        />
      )}

      {selectedOrderForAsn && (
        <AdvanceShippingNoticeModal
          order={selectedOrderForAsn}
          onClose={() => setSelectedOrderForAsn(null)}
          onSuccess={(res) => {
            setSelectedOrderForAsn(null);
            setSuccessMessage(`Advance Shipping Notice submitted! Tracking #${res.trackingNumber}. Destination hospital has been alerted.`);
            void loadData();
          }}
        />
      )}
    </div>
  );
}
