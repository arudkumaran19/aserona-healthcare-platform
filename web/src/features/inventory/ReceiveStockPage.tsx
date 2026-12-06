import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader } from "../../components/ui";
import {
  AsnVerificationResultDto,
  ConfirmAsnReceiptResponse,
  inventoryApi,
  ScannedAsnItemPayload,
} from "../../services/inventoryApi";
import { useAuth } from "../auth/AuthContext";
import type { Facility, Inventory, Medicine } from "../../types/inventory";
import { validateBatchNumber } from "../../utils/inventoryValidation";
import {
  ArrowLeft,
  PackagePlus,
  CheckCircle2,
  AlertCircle,
  Info,
  Truck,
  Barcode,
  ClipboardCheck,
  AlertTriangle,
  Lock,
} from "lucide-react";

type ReceivingMode = "direct" | "asn";

function parseGs1ElementString(raw: string): { batchNumber?: string; expiryIso?: string; gtin?: string } {
  const result: { batchNumber?: string; expiryIso?: string; gtin?: string } = {};
  const gtinMatch = raw.match(/\(01\)(\d{8,14})/);
  if (gtinMatch) result.gtin = gtinMatch[1];

  const expMatch = raw.match(/\(17\)(\d{6})/);
  if (expMatch) {
    const yy = Number(expMatch[1].slice(0, 2));
    const mm = expMatch[1].slice(2, 4);
    const dd = expMatch[1].slice(4, 6);
    const yyyy = 2000 + yy;
    result.expiryIso = `${yyyy}-${mm}-${dd === "00" ? "28" : dd}`;
  }

  const lotMatch = raw.match(/\(10\)([A-Za-z0-9-]+)/);
  if (lotMatch) result.batchNumber = lotMatch[1];

  return result;
}

