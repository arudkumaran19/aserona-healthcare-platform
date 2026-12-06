/**
 * Pharmacist and Store Professional Workspace
 * Clinical pharmacy operations center for product availability, GS1 barcode lookup,
 * batch/lot FEFO expiry management, cold-chain excursion logs, recall containment,
 * and formulary logistics inspection.
 */

import React, { useState, useMemo, useEffect } from "react";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../../components/ui";
import { BentoCardPrimitive } from "../../components/ui/BentoCardPrimitive";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import { RecallContainmentRadar } from "../../components/telemetry/RecallContainmentRadar";
import { FormularyLogisticsMatrix } from "../../components/telemetry/FormularyLogisticsMatrix";
import {
  MOCK_PHARMACIST_BATCHES,
  MOCK_COLD_CHAIN_INCIDENTS,
  MOCK_PHARMACIST_QUARANTINES,
  MOCK_RECALL_PROPS,
  MOCK_FORMULARY_PROPS,
  type PharmacistBatchItem,
} from "./fixtures/workspaceFixtures";
import type { QuarantineRecordDto } from "../../services/coldChainApi";
import {
  Pill,
  Calendar,
  AlertOctagon,
  ShieldAlert,
  CheckCircle2,
  Clock,
  QrCode,
  Thermometer,
} from "lucide-react";

