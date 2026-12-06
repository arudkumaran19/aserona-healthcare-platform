import { ThermalCorridorWidget } from "./ThermalCorridorWidget";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageHeader, KPICard } from "../../components/ui";
import { Breadcrumbs } from "../../components/common/Breadcrumbs";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { inventoryApi } from "../../services/inventoryApi";
import {
  coldChainApi,
  ColdChainObservationDto,
  getObservationTimestamp,
  getQuarantineBatchId,
  getQuarantineInitiatedAt,
  getQuarantineReason,
  isQuarantineActive,
  QuarantineRecordDto,
} from "../../services/coldChainApi";
import { redistributionApi } from "../../services/redistributionApi";
import { useAuth } from "../auth/AuthContext";
import { calculateGs1CheckDigit } from "../../components/interop/Gs1BarcodeValidator";
import type { Batch, Facility, Inventory, Medicine, StockTransaction } from "../../types/inventory";
import type { TransferDto } from "../../types/redistribution";
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Sliders,
  Activity,
  Lock,
  Thermometer,
  Barcode,
  Truck,
  Unlock,
  Trash2,
  Layers,
  Boxes,
  Calendar,
  Clock,
} from "lucide-react";

export function BatchDetailPage() {
  const { id } = useParams();
  const { canManageMedicineAndExpiry, hasAnyRole } = useAuth();
  const canManage = canManageMedicineAndExpiry();
  const canResolveQuarantine = hasAnyRole([
    "FacilityManager",
    "FACILITY_MANAGER",
    "Administrator",
    "ADMIN",
  ]);
  const canInitiateQuarantine = hasAnyRole([
    "FacilityManager",
    "FACILITY_MANAGER",
    "Administrator",
    "ADMIN",
    "OperationalStaff",
    "STORE_OFFICER",
    "StoreOfficer",
    "StoreOperator",
  ]);

  const [batch, setBatch] = useState<Batch>();
  const [medicine, setMedicine] = useState<Medicine>();
  const [facility, setFacility] = useState<Facility>();
  const [balance, setBalance] = useState<Inventory>();
  const [facilityBatches, setFacilityBatches] = useState<Batch[]>([]);
  const [quarantines, setQuarantines] = useState<QuarantineRecordDto[]>([]);
  const [observations, setObservations] = useState<ColdChainObservationDto[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [transfers, setTransfers] = useState<TransferDto[]>([]);

  const [reason, setReason] = useState("");
  const [confirmRetireOpen, setConfirmRetireOpen] = useState(false);

  const [delta, setDelta] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [quarantineReason, setQuarantineReason] = useState("");
  const [storageZoneInput, setStorageZoneInput] = useState("");

  const [resolutionNotes, setResolutionNotes] = useState("");
  const [pendingDisposition, setPendingDisposition] = useState<"RELEASED" | "DISPOSED" | null>(null);

  const [gtinInput, setGtinInput] = useState("");
  const [serialInput, setSerialInput] = useState("");
  const [gtinVerifyResult, setGtinVerifyResult] = useState<{
    status: "idle" | "valid-format" | "verified" | "unverified" | "invalid-format";
    message: string;
  }>({ status: "idle", message: "" });
  const [verifyingGtin, setVerifyingGtin] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [now] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    if (!id) return;
    await Promise.resolve();
    setLoading(true);
    setError("");
    try {
      const batchData = await inventoryApi.batch(id);
      const [facilityRows, balances, medicineData, allBatches, activeQ, obsList, txList, transferList] =
        await Promise.all([
          inventoryApi.facilities(),
          inventoryApi.list(true),
          inventoryApi.medicine(batchData.medicineId).catch(() => undefined),
          inventoryApi.batches().catch(() => [] as Batch[]),
          coldChainApi.getActiveQuarantines(batchData.facilityId).catch(() => [] as QuarantineRecordDto[]),
          coldChainApi.getObservations(batchData.facilityId).catch(() => [] as ColdChainObservationDto[]),
          inventoryApi.transactions(batchData.medicineId, batchData.facilityId).catch(() => [] as StockTransaction[]),
          redistributionApi.getTransfers({ medicineId: batchData.medicineId }).catch(() => [] as TransferDto[]),
        ]);

      setBatch(batchData);
      setMedicine(medicineData);
      setFacility(facilityRows.find((x) => x.id === batchData.facilityId));
      setBalance(
        balances.find(
          (x) => x.medicineId === batchData.medicineId && x.facilityId === batchData.facilityId
        )
      );
      setFacilityBatches(
        allBatches.filter(
          (b) => b.medicineId === batchData.medicineId && b.facilityId === batchData.facilityId
        )
      );
      setQuarantines(activeQ);

      const batchObs = obsList.filter(
        (o) =>
          o.medicineBatchId === batchData.id ||
          (o.batchNumber && o.batchNumber.toLowerCase() === batchData.batchNumber.toLowerCase())
      );
      setObservations(
        batchObs.length > 0
          ? batchObs
          : obsList.filter((o) => o.medicineId === batchData.medicineId)
      );

      setTransactions(
        txList.filter((tx) => tx.batchNumber === batchData.batchNumber)
      );

      setTransfers(
        transferList.filter(
          (t) =>
            t.medicineBatchNumber === batchData.batchNumber ||
            t.sourceFacilityId === batchData.facilityId ||
            t.destinationFacilityId === batchData.facilityId
        )
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Batch could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const activeQuarantine = useMemo(() => {
    if (!batch) return undefined;
    return quarantines.find((q) => isQuarantineActive(q) && getQuarantineBatchId(q) === batch.id);
  }, [quarantines, batch]);

  const expired = batch ? new Date(batch.expiryDateUtc).getTime() <= now : false;
  const isAllocatable = Boolean(batch && batch.quantityOnHand > 0 && !expired && !activeQuarantine);

  const allocatableFacilityBalance = useMemo(() => {
    if (!balance) return undefined;
    const activeQIds = new Set(
      quarantines.filter(isQuarantineActive).map(getQuarantineBatchId).filter(Boolean)
    );
    let blockedUnits = 0;
    for (const b of facilityBatches) {
      if (activeQIds.has(b.id) || (new Date(b.expiryDateUtc).getTime() <= now && b.quantityOnHand > 0)) {
        blockedUnits += b.quantityOnHand;
      }
    }
    return Math.max(0, balance.quantityOnHand - balance.quantityReserved - blockedUnits);
  }, [balance, facilityBatches, quarantines, now]);

  const latestObservation = useMemo(() => {
    if (observations.length === 0) return undefined;
    return [...observations].sort(
      (a, b) => new Date(getObservationTimestamp(b)).getTime() - new Date(getObservationTimestamp(a)).getTime()
    )[0];
  }, [observations]);

  const meanRecordedTemp = useMemo(() => {
    if (observations.length === 0) return 0;
    const sum = observations.reduce((acc, obs) => acc + obs.recordedTemperature, 0);
    return sum / observations.length;
  }, [observations]);

  const performRetire = async () => {
    if (!id || !batch || !reason.trim() || batch.quantityOnHand <= 0 || !canManage || isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const retired = await inventoryApi.retireBatch(id, reason.trim());
      setBatch(retired);
      setReason("");
      setConfirmRetireOpen(false);
      setMessage("Batch retired. Historical balance and audit transaction were preserved.");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      setConfirmRetireOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const adjust = async (event: FormEvent) => {
    event.preventDefault();
    if (!batch || !canManage || isSubmitting) return;
    const amount = Number(delta);
    if (!Number.isInteger(amount) || amount === 0) {
      setError("Enter a non-zero whole-number adjustment.");
      return;
    }
    if (!adjustReason.trim()) {
      setError("An audit reason is required for batch stock adjustments.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      await inventoryApi.adjust({
        medicineId: batch.medicineId,
        facilityId: batch.facilityId,
        quantityDelta: amount,
        reason: adjustReason.trim(),
      });
      setDelta("");
      setAdjustReason("");
      setMessage("Stock adjustment recorded in transaction history.");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuarantine = async (event: FormEvent) => {
    event.preventDefault();
    if (!batch || !canInitiateQuarantine || isSubmitting) return;
    if (!quarantineReason.trim()) {
      setError("A clinical or quality reason is required to quarantine a batch.");
      return;
    }
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      await coldChainApi.quarantineBatch(
        batch.id,
        quarantineReason.trim(),
        storageZoneInput.trim() || undefined
      );
      setQuarantineReason("");
      setStorageZoneInput("");
      setMessage(
        `Batch ${batch.batchNumber} placed under quarantine. Units are now segregated from allocatable stock.`
      );
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const performQuarantineDisposition = async () => {
    if (!activeQuarantine || !pendingDisposition || !resolutionNotes.trim() || !canResolveQuarantine || isSubmitting)
      return;
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      await coldChainApi.resolveQuarantine(activeQuarantine.id, {
        dispositionAction: pendingDisposition,
        resolutionNotes: resolutionNotes.trim(),
      });
      setPendingDisposition(null);
      setResolutionNotes("");
      setMessage(
        pendingDisposition === "RELEASED"
          ? "Quarantine released. Eligible batch units returned to allocatable facility stock."
          : "Quarantined batch disposed and deducted from inventory balance."
      );
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      setPendingDisposition(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyGtin = async (event: FormEvent) => {
    event.preventDefault();
    if (!batch || verifyingGtin) return;
    const digits = gtinInput.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 14) {
      setGtinVerifyResult({
        status: "invalid-format",
        message: "Enter an 8 to 14 digit GS1 GTIN identifier to validate check digit and traceability.",
      });
      return;
    }

    const expectedCheck = calculateGs1CheckDigit(digits.slice(0, -1));
    const givenCheck = Number(digits.slice(-1));
    if (expectedCheck !== givenCheck) {
      setGtinVerifyResult({
        status: "invalid-format",
        message: `GS1 Modulo-10 check digit mismatch: expected ${expectedCheck}, received ${givenCheck}.`,
      });
      return;
    }

    setVerifyingGtin(true);
    try {
      const res = await inventoryApi.verifyTraceabilityProduct({
        gtin: digits,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDateUtc,
        serialNumber: serialInput.trim() || undefined,
      });
      setGtinVerifyResult({
        status: res.isAuthentic ? "verified" : "unverified",
        message: res.message || (res.isAuthentic ? "Trade item and batch verified." : "No matching trade item registry entry found."),
      });
    } catch {
      setGtinVerifyResult({
        status: "valid-format",
        message: `GS1 Modulo-10 check digit valid (${digits}). Traceability lookup service could not verify against trade-item registry.`,
      });
    } finally {
      setVerifyingGtin(false);
    }
  };

  const daysUntilExpiry = batch
    ? Math.ceil((new Date(batch.expiryDateUtc).getTime() - now) / (1000 * 60 * 60 * 24))
    : 0;
  const shelfLifeTier =
    daysUntilExpiry <= 0
      ? { label: "Expired", bg: "#fee2e2", text: "#991b1b", border: "#fecaca" }
      : daysUntilExpiry < 7
      ? { label: `Critical: ${daysUntilExpiry}d remaining`, bg: "#fef2f2", text: "#b91c1c", border: "#fecaca" }
      : daysUntilExpiry <= 30
      ? { label: `Warning: ${daysUntilExpiry}d remaining`, bg: "#fffbeb", text: "#b45309", border: "#fde68a" }
      : { label: `Healthy: ${daysUntilExpiry}d remaining`, bg: "#f0fdf4", text: "#15803d", border: "#bbf7d0" };

  return (
    <div className="page-container">
      <Breadcrumbs
        items={[
          { label: "Inventory", to: "/inventory" },
          { label: "Expiry Watch", to: "/inventory/expiry" },
          {
            label: batch ? `Batch ${batch.batchNumber}` : "Batch Detail",
            isCurrent: true,
            copyableValue: batch?.batchNumber,
          },
        ]}
      />

      <div style={{ marginBottom: 8, display: "flex", gap: 16, flexWrap: "wrap" }}>
        <Link
          to="/inventory/expiry"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: "var(--text-sm, 13px)",
            color: "var(--color-primary-700, #0f766e)",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to expiry watch
        </Link>
        {balance && (
          <Link
            to={`/inventory/${balance.id}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: "var(--text-sm, 13px)",
              color: "#475569",
              textDecoration: "none",
              fontWeight: 600,
            }}
          >
            View facility stock balance
          </Link>
        )}
      </div>

      {loading && (
        <div style={{ padding: 64, textAlign: "center", color: "var(--text-secondary)" }}>
          <div className="spinner mb-3" style={{ margin: "0 auto" }} />
          <p role="status">Loading batch control record, quarantine state, and traceability history…</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 18px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#b91c1c",
            marginBottom: 24,
            fontSize: "var(--text-sm, 13px)",
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refresh()}
            style={{
              marginLeft: "auto",
              padding: "4px 12px",
              background: "#fff",
              border: "1px solid #fca5a5",
              borderRadius: "6px",
              color: "#b91c1c",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            Retry
          </button>
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#15803d",
            marginBottom: 24,
            fontSize: "var(--text-sm, 13px)",
          }}
        >
          <CheckCircle2 size={18} />
          <span>{message}</span>
        </div>
      )}

      {batch && (
        <>
          <PageHeader
            eyebrow="Batch Control & Traceability Record"
            title={batch.medicineName}
            subtitle={
              <>
                Batch:{" "}
                <code style={{ background: "#f1f5f9", padding: "2px 7px", borderRadius: 4, fontSize: 12 }}>
                  {batch.batchNumber}
                </code>{" "}
                {medicine ? `· Code: ${medicine.code} (${medicine.unit}) ` : ""}
                · Facility: <strong>{facility?.name ?? batch.facilityId}</strong>
                {facility?.address ? ` (${facility.address})` : ""}
              </>
            }
          />

          {/* Active Quarantine Alert Banner */}
          {activeQuarantine && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
                padding: "16px 20px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 12,
                color: "#991b1b",
                marginBottom: 24,
              }}
            >
              <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>
                  Batch Segregated Under Active Quarantine ({activeQuarantine.status})
                </strong>
                <p style={{ margin: "4px 0 0", fontSize: 13 }}>
                  Reason: {getQuarantineReason(activeQuarantine) || "Quality or thermal hold"}. Quarantined units are excluded from allocatable facility stock.
                </p>
                {getQuarantineInitiatedAt(activeQuarantine) && (
                  <small style={{ display: "block", marginTop: 4, color: "#b91c1c" }}>
                    Initiated: {new Date(getQuarantineInitiatedAt(activeQuarantine)).toLocaleString()}
                  </small>
                )}
              </div>
            </div>
          )}

          {/* Metrics Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 14,
              marginBottom: 28,
            }}
          >
            <KPICard
              label="Batch Quantity On Hand"
              value={batch.quantityOnHand.toLocaleString()}
              context={medicine ? `${medicine.unit}s in lot` : "Tracked lot units"}
              icon={<Layers size={18} />}
              accent="#0f766e"
              compact
            />
            <KPICard
              label="Facility Allocatable"
              value={allocatableFacilityBalance !== undefined ? allocatableFacilityBalance.toLocaleString() : "-"}
              context="Excludes reserved, expired & quarantined"
              icon={<Boxes size={18} />}
              accent="#059669"
              compact
            />
            <KPICard
              label="Manufactured"
              value={new Date(batch.manufacturingDateUtc).toLocaleDateString()}
              context="Lot production date"
              icon={<Calendar size={18} />}
              compact
            />
            <KPICard
              label="Expiration Date"
              value={new Date(batch.expiryDateUtc).toLocaleDateString()}
              context={shelfLifeTier.label}
              icon={<Clock size={18} />}
              accent={expired ? "#dc2626" : daysUntilExpiry <= 30 ? "#d97706" : "#0f766e"}
              variant={expired ? "danger" : daysUntilExpiry <= 30 ? "warning" : "default"}
              compact
            />
            <KPICard
              label="Allocation Eligibility"
              value={
                batch.quantityOnHand <= 0
                  ? "Retired"
                  : activeQuarantine
                  ? "Quarantined"
                  : expired
                  ? "Expired"
                  : "Eligible (FEFO)"
              }
              context={isAllocatable ? "Available for FEFO issue" : "Blocked from allocation"}
              icon={isAllocatable ? <CheckCircle2 size={18} /> : <ShieldAlert size={18} />}
              accent={isAllocatable ? "#15803d" : "#dc2626"}
              variant={isAllocatable ? "success" : "danger"}
              compact
            />
          </div>

          {/* Shelf-Life + Real Cold-Chain Observations */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: 18,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                background: "#ffffff",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-xl, 12px)",
                padding: "20px 24px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#64748b" }}>
                  FEFO Shelf-Life &amp; Storage Location
                </span>
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: 9999,
                    fontSize: 12,
                    fontWeight: 700,
                    background: shelfLifeTier.bg,
                    color: shelfLifeTier.text,
                    border: `1px solid ${shelfLifeTier.border}`,
                  }}
                >
                  {shelfLifeTier.label}
                </span>
              </div>
              <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 16px", fontSize: 13 }}>
                <dt style={{ color: "#64748b", fontWeight: 600 }}>Facility:</dt>
                <dd style={{ margin: 0, color: "#0f172a" }}>{facility?.name ?? batch.facilityId}</dd>
                <dt style={{ color: "#64748b", fontWeight: 600 }}>Storage Zone:</dt>
                <dd style={{ margin: 0, color: "#0f172a" }}>
                  {latestObservation?.storageZone || "Standard Pharmacy Store (no sensor zone assigned)"}
                </dd>
                <dt style={{ color: "#64748b", fontWeight: 600 }}>Balance Minimum:</dt>
                <dd className="tabular-nums" style={{ margin: 0, color: "#0f172a" }}>
                  {balance ? `${balance.minimumStockLevel.toLocaleString()} ${medicine?.unit ?? "units"}` : "Not configured"}
                </dd>
              </dl>
            </div>

            {latestObservation ? (
              <ThermalCorridorWidget
                currentTemp={latestObservation.recordedTemperature}
                minSafeTemp={latestObservation.minThreshold}
                maxSafeTemp={latestObservation.maxThreshold}
                mktTemp={meanRecordedTemp}
                isExcursion={latestObservation.isExcursion}
              />
            ) : (
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid var(--border-base, #e2e8f0)",
                  borderRadius: "var(--radius-xl, 12px)",
                  padding: "20px 24px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#475569" }}>
                  <Thermometer size={18} color="#0f766e" />
                  <strong style={{ fontSize: 14, color: "#0f172a" }}>Cold-Chain Sensor Observations</strong>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                  No cold-chain telemetry observations have been recorded for batch {batch.batchNumber} at this facility.
                </p>
              </div>
            )}
          </div>

          {/* GS1 Identification & Product Verification */}
          <div
            style={{
              background: "#ffffff",
              border: "1px solid var(--border-base, #e2e8f0)",
              borderRadius: "var(--radius-xl, 12px)",
              padding: "20px 24px",
              marginBottom: 24,
              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <Barcode size={18} color="#0f766e" />
              <div>
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                  GS1 Trade Identification &amp; Traceability Check
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>
                  Validate a scanned GS1 GTIN (Modulo-10) and verify lot traceability against registered pharmaceutical trade items.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleVerifyGtin}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: 12,
                alignItems: "end",
              }}
            >
              <div>
                <label htmlFor="batch-gtin-input" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                  GS1 GTIN (8–14 digits)
                </label>
                <input
                  id="batch-gtin-input"
                  type="text"
                  placeholder="Enter scanned GTIN..."
                  value={gtinInput}
                  onChange={(e) => {
                    setGtinInput(e.target.value);
                    setGtinVerifyResult({ status: "idle", message: "" });
                  }}
                  style={{ width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }}
                />
              </div>
              <div>
                <label htmlFor="batch-serial-input" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                  Serial Number (Optional AI 21)
                </label>
                <input
                  id="batch-serial-input"
                  type="text"
                  placeholder="Optional unit serial..."
                  value={serialInput}
                  onChange={(e) => setSerialInput(e.target.value)}
                  style={{ width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }}
                />
              </div>
              <button
                type="submit"
                disabled={verifyingGtin || !gtinInput.trim()}
                style={{
                  height: 38,
                  padding: "0 16px",
                  background: "#0f766e",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: verifyingGtin || !gtinInput.trim() ? "not-allowed" : "pointer",
                  opacity: verifyingGtin || !gtinInput.trim() ? 0.65 : 1,
                }}
              >
                {verifyingGtin ? "Verifying…" : "Verify GS1 & Lot"}
              </button>
            </form>

            {gtinVerifyResult.status !== "idle" && (
              <div
                role="status"
                style={{
                  marginTop: 12,
                  padding: "10px 14px",
                  borderRadius: 8,
                  fontSize: 13,
                  background:
                    gtinVerifyResult.status === "verified"
                      ? "#f0fdf4"
                      : gtinVerifyResult.status === "invalid-format"
                      ? "#fef2f2"
                      : "#fffbeb",
                  border: `1px solid ${
                    gtinVerifyResult.status === "verified"
                      ? "#bbf7d0"
                      : gtinVerifyResult.status === "invalid-format"
                      ? "#fecaca"
                      : "#fde68a"
                  }`,
                  color:
                    gtinVerifyResult.status === "verified"
                      ? "#166534"
                      : gtinVerifyResult.status === "invalid-format"
                      ? "#b91c1c"
                      : "#92400e",
                }}
              >
                {gtinVerifyResult.message}
              </div>
            )}
          </div>

          {/* Quarantine & Disposition Section */}
          {batch.quantityOnHand > 0 && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-xl, 12px)",
                padding: "24px",
                marginBottom: 24,
                boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <ShieldAlert size={17} color={activeQuarantine ? "#dc2626" : "#0f766e"} />
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                  {activeQuarantine ? "Quarantine Disposition & Release" : "Quarantine Isolation Workflow"}
                </h2>
              </div>

              {!activeQuarantine ? (
                canInitiateQuarantine ? (
                  <form onSubmit={handleQuarantine} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, alignItems: "end" }}>
                    <div>
                      <label htmlFor="quarantine-reason" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                        Quarantine Reason
                      </label>
                      <input
                        id="quarantine-reason"
                        required
                        placeholder="e.g. Suspected temperature excursion or recall notice"
                        value={quarantineReason}
                        onChange={(e) => setQuarantineReason(e.target.value)}
                        style={{ width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }}
                      />
                    </div>
                    <div>
                      <label htmlFor="quarantine-zone" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                        Storage Hold Zone (Optional)
                      </label>
                      <input
                        id="quarantine-zone"
                        placeholder="e.g. Hold Bay Q-2"
                        value={storageZoneInput}
                        onChange={(e) => setStorageZoneInput(e.target.value)}
                        style={{ width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting || !quarantineReason.trim()}
                      style={{
                        height: 38,
                        padding: "0 16px",
                        background: "#b45309",
                        color: "#fff",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting || !quarantineReason.trim() ? "not-allowed" : "pointer",
                      }}
                    >
                      {isSubmitting ? "Quarantining…" : "Place batch in quarantine"}
                    </button>
                  </form>
                ) : (
                  <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                    You do not have permission to initiate quarantine holds for this facility.
                  </p>
                )
              ) : canResolveQuarantine ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>
                    Authorized Facility Managers and Administrators can release verified stock back into allocatable balance or permanently dispose of compromised stock.
                  </p>
                  <div>
                    <label htmlFor="quarantine-resolution-notes" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 4 }}>
                      Quality Assurance &amp; Disposition Rationale
                    </label>
                    <input
                      id="quarantine-resolution-notes"
                      required
                      placeholder="Document stability assessment, inspection result, or destruction certificate..."
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      style={{ width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 13 }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={isSubmitting || !resolutionNotes.trim()}
                      onClick={() => setPendingDisposition("RELEASED")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        height: 38,
                        padding: "0 16px",
                        background: "#0f766e",
                        color: "#fff",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting || !resolutionNotes.trim() ? "not-allowed" : "pointer",
                        opacity: isSubmitting || !resolutionNotes.trim() ? 0.6 : 1,
                      }}
                    >
                      <Unlock size={15} /> Release from quarantine
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || !resolutionNotes.trim()}
                      onClick={() => setPendingDisposition("DISPOSED")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        height: 38,
                        padding: "0 16px",
                        background: "#dc2626",
                        color: "#fff",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: isSubmitting || !resolutionNotes.trim() ? "not-allowed" : "pointer",
                        opacity: isSubmitting || !resolutionNotes.trim() ? 0.6 : 1,
                      }}
                    >
                      <Trash2 size={15} /> Dispose quarantined batch
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#64748b" }}>
                  <Lock size={15} />
                  <span>
                    Quarantine disposition (Release or Disposal) is restricted to Facility Manager or Administrator sign-off.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Action panels: Stock Adjustment & Decommissioning */}
          {batch.quantityOnHand > 0 && canManage && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, marginBottom: 28 }}>
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid var(--border-base, #e2e8f0)",
                  borderRadius: "var(--radius-xl, 12px)",
                  padding: "24px",
                  boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                  <Sliders size={16} color="var(--color-primary-700, #0f766e)" />
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--color-primary-700, #0f766e)" }}>
                    Stock Adjustment
                  </p>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: "4px 0 20px", color: "var(--text-primary, #0f172a)" }}>
                  Adjust batch quantity
                </h3>
                <form onSubmit={adjust} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div>
                    <label htmlFor="batch-adjust-delta" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-secondary, #475569)", marginBottom: 5 }}>
                      Quantity delta (+/-)
                    </label>
                    <input
                      id="batch-adjust-delta"
                      required
                      type="number"
                      step="1"
                      placeholder="e.g. -5 or 10"
                      value={delta}
                      onChange={(e) => setDelta(e.target.value)}
                      style={{ width: "100%", height: 40, padding: "0 12px", border: "1px solid var(--border-base, #e2e8f0)", borderRadius: "var(--radius-md, 8px)", fontSize: 13 }}
                    />
                  </div>
                  <div>
                    <label htmlFor="batch-adjust-reason" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-secondary, #475569)", marginBottom: 5 }}>
                      Adjustment reason
                    </label>
                    <input
                      id="batch-adjust-reason"
                      required
                      placeholder="e.g. Broken vial during dispensing"
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      style={{ width: "100%", height: 40, padding: "0 12px", border: "1px solid var(--border-base, #e2e8f0)", borderRadius: "var(--radius-md, 8px)", fontSize: 13 }}
                    />
                  </div>
                  <button
                    disabled={isSubmitting}
                    type="submit"
                    style={{
                      height: 40,
                      background: "var(--color-primary-700, #0f766e)",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-md, 8px)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: isSubmitting ? "not-allowed" : "pointer",
                      opacity: isSubmitting ? 0.7 : 1,
                    }}
                  >
                    {isSubmitting ? "Saving…" : "Record adjustment"}
                  </button>
                </form>
              </div>

              <div
                style={{
                  background: "#fffafb",
                  border: "1px solid #fee2e2",
                  borderRadius: "var(--radius-xl, 12px)",
                  padding: "24px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                  <ShieldAlert size={16} color="#b91c1c" />
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#b91c1c" }}>
                    Decommissioning
                  </p>
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: "4px 0 6px", color: "#991b1b" }}>
                  Retire batch
                </h3>
                <p style={{ fontSize: 13, color: "var(--text-secondary, #64748b)", margin: "0 0 16px" }}>
                  Retirement permanently sets this batch's operational balance to zero and logs an audited retirement record.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (reason.trim()) setConfirmRetireOpen(true);
                  }}
                  style={{ display: "flex", flexDirection: "column", gap: 14 }}
                >
                  <div>
                    <label htmlFor="retire-reason" style={{ display: "block", fontSize: 12, fontWeight: 600, color: "var(--text-secondary, #475569)", marginBottom: 5 }}>
                      Retirement reason
                    </label>
                    <input
                      id="retire-reason"
                      required
                      placeholder="e.g. Contamination or expiration disposal"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      style={{ width: "100%", height: 40, padding: "0 12px", border: "1px solid #fca5a5", borderRadius: "var(--radius-md, 8px)", fontSize: 13, background: "#fff" }}
                    />
                  </div>
                  <button
                    disabled={isSubmitting || !reason.trim()}
                    type="submit"
                    style={{
                      height: 40,
                      background: "#dc2626",
                      color: "#fff",
                      border: "none",
                      borderRadius: "var(--radius-md, 8px)",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: isSubmitting || !reason.trim() ? "not-allowed" : "pointer",
                      opacity: isSubmitting || !reason.trim() ? 0.7 : 1,
                    }}
                  >
                    {isSubmitting ? "Saving…" : "Retire batch"}
                  </button>
                </form>
              </div>
            </div>
          )}

          {batch.quantityOnHand <= 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "20px 24px",
                background: "var(--surface-subtle, #f8fafc)",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-lg, 10px)",
                color: "var(--text-secondary, #64748b)",
                fontSize: 14,
                marginBottom: 24,
              }}
            >
              <Activity size={18} color="#94a3b8" />
              This batch has zero remaining stock; its historical movements and compliance trail remain archived.
            </div>
          )}

          {/* Batch Movements & Related Transfers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 24 }}>
            <div
              style={{
                background: "#ffffff",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-xl, 12px)",
                padding: "24px",
              }}
            >
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 14px", color: "#0f172a" }}>
                Batch Movement Ledger ({transactions.length})
              </h2>
              {transactions.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                  No lot-tagged stock transactions found for {batch.batchNumber}.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                        <th style={{ padding: "8px 10px", textAlign: "left", color: "#64748b" }}>Date</th>
                        <th style={{ padding: "8px 10px", textAlign: "left", color: "#64748b" }}>Type</th>
                        <th style={{ padding: "8px 10px", textAlign: "right", color: "#64748b" }}>Qty</th>
                        <th style={{ padding: "8px 10px", textAlign: "left", color: "#64748b" }}>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((tx) => (
                        <tr key={tx.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td className="tabular-nums" style={{ padding: "8px 10px", color: "#64748b" }}>
                            {new Date(tx.createdAtUtc).toLocaleDateString()}
                          </td>
                          <td style={{ padding: "8px 10px", fontWeight: 600 }}>{tx.type}</td>
                          <td className="tabular-nums" style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: tx.quantity > 0 ? "#15803d" : "#b91c1c" }}>
                            {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
                          </td>
                          <td style={{ padding: "8px 10px", color: "#334155" }}>{tx.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              style={{
                background: "#ffffff",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-xl, 12px)",
                padding: "24px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <Truck size={16} color="#0f766e" />
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: "#0f172a" }}>
                  Related Facility Transfers ({transfers.length})
                </h2>
              </div>
              {transfers.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                  No inter-facility transfers currently link {batch.medicineName} with this facility.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {transfers.slice(0, 6).map((t) => (
                    <Link
                      key={t.id}
                      to={`/transfers/${t.id}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 12px",
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                        textDecoration: "none",
                        color: "#0f172a",
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <strong>{t.transferNumber || t.id.slice(0, 8)}</strong>
                        <div style={{ color: "#64748b", marginTop: 2 }}>
                          {t.sourceFacilityName} &rarr; {t.destinationFacilityName}
                        </div>
                      </div>
                      <span style={{ fontWeight: 600, color: "#0f766e" }}>{t.status}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirmRetireOpen}
        title="Retire this batch permanently?"
        message={`Retire batch "${batch?.batchNumber ?? ""}" (${batch?.quantityOnHand ?? 0} units)? Remaining quantity will be removed via an audited adjustment while preserving lot history.`}
        confirmLabel="Confirm retirement"
        destructive
        busy={isSubmitting}
        onConfirm={() => void performRetire()}
        onCancel={() => setConfirmRetireOpen(false)}
      />

      <ConfirmDialog
        isOpen={pendingDisposition !== null}
        title={pendingDisposition === "RELEASED" ? "Release batch from quarantine?" : "Dispose quarantined batch?"}
        message={
          pendingDisposition === "RELEASED"
            ? `Release lot "${batch?.batchNumber ?? ""}" back into allocatable facility inventory?`
            : `Permanently dispose quarantined lot "${batch?.batchNumber ?? ""}" and deduct its quantity from facility stock?`
        }
        confirmLabel={pendingDisposition === "RELEASED" ? "Authorize release" : "Authorize disposal"}
        destructive={pendingDisposition === "DISPOSED"}
        busy={isSubmitting}
        onConfirm={() => void performQuarantineDisposition()}
        onCancel={() => setPendingDisposition(null)}
      />
    </div>
  );
}