export function ReceiveStockPage() {
  const navigate = useNavigate();
  const { canManageMedicineAndExpiry } = useAuth();
  const canDirectReceive = canManageMedicineAndExpiry();

  const [mode, setMode] = useState<ReceivingMode>("direct");
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmedBalance, setConfirmedBalance] = useState<Inventory | null>(null);
  const [error, setError] = useState("");
  const [batchNumberError, setBatchNumberError] = useState("");

  // Direct batch receipt state
  const [gs1ScanInput, setGs1ScanInput] = useState("");
  const [dispatchReference, setDispatchReference] = useState("");
  const [form, setForm] = useState({
    medicineId: "",
    facilityId: "",
    batchNumber: "",
    quantity: 1,
    expiryDateUtc: "",
    manufacturingDateUtc: "",
  });

  // ASN Dispatch Verification state
  const [trackingQuery, setTrackingQuery] = useState("");
  const [asnLoading, setAsnLoading] = useState(false);
  const [asnResult, setAsnResult] = useState<AsnVerificationResultDto | null>(null);
  const [scannedAsnItems, setScannedAsnItems] = useState<ScannedAsnItemPayload[]>([]);
  const [inspectionNotes, setInspectionNotes] = useState("");
  const [asnConfirmed, setAsnConfirmed] = useState<ConfirmAsnReceiptResponse | null>(null);

  useEffect(() => {
    Promise.all([inventoryApi.medicines(), inventoryApi.facilities()])
      .then(([medicineList, facilityList]) => {
        const activeMedicines = medicineList.filter((x) => x.isActive);
        setMedicines(activeMedicines);
        setFacilities(facilityList);
        setForm((x) => ({
          ...x,
          medicineId: activeMedicines[0]?.id ?? "",
          facilityId: facilityList[0]?.id ?? "",
        }));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, []);

  const update = (key: string, value: string) =>
    setForm((x) => ({ ...x, [key]: key === "quantity" ? Number(value) : value }));

  const changeBatchNumber = (value: string) => {
    update("batchNumber", value);
    setBatchNumberError(validateBatchNumber(value) ?? "");
  };

  const blurBatchNumber = () => setBatchNumberError(validateBatchNumber(form.batchNumber) ?? "");

  const applyGs1Scan = () => {
    const parsed = parseGs1ElementString(gs1ScanInput.trim());
    if (!parsed.batchNumber && !parsed.expiryIso) {
      setError("GS1 DataMatrix string must contain AI identifiers like (01)GTIN (17)YYMMDD (10)BATCH-001.");
      return;
    }
    setError("");
    if (parsed.batchNumber) {
      update("batchNumber", parsed.batchNumber);
      setBatchNumberError(validateBatchNumber(parsed.batchNumber) ?? "");
    }
    if (parsed.expiryIso) {
      update("expiryDateUtc", parsed.expiryIso);
    }
    setMessage(
      `Applied scanned GS1 attributes${parsed.gtin ? ` (GTIN ${parsed.gtin})` : ""}. Verify physical quantities before confirming receipt.`
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setMessage("");
    setConfirmedBalance(null);
    setError("");
    const batchError = validateBatchNumber(form.batchNumber);
    setBatchNumberError(batchError ?? "");
    if (batchError) return;
    if (!form.medicineId || !form.facilityId) {
      setError("Select a medicine and receiving facility.");
      return;
    }
    if (form.quantity <= 0 || !Number.isInteger(form.quantity)) {
      setError("Quantity must be a positive whole number.");
      return;
    }
    const manufactureDate = new Date(form.manufacturingDateUtc);
    const expiryDate = new Date(form.expiryDateUtc);
    if (
      !form.manufacturingDateUtc ||
      !form.expiryDateUtc ||
      !Number.isFinite(manufactureDate.getTime()) ||
      !Number.isFinite(expiryDate.getTime()) ||
      expiryDate <= manufactureDate
    ) {
      setError("Expiry date must be later than manufacture date.");
      return;
    }
    setIsSubmitting(true);
    try {
      const updatedBalance = await inventoryApi.receive({
        ...form,
        batchNumber: form.batchNumber.trim(),
        expiryDateUtc: new Date(form.expiryDateUtc).toISOString(),
        manufacturingDateUtc: new Date(form.manufacturingDateUtc).toISOString(),
      });
      setConfirmedBalance(updatedBalance);
      setMessage(
        `Physically verified receipt recorded (${form.quantity.toLocaleString()} units, Batch ${form.batchNumber.trim()}).`
      );
      setTimeout(() => navigate("/inventory"), 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const lookupAsn = async (event: FormEvent) => {
    event.preventDefault();
    if (!trackingQuery.trim() || asnLoading) return;
    setAsnLoading(true);
    setError("");
    setMessage("");
    setAsnConfirmed(null);
    try {
      const res = await inventoryApi.verifyAsnByTracking(trackingQuery.trim());
      setAsnResult(res);
      setScannedAsnItems(
        res.items.map((item) => ({
          medicineId: item.medicineId,
          medicineCode: item.medicineCode,
          batchNumber: item.batchNumber,
          expiryDateUtc: item.expiryDateUtc.slice(0, 10),
          manufacturingDateUtc: item.manufacturingDateUtc.slice(0, 10),
          scannedQuantity: item.expectedQuantity,
        }))
      );
    } catch (e) {
      setAsnResult(null);
      setScannedAsnItems([]);
      setError(e instanceof Error ? e.message : "ASN shipment could not be found.");
    } finally {
      setAsnLoading(false);
    }
  };

  const runDiscrepancyCheck = async () => {
    if (!asnResult || asnLoading) return;
    setAsnLoading(true);
    setError("");
    try {
      const verified = await inventoryApi.verifyAsnScanned(
        asnResult.trackingNumber,
        scannedAsnItems.map((it) => ({
          ...it,
          expiryDateUtc: new Date(it.expiryDateUtc).toISOString(),
          manufacturingDateUtc: new Date(it.manufacturingDateUtc).toISOString(),
        }))
      );
      setAsnResult(verified);
      setMessage(
        verified.discrepancies.length === 0
          ? "Physical inspection matches supplier dispatch manifest."
          : `Inspection flagged ${verified.discrepancies.length} discrepancy item(s) requiring review.`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify scanned shipment.");
    } finally {
      setAsnLoading(false);
    }
  };

  const confirmAsnReceipt = async () => {
    if (!asnResult || isSubmitting) return;
    setIsSubmitting(true);
    setError("");
    setMessage("");
    try {
      const confirmed = await inventoryApi.confirmAsnReceiving({
        deliveryId: asnResult.deliveryId,
        receivedItems: scannedAsnItems.map((it) => ({
          ...it,
          expiryDateUtc: new Date(it.expiryDateUtc).toISOString(),
          manufacturingDateUtc: new Date(it.manufacturingDateUtc).toISOString(),
        })),
        inspectionNotes: inspectionNotes.trim() || undefined,
      });
      setAsnConfirmed(confirmed);
      setMessage(
        `Physical receipt confirmed: ${confirmed.totalUnitsReceived.toLocaleString()} units across ${confirmed.receivedBatchesCount} batch(es).`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not confirm physical receipt.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldLabelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "var(--text-xs, 12px)",
    fontWeight: 600,
    color: "var(--text-secondary, #475569)",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    marginBottom: 6,
  };

  const fieldInputStyle: React.CSSProperties = {
    width: "100%",
    height: 42,
    padding: "0 12px",
    border: "1px solid var(--border-color, #cbd5e1)",
    borderRadius: "var(--radius-md, 8px)",
    background: "#ffffff",
    fontSize: "var(--text-sm, 14px)",
    fontFamily: "inherit",
    boxSizing: "border-box",
  };

  return (
    <div style={{ maxWidth: 920, margin: "0 auto", padding: "16px 24px 64px" }}>
      <div style={{ marginBottom: 16 }}>
        <Link
          to="/inventory"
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
          <ArrowLeft size={16} /> Back to inventory
        </Link>
      </div>

      <PageHeader
        eyebrow="Stock Intake & Physical Inspection"
        title="Receive a medicine batch"
        subtitle="Distinguish supplier dispatch manifests from physically verified dock receipt before adding units to allocatable inventory."
      />

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Receiving workflow mode"
        style={{
          display: "inline-flex",
          gap: 6,
          padding: 4,
          background: "#f1f5f9",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          marginBottom: 24,
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "direct"}
          onClick={() => {
            setMode("direct");
            setError("");
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px",
            borderRadius: 8,
            border: "none",
            background: mode === "direct" ? "#ffffff" : "transparent",
            color: mode === "direct" ? "#0f766e" : "#475569",
            fontWeight: 600,
            fontSize: 13,
            cursor: "pointer",
            boxShadow: mode === "direct" ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
          }}
        >
          <PackagePlus size={15} /> Direct Facility Receipt
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "asn"}
          onClick={() => {
            setMode("asn");
            setError("");
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px",
            borderRadius: 8,
            border: "none",
            background: mode === "asn" ? "#ffffff" : "transparent",
            color: mode === "asn" ? "#0f766e" : "#475569",
            fontWeight: 600,
            fontSize: 13,
            cursor: "pointer",
            boxShadow: mode === "asn" ? "0 1px 2px rgba(15,23,42,0.08)" : "none",
          }}
        >
          <Truck size={15} /> Supplier ASN Dispatch Verification
        </button>
      </div>

      {isLoading && (
        <div style={{ padding: 40, textAlign: "center", color: "var(--text-secondary, #64748b)" }}>
          <div className="spinner mb-3" style={{ margin: "0 auto" }} />
          <p>Loading medicines and facilities…</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            padding: "14px 18px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#b91c1c",
            fontSize: "var(--text-sm, 13px)",
            marginBottom: 24,
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            padding: "14px 18px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "var(--radius-lg, 10px)",
            color: "#15803d",
            fontSize: "var(--text-sm, 13px)",
            marginBottom: 24,
          }}
        >
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <span>{message}</span>
            {confirmedBalance && (
              <div style={{ marginTop: 4, fontSize: 12, color: "#166534" }}>
                Updated Facility Balance: <strong className="tabular-nums">{confirmedBalance.quantityOnHand.toLocaleString()}</strong> on hand ·{" "}
                <strong className="tabular-nums">{confirmedBalance.availableQuantity.toLocaleString()}</strong> available.{" "}
                <Link to={`/inventory/${confirmedBalance.id}`} style={{ color: "#0f766e", fontWeight: 600 }}>
                  Inspect balance
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {!isLoading && mode === "direct" && !canDirectReceive && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "16px 20px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            color: "#475569",
            fontSize: 13,
          }}
        >
          <Lock size={16} />
          <span>Direct stock receipt requires Store Officer or Administrator privileges.</span>
        </div>
      )}

      {!isLoading && mode === "direct" && canDirectReceive && (
        <div
          style={{
            background: "var(--bg-card, #ffffff)",
            border: "1px solid var(--border-color, #e2e8f0)",
            borderRadius: "var(--radius-xl, 12px)",
            padding: "28px 32px",
            boxShadow: "var(--shadow-sm, 0 1px 3px rgba(0,0,0,0.05))",
          }}
        >
          {/* Optional GS1 Scan Assist */}
          <div
            style={{
              padding: "12px 16px",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
              marginBottom: 24,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <Barcode size={16} color="#0f766e" />
              <span style={{ fontSize: 12, fontWeight: 700, color: "#0f172a" }}>
                GS1 DataMatrix Quick Parse (Optional)
              </span>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input
                type="text"
                aria-label="GS1 DataMatrix scan input"
                placeholder="Paste GS1 string, e.g. (01)00300012345671(17)270630(10)BATCH-001"
                value={gs1ScanInput}
                onChange={(e) => setGs1ScanInput(e.target.value)}
                style={{ ...fieldInputStyle, height: 36, flex: 1, minWidth: 240, fontSize: 13 }}
              />
              <button
                type="button"
                onClick={applyGs1Scan}
                disabled={!gs1ScanInput.trim()}
                style={{
                  height: 36,
                  padding: "0 14px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#0f172a",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: gs1ScanInput.trim() ? "pointer" : "not-allowed",
                }}
              >
                Parse Lot &amp; Expiry
              </button>
            </div>
          </div>

          <form noValidate onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {/* Group 1: Supplier Dispatch Context & Destination */}
            <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
              <legend style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#0f766e", marginBottom: 12 }}>
                1. Formulary Item, Facility &amp; Dispatch Context
              </legend>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                <div>
                  <label htmlFor="medicine-select" style={fieldLabelStyle}>
                    Medicine
                  </label>
                  <select
                    id="medicine-select"
                    required
                    aria-label="Medicine"
                    value={form.medicineId}
                    onChange={(e) => update("medicineId", e.target.value)}
                    style={fieldInputStyle}
                  >
                    <option value="">Select medicine</option>
                    {medicines.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({item.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="facility-select" style={fieldLabelStyle}>
                    Facility
                  </label>
                  <select
                    id="facility-select"
                    required
                    aria-label="Facility"
                    value={form.facilityId}
                    onChange={(e) => update("facilityId", e.target.value)}
                    style={fieldInputStyle}
                  >
                    <option value="">Select facility</option>
                    {facilities.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dispatch-ref" style={fieldLabelStyle}>
                    Supplier Dispatch / PO Ref (Optional)
                  </label>
                  <input
                    id="dispatch-ref"
                    type="text"
                    placeholder="Informational dock reference"
                    value={dispatchReference}
                    onChange={(e) => setDispatchReference(e.target.value)}
                    style={fieldInputStyle}
                  />
                </div>
              </div>
            </fieldset>

            {/* Group 2: Physically Verified Inspection Values */}
            <fieldset style={{ border: "none", borderTop: "1px solid #e2e8f0", padding: "18px 0 0", margin: 0 }}>
              <legend style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#0f766e", marginBottom: 12 }}>
                2. Physically Verified Goods Inspection
              </legend>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 16 }}>
                <div>
                  <label htmlFor="batch-number" style={fieldLabelStyle}>
                    Batch number
                  </label>
                  <input
                    id="batch-number"
                    aria-label="Batch number"
                    required
                    aria-invalid={Boolean(batchNumberError)}
                    aria-describedby="batch-number-error"
                    type="text"
                    placeholder="e.g. BATCH-001"
                    value={form.batchNumber}
                    onChange={(e) => changeBatchNumber(e.target.value)}
                    onBlur={blurBatchNumber}
                    style={{
                      ...fieldInputStyle,
                      borderColor: batchNumberError ? "#ef4444" : "var(--border-color, #cbd5e1)",
                    }}
                  />
                  {batchNumberError && (
                    <small
                      id="batch-number-error"
                      role="alert"
                      style={{
                        display: "block",
                        marginTop: 4,
                        color: "#dc2626",
                        fontSize: "var(--text-xs, 12px)",
                        fontWeight: 500,
                      }}
                    >
                      {batchNumberError}
                    </small>
                  )}
                </div>

                <div>
                  <label htmlFor="quantity-received" style={fieldLabelStyle}>
                    Quantity received
                  </label>
                  <input
                    id="quantity-received"
                    aria-label="quantity"
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(e) => update("quantity", e.target.value)}
                    style={fieldInputStyle}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                <div>
                  <label htmlFor="manufacturing-date" style={fieldLabelStyle}>
                    Manufacturing date
                  </label>
                  <input
                    id="manufacturing-date"
                    aria-label="manufacturingDate"
                    required
                    type="date"
                    value={form.manufacturingDateUtc}
                    onChange={(e) => update("manufacturingDateUtc", e.target.value)}
                    style={fieldInputStyle}
                  />
                </div>

                <div>
                  <label htmlFor="expiry-date" style={fieldLabelStyle}>
                    Expiry date
                  </label>
                  <input
                    id="expiry-date"
                    aria-label="expiryDate"
                    required
                    type="date"
                    value={form.expiryDateUtc}
                    onChange={(e) => update("expiryDateUtc", e.target.value)}
                    style={fieldInputStyle}
                  />
                </div>
              </div>
            </fieldset>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 16px",
                background: "var(--bg-subtle, #f8fafc)",
                border: "1px solid var(--border-color, #e2e8f0)",
                borderRadius: "var(--radius-md, 8px)",
                fontSize: "var(--text-xs, 12px)",
                color: "var(--text-secondary, #64748b)",
              }}
            >
              <Info size={16} style={{ color: "var(--color-primary-700, #0f766e)", flexShrink: 0 }} />
              <span>
                Only physically verified counts and lot expiration dates printed on packaging should be recorded. Stock balance updates after backend confirmation.
              </span>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
              <Link
                to="/inventory"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "10px 20px",
                  borderRadius: "var(--radius-md, 8px)",
                  border: "1px solid var(--border-color, #cbd5e1)",
                  background: "#ffffff",
                  color: "var(--text-secondary, #475569)",
                  fontSize: "var(--text-sm, 13px)",
                  fontWeight: 600,
                  textDecoration: "none",
                }}
              >
                Cancel
              </Link>
              <button
                disabled={isSubmitting || !medicines.length || !facilities.length}
                type="submit"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 24px",
                  borderRadius: "var(--radius-md, 8px)",
                  border: "none",
                  background: "var(--color-primary-600, #0f766e)",
                  color: "#ffffff",
                  fontSize: "var(--text-sm, 13px)",
                  fontWeight: 600,
                  cursor: isSubmitting ? "not-allowed" : "pointer",
                  opacity: isSubmitting || !medicines.length || !facilities.length ? 0.6 : 1,
                }}
              >
                <PackagePlus size={16} />
                {isSubmitting ? "Saving…" : "Record receipt"}
              </button>
            </div>
          </form>
        </div>
      )}

      {!isLoading && mode === "asn" && (
        <div
          style={{
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 12,
            padding: "28px 32px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 17, fontWeight: 700, color: "#0f172a" }}>
              Supplier ASN Dispatch vs. Physical Verification
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
              Retrieve an incoming supplier Advanced Shipping Notice by tracking number, inspect physical lot numbers and counts against supplier expectations, and commit physical goods receipt.
            </p>
          </div>

          <form onSubmit={lookupAsn} style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 24 }}>
            <input
              type="text"
              aria-label="ASN Tracking Number"
              placeholder="Enter delivery tracking number or Delivery ID..."
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              style={{ ...fieldInputStyle, flex: 1, minWidth: 260 }}
            />
            <button
              type="submit"
              disabled={asnLoading || !trackingQuery.trim()}
              style={{
                height: 42,
                padding: "0 20px",
                background: "#0f766e",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
                cursor: asnLoading || !trackingQuery.trim() ? "not-allowed" : "pointer",
              }}
            >
              {asnLoading ? "Checking ASN…" : "Verify Dispatch Manifest"}
            </button>
          </form>

          {asnResult && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {/* Supplier Dispatch Banner */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 12,
                  padding: "14px 16px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontSize: 13,
                }}
              >
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b", fontWeight: 600 }}>SUPPLIER</span>
                  <strong>{asnResult.supplierName}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b", fontWeight: 600 }}>RECEIVING FACILITY</span>
                  <strong>{asnResult.facilityName}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b", fontWeight: 600 }}>TRACKING NUMBER</span>
                  <code>{asnResult.trackingNumber}</code>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 11, color: "#64748b", fontWeight: 600 }}>DISPATCH STATUS</span>
                  <strong>{asnResult.deliveryStatus}</strong>
                </div>
              </div>

              {/* Discrepancies */}
              {asnResult.discrepancies.length > 0 && (
                <div
                  role="alert"
                  style={{
                    padding: "14px 16px",
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    borderRadius: 10,
                    fontSize: 13,
                    color: "#92400e",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, marginBottom: 6 }}>
                    <AlertTriangle size={16} />
                    <span>ASN Verification Discrepancies ({asnResult.discrepancies.length})</span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 20 }}>
                    {asnResult.discrepancies.map((d, idx) => (
                      <li key={idx}>
                        <strong>{d.medicineName}</strong> ({d.severity}): {d.description} — Expected {d.expected}, Actual {d.actual}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Expected vs Physical Scanned Table */}
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b" }}>Medicine</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: "#64748b" }}>Supplier Expected Qty</th>
                      <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 11, color: "#64748b" }}>Physical Batch #</th>
                      <th style={{ padding: "10px 12px", textAlign: "right", fontSize: 11, color: "#64748b" }}>Physically Verified Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asnResult.items.map((item, idx) => {
                      const scanRow = scannedAsnItems[idx];
                      return (
                        <tr key={`${item.medicineId}-${idx}`} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "10px 12px" }}>
                            <strong>{item.medicineName}</strong>
                            <div style={{ fontSize: 11, color: "#64748b" }}>{item.medicineCode}</div>
                          </td>
                          <td className="tabular-nums" style={{ padding: "10px 12px", textAlign: "right", fontWeight: 600 }}>
                            {item.expectedQuantity.toLocaleString()}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            <input
                              type="text"
                              aria-label={`Physical batch for ${item.medicineName}`}
                              value={scanRow?.batchNumber ?? item.batchNumber}
                              onChange={(e) => {
                                const val = e.target.value;
                                setScannedAsnItems((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, batchNumber: val } : row))
                                );
                              }}
                              style={{ ...fieldInputStyle, height: 34, minWidth: 130, fontSize: 13 }}
                            />
                          </td>
                          <td style={{ padding: "10px 12px", textAlign: "right" }}>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              aria-label={`Verified quantity for ${item.medicineName}`}
                              value={scanRow?.scannedQuantity ?? item.scannedQuantity}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setScannedAsnItems((prev) =>
                                  prev.map((row, rIdx) => (rIdx === idx ? { ...row, scannedQuantity: val } : row))
                                );
                              }}
                              style={{ ...fieldInputStyle, height: 34, width: 100, textAlign: "right", fontSize: 13 }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <label htmlFor="asn-inspection-notes" style={fieldLabelStyle}>
                  Dock Inspection Notes (Optional)
                </label>
                <input
                  id="asn-inspection-notes"
                  type="text"
                  placeholder="Record seal integrity, thermal logger check, or short-ship notes..."
                  value={inspectionNotes}
                  onChange={(e) => setInspectionNotes(e.target.value)}
                  style={fieldInputStyle}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => void runDiscrepancyCheck()}
                  disabled={asnLoading || isSubmitting}
                  style={{
                    height: 40,
                    padding: "0 18px",
                    background: "#ffffff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#0f172a",
                    cursor: "pointer",
                  }}
                >
                  Re-check Discrepancies
                </button>
                <button
                  type="button"
                  onClick={() => void confirmAsnReceipt()}
                  disabled={isSubmitting || asnLoading || Boolean(asnConfirmed)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    height: 40,
                    padding: "0 20px",
                    background: "#0f766e",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#ffffff",
                    cursor: isSubmitting || asnConfirmed ? "not-allowed" : "pointer",
                    opacity: isSubmitting || asnConfirmed ? 0.65 : 1,
                  }}
                >
                  <ClipboardCheck size={16} />
                  {asnConfirmed ? "Receipt Confirmed" : isSubmitting ? "Confirming…" : "Confirm Physical Receipt"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