export function PharmacistWorkspace() {
  const { user, canManageMedicineAndExpiry } = useAuth();
  const [activeTab, setActiveTab] = useState<"batches" | "expiry" | "recalls" | "coldchain" | "formulary">("batches");
  const [barcodeSearch, setBarcodeSearch] = useState("");
  const [batches, setBatches] = useState<PharmacistBatchItem[]>(MOCK_PHARMACIST_BATCHES);
  const [quarantines, setQuarantines] = useState<QuarantineRecordDto[]>(MOCK_PHARMACIST_QUARANTINES);
  const [ackModalOpen, setAckModalOpen] = useState(false);
  const [ackLocation, setAckLocation] = useState("Vault Shelf C-12");
  const [ackSignature, setAckSignature] = useState("");
  const [recallAcknowledged, setRecallAcknowledged] = useState(false);
  const [rescueTransferTriggered, setRescueTransferTriggered] = useState(false);
  const [lastQuarantinedBatchId, setLastQuarantinedBatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!ackModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAckModalOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ackModalOpen]);

  // Authorization check
  const canModifyLots = canManageMedicineAndExpiry();

  // Metrics
  const expiring30dCount = useMemo(
    () => batches.filter((b) => b.daysRemaining <= 30 && b.status === "ACTIVE").length,
    [batches]
  );

  const activeQuarantineCount = useMemo(
    () => quarantines.filter((q) => q.status === "ACTIVE").length,
    [quarantines]
  );

  // Filter batches by barcode or text search
  const filteredBatches = useMemo(() => {
    if (!barcodeSearch.trim()) return batches;
    const query = barcodeSearch.toLowerCase().trim();
    return batches.filter(
      (b) =>
        b.batchNumber.toLowerCase().includes(query) ||
        b.gtin.includes(query) ||
        b.medicineName.toLowerCase().includes(query) ||
        b.medicineCode.toLowerCase().includes(query)
    );
  }, [batches, barcodeSearch]);

  // Quarantine Batch Action
  const handleQuarantineLot = (batchId: string) => {
    if (!canModifyLots) return;
    setBatches((prev) =>
      prev.map((b) => (b.id === batchId ? { ...b, status: "QUARANTINED" as const, storageZone: "Quarantine Vault" } : b))
    );
    setLastQuarantinedBatchId(batchId);
    const target = batches.find((b) => b.id === batchId);
    if (target) {
      const newQuarantine: QuarantineRecordDto = {
        id: `qr-${Date.now()}`,
        batchId: target.id,
        facilityId: "fac-st-jude",
        quarantineReason: `Immediate manual quarantine trigger by Pharmacist (${user?.email ?? "User"}).`,
        status: "ACTIVE",
        quarantinedAtUtc: new Date().toISOString(),
        quarantinedByUserId: user?.userId ?? "user-pharm",
      };
      setQuarantines((prev) => [newQuarantine, ...prev]);
    }
  };

  const handleUndoQuarantine = (batchId: string) => {
    setBatches((prev) =>
      prev.map((b) => (b.id === batchId ? { ...b, status: "ACTIVE" as const, storageZone: "General Ambient" } : b))
    );
    setQuarantines((prev) => prev.filter((q) => q.batchId !== batchId));
    setLastQuarantinedBatchId(null);
  };

  const handleAcknowledgeRecall = (e: React.FormEvent) => {
    e.preventDefault();
    setRecallAcknowledged(true);
    setAckModalOpen(false);
  };

  // Columns for Batch & Lot Ledger
  const batchColumns: ColumnDef<PharmacistBatchItem>[] = [
    {
      key: "batchNumber",
      header: "Batch / Lot #",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold" style={{ color: "#0f172a" }}>
            {row.batchNumber}
          </span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b", fontFamily: "monospace" }}>
            GTIN: {row.gtin}
          </div>
        </div>
      ),
    },
    {
      key: "medicineName",
      header: "Medicine & Formulation",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.medicineName}</div>
          <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
            {row.strength} · {row.dosageForm}
          </div>
        </div>
      ),
    },
    {
      key: "quantityOnHand",
      header: "On Hand",
      isNumeric: true,
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: "#0f766e" }}>
          {row.quantityOnHand.toLocaleString()}
        </span>
      ),
    },
    {
      key: "expiryDateUtc",
      header: "Expiry Date & Countdown",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums">{row.expiryDateUtc.slice(0, 10)}</span>
          <div
            className="font-mono tabular-nums font-bold"
            style={{
              fontSize: "0.6875rem",
              color: row.daysRemaining <= 30 ? "#dc2626" : row.daysRemaining <= 60 ? "#d97706" : "#16a34a",
            }}
          >
            {row.daysRemaining} days remaining
          </div>
        </div>
      ),
    },
    {
      key: "storageZone",
      header: "Zone Location",
      render: (row) => (
        <span style={{ fontSize: "0.75rem", color: "#475569" }}>
          {row.storageZone}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (row) => {
        const badgeColors = {
          ACTIVE: { bg: "#ecfdf5", border: "#a7f3d0", text: "#059669", icon: CheckCircle2 },
          QUARANTINED: { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", icon: ShieldAlert },
          EXPIRED: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", icon: Clock },
          RECALLED: { bg: "#fff1f2", border: "#fecdd3", text: "#e11d48", icon: AlertOctagon },
        }[row.status];
        const Icon = badgeColors.icon;
        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "2px 8px",
              borderRadius: "4px",
              fontSize: "0.6875rem",
              fontWeight: 700,
              background: badgeColors.bg,
              border: `1px solid ${badgeColors.border}`,
              color: badgeColors.text,
            }}
          >
            <Icon size={12} />
            {row.status}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Clinical Action",
      align: "right",
      render: (row) => {
        if (row.status === "QUARANTINED") {
          return <span style={{ fontSize: "0.75rem", color: "#dc2626", fontWeight: 600 }}>Quarantined</span>;
        }

        return (
          <button
            type="button"
            disabled={!canModifyLots}
            aria-disabled={!canModifyLots}
            title={
              !canModifyLots
                ? "Requires Pharmacist, StoreOfficer, or AddMedicineAndExpiryAccess authorization"
                : "Quarantine this lot"
            }
            onClick={() => {
              if (canModifyLots) handleQuarantineLot(row.id);
            }}
            style={{
              padding: "4px 10px",
              borderRadius: "6px",
              background: "#ffffff",
              color: "#dc2626",
              border: "1px solid #fecaca",
              fontSize: "0.75rem",
              fontWeight: 600,
              cursor: canModifyLots ? "pointer" : "not-allowed",
              opacity: canModifyLots ? 1 : 0.5,
            }}
          >
            Quarantine Lot
          </button>
        );
      },
    },
  ];

  // Expiry FEFO table columns
  const fefoColumns: ColumnDef<PharmacistBatchItem>[] = [
    {
      key: "batchNumber",
      header: "Lot # / GTIN",
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold">{row.batchNumber}</span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.medicineName}</div>
        </div>
      ),
    },
    {
      key: "daysRemaining",
      header: "FEFO Ranking",
      isNumeric: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-bold" style={{ color: row.daysRemaining <= 30 ? "#dc2626" : "#d97706" }}>
          {row.daysRemaining} days left (FEFO Priority)
        </span>
      ),
    },
    {
      key: "quantityOnHand",
      header: "Units at Risk",
      isNumeric: true,
      render: (row) => <span className="font-mono tabular-nums font-semibold">{row.quantityOnHand} units</span>,
    },
    {
      key: "action",
      header: "Redistribution",
      align: "right",
      render: () => (
        <button
          type="button"
          onClick={() => setRescueTransferTriggered(true)}
          style={{
            padding: "4px 10px",
            background: "#0f766e",
            color: "#ffffff",
            borderRadius: "6px",
            border: "none",
            fontSize: "0.75rem",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Propose Rescue Transfer
        </button>
      ),
    },
  ];

  return (
    <div style={{ padding: "24px 28px", maxWidth: "1600px", margin: "0 auto" }}>
      {/* Workspace Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        <PageHeader
          eyebrow="Clinical Pharmacy & Material Management"
          title="Pharmacist & Store Professional Workspace"
          subtitle="Batch traceability, GS1 barcode lookup, FEFO expiry management, cold-chain excursion logs, recall containment, and non-conflated formulary comparison."
        />

        {/* GS1 Barcode Quick Lookup */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 12px",
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: "8px",
              boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
            }}
          >
            <QrCode size={16} style={{ color: "#0f766e" }} />
            <input
              type="text"
              placeholder="Scan GS1 Barcode / Lot #..."
              value={barcodeSearch}
              onChange={(e) => setBarcodeSearch(e.target.value)}
              aria-label="Scan GS1 Barcode or Lot Number"
              style={{
                border: "none",
                outline: "none",
                fontSize: "0.8125rem",
                width: "220px",
                fontFamily: "monospace",
              }}
            />
            {barcodeSearch && (
              <button
                type="button"
                onClick={() => setBarcodeSearch("")}
                style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "0.75rem" }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bento Metric Ribbon (4 Dense KPI Tiles) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "14px",
          marginBottom: "24px",
        }}
      >
        <BentoCardPrimitive
          title="Expiry Exposure <30d"
          value={expiring30dCount}
          subtext="FEFO prioritized batches requiring action"
          icon={Calendar}
          iconColor="#d97706"
          iconBg="#fffbeb"
          badge={expiring30dCount > 0 ? { label: "FEFO ACTION", variant: "warning" } : undefined}
        />
        <BentoCardPrimitive
          title="Active Lot Quarantines"
          value={activeQuarantineCount}
          subtext="Batches isolated in physical quarantine vault"
          icon={ShieldAlert}
          iconColor="#dc2626"
          iconBg="#fef2f2"
          badge={activeQuarantineCount > 0 ? { label: "ISOLATED LOTS", variant: "critical" } : undefined}
        />
        <BentoCardPrimitive
          title="Active Regulatory Recalls"
          value="1 Active"
          subtext="Class I Recall in progress (Heparin Sodium)"
          icon={AlertOctagon}
          iconColor="#e11d48"
          iconBg="#fff1f2"
          badge={{ label: "CLASS I RADAR", variant: "critical" }}
        />
        <BentoCardPrimitive
          title="Verified Formulary Lots"
          value={batches.length}
          subtext="Monitored in hospital catalog"
          icon={Pill}
          iconColor="#0f766e"
          iconBg="#f0fdfa"
          badge={{ label: "100% AUDITED", variant: "optimal" }}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid #e2e8f0",
          marginBottom: "20px",
          overflowX: "auto",
        }}
        role="tablist"
        aria-label="Pharmacist Workspace Tabs"
      >
        {[
          { id: "batches", label: "Product Availability & Lot Ledger" },
          { id: "expiry", label: "Expiry Exposure & FEFO Timeline" },
          { id: "recalls", label: "Recall Alerts & Containment Radar" },
          { id: "coldchain", label: "Cold-Chain Excursions & Incident Log" },
          { id: "formulary", label: "Formulary Logistics Matrix" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "transparent",
                borderBottom: isActive ? "2px solid #0f766e" : "2px solid transparent",
                color: isActive ? "#0f766e" : "#64748b",
                fontWeight: isActive ? 700 : 500,
                fontSize: "0.875rem",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 150ms ease",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Product Availability & Lot Ledger */}
      {activeTab === "batches" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {lastQuarantinedBatchId && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: "12px 16px",
                background: "#fffbeb",
                border: "1px solid #fde68a",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                fontSize: "0.8125rem",
                color: "#92400e",
              }}
            >
              <span>
                Lot quarantined network-wide. You may reverse this operation if performed in error.
              </span>
              <button
                type="button"
                onClick={() => handleUndoQuarantine(lastQuarantinedBatchId)}
                className="focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
                style={{
                  padding: "4px 10px",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  background: "#ffffff",
                  border: "1px solid #d97706",
                  color: "#92400e",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                Undo Quarantine
              </button>
            </div>
          )}
          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Hospital Lot & Batch Inventory
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Physical balances, expiration dates, and logical quarantine locks.
              </p>
            </div>

            <DataTablePrimitive
              columns={batchColumns}
              data={filteredBatches}
              keyExtractor={(row) => row.id}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Expiry Exposure & FEFO Timeline */}
      {activeTab === "expiry" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Expiry breakdown cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
            <div style={{ padding: "16px", background: "#fef2f2", borderRadius: "10px", border: "1px solid #fecaca" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#dc2626", textTransform: "uppercase" }}>
                Critical FEFO (&le; 30 Days)
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#991b1b", margin: "4px 0" }}>
                {batches.filter((b) => b.daysRemaining <= 30).length} Lots
              </div>
              <div style={{ fontSize: "0.75rem", color: "#7f1d1d" }}>Immediate picking priority or inter-hospital transfer.</div>
            </div>

            <div style={{ padding: "16px", background: "#fffbeb", borderRadius: "10px", border: "1px solid #fde68a" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#d97706", textTransform: "uppercase" }}>
                Warning Window (31 - 60 Days)
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#92400e", margin: "4px 0" }}>
                {batches.filter((b) => b.daysRemaining > 30 && b.daysRemaining <= 60).length} Lots
              </div>
              <div style={{ fontSize: "0.75rem", color: "#78350f" }}>Monitor consumption velocity against buffer runway.</div>
            </div>

            <div style={{ padding: "16px", background: "#ecfdf5", borderRadius: "10px", border: "1px solid #a7f3d0" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>
                Monitored Runway (61 - 90 Days)
              </div>
              <div className="font-mono tabular-nums" style={{ fontSize: "1.75rem", fontWeight: 700, color: "#065f46", margin: "4px 0" }}>
                {batches.filter((b) => b.daysRemaining > 60 && b.daysRemaining <= 90).length} Lots
              </div>
              <div style={{ fontSize: "0.75rem", color: "#047857" }}>Standard hospital stock cover within nominal parameters.</div>
            </div>
          </div>

          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                FEFO Picking Prioritization Queue
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Ranked by shortest expiration runway to prevent write-offs.
              </p>
            </div>

            <DataTablePrimitive
              columns={fefoColumns}
              data={batches.filter((b) => b.daysRemaining <= 60)}
              keyExtractor={(row) => row.id}
            />

            {rescueTransferTriggered && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "12px 16px",
                  background: "#f0fdfa",
                  border: "1px solid #ccfbf1",
                  borderRadius: "8px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckCircle2 size={16} style={{ color: "#0f766e" }} />
                  <span style={{ fontSize: "0.8125rem", color: "#0f766e", fontWeight: 600 }}>
                    Expiry Rescue Transfer drafted to Central Depot. Awaiting Facility Manager sign-off.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Recall Alerts & Containment Radar */}
      {activeTab === "recalls" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#e11d48", textTransform: "uppercase" }}>
                  Regulatory Health Surveillance Intercept
                </div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                  GS1 Recall Containment Radar
                </h3>
              </div>

              {!recallAcknowledged ? (
                <button
                  type="button"
                  onClick={() => setAckModalOpen(true)}
                  style={{
                    padding: "8px 14px",
                    background: "#e11d48",
                    color: "#ffffff",
                    borderRadius: "6px",
                    border: "none",
                    fontSize: "0.8125rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Submit Facility Acknowledgment
                </button>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    borderRadius: "6px",
                    color: "#059669",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                  }}
                >
                  <CheckCircle2 size={14} />
                  Facility Acknowledged & Locked
                </div>
              )}
            </div>

            {/* Integrated RecallContainmentRadar */}
            <RecallContainmentRadar
              recallRecord={MOCK_RECALL_PROPS.recallRecord}
              affectedFacilities={MOCK_RECALL_PROPS.affectedFacilities}
              potentialMatches={MOCK_RECALL_PROPS.potentialMatches}
              inTransitShipments={MOCK_RECALL_PROPS.inTransitShipments}
              isContainmentComplete={MOCK_RECALL_PROPS.isContainmentComplete}
              onAcknowledge={async () => {
                setRecallAcknowledged(true);
              }}
            />
          </div>

          {/* Facility Acknowledgment Dialog */}
          {ackModalOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ack-modal-title"
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(15, 23, 42, 0.6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 200,
              }}
            >
              <div
                style={{
                  background: "#ffffff",
                  borderRadius: "12px",
                  padding: "24px",
                  maxWidth: "500px",
                  width: "100%",
                  boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)",
                }}
              >
                <h3 id="ack-modal-title" style={{ fontSize: "1.125rem", fontWeight: 700, margin: "0 0 8px" }}>
                  Facility Recall Containment Acknowledgment
                </h3>
                <p style={{ fontSize: "0.8125rem", color: "#64748b", margin: "0 0 16px" }}>
                  Record the physical quarantine location and apply electronic signature for Class I Recall: Heparin Sodium.
                </p>

                <form onSubmit={handleAcknowledgeRecall}>
                  <div style={{ marginBottom: "14px" }}>
                    <label htmlFor="ack-location-input" style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                      Exact Physical Quarantine Location
                    </label>
                    <input
                      id="ack-location-input"
                      type="text"
                      required
                      value={ackLocation}
                      onChange={(e) => setAckLocation(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        fontSize: "0.8125rem",
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: "20px" }}>
                    <label htmlFor="ack-signature-input" style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                      Electronic Signature (Full Name & Professional License #)
                    </label>
                    <input
                      id="ack-signature-input"
                      type="text"
                      required
                      placeholder="e.g. Dr. Jane Doe, PharmD #PH-98124"
                      value={ackSignature}
                      onChange={(e) => setAckSignature(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        border: "1px solid #cbd5e1",
                        borderRadius: "6px",
                        fontSize: "0.8125rem",
                      }}
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={() => setAckModalOpen(false)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: "6px",
                        background: "#ffffff",
                        border: "1px solid #cbd5e1",
                        color: "#475569",
                        fontWeight: 600,
                        fontSize: "0.8125rem",
                        cursor: "pointer",
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      style={{
                        padding: "8px 16px",
                        borderRadius: "6px",
                        background: "#e11d48",
                        border: "none",
                        color: "#ffffff",
                        fontWeight: 700,
                        fontSize: "0.8125rem",
                        cursor: "pointer",
                      }}
                    >
                      Sign & Lock Containment
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Cold-Chain Excursions & Incident Log */}
      {activeTab === "coldchain" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "16px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "14px" }}>
              <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                Cold-Chain Excursion Logs & Immediate Quarantine
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Pharmacist operational power to lock affected lots and record GxP excursion observations.
              </p>
            </div>

            {MOCK_COLD_CHAIN_INCIDENTS.map((inc) => (
              <div
                key={inc.id}
                style={{
                  padding: "16px",
                  borderRadius: "8px",
                  border: "1px solid #fecaca",
                  background: "#fef2f2",
                  marginBottom: "12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Thermometer size={16} style={{ color: "#dc2626" }} />
                      <span style={{ fontWeight: 700, color: "#991b1b", fontSize: "0.875rem" }}>
                        Thermal Excursion Observed: {inc.recordedTemperature}°C (Limit: {inc.maxThreshold}°C)
                      </span>
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#7f1d1d", marginTop: "4px" }}>
                      Sensor: {inc.sensorId} · Duration: {inc.durationMinutes} min · Zone: {inc.storageZone}
                    </div>
                  </div>

                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: "4px",
                      background: "#dc2626",
                      color: "#ffffff",
                      fontSize: "0.6875rem",
                      fontWeight: 700,
                    }}
                  >
                    MKT EXCURSION
                  </span>
                </div>

                <p style={{ fontSize: "0.8125rem", color: "#450a0a", margin: "10px 0" }}>
                  {inc.notes}
                </p>

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    Status: <strong>Quarantine Vault Enforced</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Formulary Logistics Matrix */}
      {activeTab === "formulary" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              padding: "20px",
              background: "#ffffff",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
                WHO NEML & National Formulary Integration
              </div>
              <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
                Formulary Logistics & Verified Product Comparison
              </h3>
              <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
                Anti-conflation guardrail: Zero therapeutic substitution claims. Non-clinical logistics availability only.
              </p>
            </div>

            {/* Integrated FormularyLogisticsMatrix */}
            <FormularyLogisticsMatrix
              items={MOCK_FORMULARY_PROPS.items}
              authorizedFacilities={MOCK_FORMULARY_PROPS.authorizedFacilities}
              dataQualityStatus={MOCK_FORMULARY_PROPS.dataQualityStatus}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default PharmacistWorkspace;
