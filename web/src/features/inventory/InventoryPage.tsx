import { DataTablePrimitive, ColumnDef } from "../../components/ui/DataTablePrimitive";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { InventoryAgentPanel } from "./InventoryAgentPanel";
import { inventoryApi, medicineApi } from "../../services/inventoryApi";
import {
  coldChainApi,
  getQuarantineBatchId,
  isQuarantineActive,
  QuarantineRecordDto,
} from "../../services/coldChainApi";
import { useAuth } from "../auth/AuthContext";
import type { Batch, Facility, Inventory, Medicine } from "../../types/inventory";
import {
  validateMedicineCode,
  validateMedicineName,
  validateMinimumStock,
  validateUnit,
} from "../../utils/inventoryValidation";
import { KPICard, PageHeader } from "../../components/ui";
import styles from "./InventoryPage.module.css";
import { TableSkeleton } from "../../components/ui/SkeletonPrimitive";
import { EmptyStatePrimitive } from "../../components/ui/EmptyStatePrimitive";
import { ErrorBoundaryPrimitive } from "../../components/ui/ErrorBoundaryPrimitive";
import {
  CalendarCheck,
  PackagePlus,
  Plus,
  Eye,
  CheckCircle2,
  Pill,
  Building2,
  TrendingDown,
  Layers,
  ShieldAlert,
  Boxes,
  Search,
} from "lucide-react";

type StatusFilter = "all" | "low" | "healthy" | "expiring" | "expired" | "quarantine" | "active" | "archived";
type MedicineDraft = { code: string; name: string; unit: string; minimumStockLevel: string };
type MedicineErrors = Partial<Record<keyof MedicineDraft, string>>;
const blankMedicine: MedicineDraft = { code: "", name: "", unit: "unit", minimumStockLevel: "0" };

export function InventoryPage() {
  const navigate = useNavigate();
  const { canManageMedicineAndExpiry } = useAuth();
  const canManage = canManageMedicineAndExpiry();
  const [items, setItems] = useState<Inventory[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [quarantines, setQuarantines] = useState<QuarantineRecordDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState("name");
  const [showCreate, setShowCreate] = useState(false);
  const [showBatchLookup, setShowBatchLookup] = useState(false);
  const [batchLookupQuery, setBatchLookupQuery] = useState("");
  const [batchLookupError, setBatchLookupError] = useState("");
  const [lookingUpBatch, setLookingUpBatch] = useState(false);
  const [draft, setDraft] = useState<MedicineDraft>(blankMedicine);
  const [draftErrors, setDraftErrors] = useState<MedicineErrors>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setIsLoading(true);
    setError("");
    try {
      const [balanceRows, medicineRows, facilityRows, batchRows, quarantineRows] = await Promise.all([
        inventoryApi.list(true),
        inventoryApi.medicines(true),
        inventoryApi.facilities(),
        inventoryApi.batches(),
        coldChainApi.getActiveQuarantines().catch(() => []),
      ]);
      setItems(balanceRows);
      setMedicines(medicineRows);
      setFacilities(facilityRows);
      setBatches(batchRows);
      setQuarantines(quarantineRows);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Inventory could not be loaded.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const activeQuarantineBatchIds = useMemo(() => {
    return new Set(
      quarantines
        .filter(isQuarantineActive)
        .map(getQuarantineBatchId)
        .filter(Boolean)
    );
  }, [quarantines]);

  const [now] = useState(() => Date.now());

  const batchSummaryByBalance = useMemo(() => {
    const map = new Map<
      string,
      {
        nearestExpiry: number;
        quarantinedQty: number;
        expiredNonQuarantinedQty: number;
        batchNumbers: string[];
      }
    >();

    for (const batch of batches) {
      const key = `${batch.medicineId}:${batch.facilityId}`;
      const existing = map.get(key) ?? {
        nearestExpiry: Infinity,
        quarantinedQty: 0,
        expiredNonQuarantinedQty: 0,
        batchNumbers: [],
      };
      const expiryMs = new Date(batch.expiryDateUtc).getTime();
      existing.nearestExpiry = Math.min(existing.nearestExpiry, expiryMs);
      existing.batchNumbers.push(batch.batchNumber);

      if (activeQuarantineBatchIds.has(batch.id)) {
        existing.quarantinedQty += batch.quantityOnHand;
      } else if (expiryMs <= now && batch.quantityOnHand > 0) {
        existing.expiredNonQuarantinedQty += batch.quantityOnHand;
      }

      map.set(key, existing);
    }

    return map;
  }, [batches, activeQuarantineBatchIds, now]);

  const getAllocatableAvailable = useCallback(
    (item: Inventory) => {
      const summary = batchSummaryByBalance.get(`${item.medicineId}:${item.facilityId}`);
      const unavailableBatches = (summary?.quarantinedQty ?? 0) + (summary?.expiredNonQuarantinedQty ?? 0);
      return Math.max(0, item.quantityOnHand - item.quantityReserved - unavailableBatches);
    },
    [batchSummaryByBalance]
  );

  const filtered = useMemo(
    () =>
      items
        .filter((item) => {
          const medicine = medicines.find((x) => x.id === item.medicineId);
          const summary = batchSummaryByBalance.get(`${item.medicineId}:${item.facilityId}`);
          const search = `${item.medicineName} ${medicine?.code ?? ""} ${item.facilityName} ${summary?.batchNumbers.join(" ") ?? ""}`.toLocaleLowerCase();
          const nearestExpiry = summary?.nearestExpiry ?? Infinity;
          const isExpired = (summary?.expiredNonQuarantinedQty ?? 0) > 0 || nearestExpiry <= now;
          const expiringSoon = nearestExpiry <= now + 30 * 86400000 && nearestExpiry > now;
          const quarantinedQty = summary?.quarantinedQty ?? 0;

          return (
            (!query || search.includes(query.trim().toLocaleLowerCase())) &&
            (!facilityId || item.facilityId === facilityId) &&
            (status === "all" ||
              (status === "low" && item.isBelowMinimum) ||
              (status === "healthy" && !item.isBelowMinimum && quarantinedQty === 0 && !isExpired) ||
              (status === "expiring" && expiringSoon) ||
              (status === "expired" && isExpired) ||
              (status === "quarantine" && quarantinedQty > 0) ||
              (status === "active" && item.isMedicineActive) ||
              (status === "archived" && !item.isMedicineActive))
          );
        })
        .sort((a, b) => {
          if (sort === "quantity") return a.quantityOnHand - b.quantityOnHand;
          if (sort === "available") return getAllocatableAvailable(a) - getAllocatableAvailable(b);
          if (sort === "expiry") {
            return (
              (batchSummaryByBalance.get(`${a.medicineId}:${a.facilityId}`)?.nearestExpiry ?? Infinity) -
              (batchSummaryByBalance.get(`${b.medicineId}:${b.facilityId}`)?.nearestExpiry ?? Infinity)
            );
          }
          return a.medicineName.localeCompare(b.medicineName);
        }),
    [items, medicines, query, facilityId, status, sort, batchSummaryByBalance, getAllocatableAvailable, now]
  );

  const lowMedicineCount = new Set(
    items.filter((x) => x.isBelowMinimum && x.isMedicineActive).map((x) => x.medicineId)
  ).size;
  const expiringSoon = batches.filter((x) => new Date(x.expiryDateUtc).getTime() <= now + 30 * 86400000);
  const totalUnitsOnHand = items
    .filter((x) => x.isMedicineActive)
    .reduce((sum, x) => sum + x.quantityOnHand, 0);
  const totalUnitsAvailable = items
    .filter((x) => x.isMedicineActive)
    .reduce((sum, x) => sum + getAllocatableAvailable(x), 0);

  const submitMedicine = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    setNotice("");
    const validation: MedicineErrors = {
      code: validateMedicineCode(draft.code),
      name: validateMedicineName(draft.name),
      unit: validateUnit(draft.unit),
      minimumStockLevel: validateMinimumStock(draft.minimumStockLevel),
    };
    setDraftErrors(validation);
    if (Object.values(validation).some(Boolean)) return;
    setSaving(true);
    try {
      await medicineApi.create({
        ...draft,
        name: draft.name.trim(),
        code: draft.code.trim(),
        unit: draft.unit.trim(),
        minimumStockLevel: Number(draft.minimumStockLevel),
      });
      setDraft(blankMedicine);
      setDraftErrors({});
      setShowCreate(false);
      setNotice("Medicine created. Receive stock to add a facility balance.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Medicine could not be created.");
    } finally {
      setSaving(false);
    }
  };

  const handleBatchLookup = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = batchLookupQuery.trim();
    if (!trimmed || lookingUpBatch) return;
    setBatchLookupError("");

    const localMatch = batches.find(
      (b) => b.batchNumber.toLowerCase() === trimmed.toLowerCase()
    );
    if (localMatch) {
      navigate(`/batches/${localMatch.id}`);
      return;
    }

    setLookingUpBatch(true);
    try {
      const found = await inventoryApi.lookupBatch(trimmed);
      navigate(`/batches/${found.id}`);
    } catch (e) {
      setBatchLookupError(
        e instanceof Error ? e.message : `No batch found matching "${trimmed}".`
      );
    } finally {
      setLookingUpBatch(false);
    }
  };

  const getStatusBadge = useCallback(
    (item: Inventory) => {
      const summary = batchSummaryByBalance.get(`${item.medicineId}:${item.facilityId}`);
      const quarantinedQty = summary?.quarantinedQty ?? 0;
      const expiredQty = summary?.expiredNonQuarantinedQty ?? 0;
      if (!item.isMedicineActive) {
        return <span className={`${styles.badge} ${styles.muted}`}>Archived</span>;
      }
      if (quarantinedQty > 0) {
        return (
          <span className={`${styles.badge} ${styles.danger}`} data-status="Quarantined">
            <ShieldAlert size={12} style={{ marginRight: 3, verticalAlign: "middle" }} />
            Quarantine ({quarantinedQty})
          </span>
        );
      }
      if (expiredQty > 0) {
        return (
          <span className={`${styles.badge} ${styles.danger}`} data-status="Expired">
            Expired ({expiredQty})
          </span>
        );
      }
      if (item.quantityOnHand <= 0) {
        return <span className={`${styles.badge} ${styles.danger}`} data-status="Stockout">Stockout</span>;
      }
      if (item.isBelowMinimum) {
        return <span className={`${styles.badge} ${styles.danger}`} data-status="BelowMinimum">Below Minimum</span>;
      }
      if (item.quantityOnHand < item.minimumStockLevel * 1.5) {
        return <span className={`${styles.badge} ${styles.warning}`} data-status="Low">Low Stock</span>;
      }
      return <span className={`${styles.badge} ${styles.good}`} data-status="Optimal">Optimal</span>;
    },
    [batchSummaryByBalance]
  );

  const inventoryColumns: ColumnDef<Inventory>[] = useMemo(
    () => [
      {
        key: "medicineName",
        header: "Medicine Formulation",
        sortable: true,
        render: (item) => (
          <div>
            <Link
              to={`/inventory/${item.id}`}
              style={{ fontWeight: 600, color: "var(--brand-teal-700, #0f766e)", textDecoration: "none" }}
            >
              {item.medicineName}
            </Link>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
              <span className="font-mono" style={{ color: "var(--text-muted, #64748b)", fontSize: 11 }}>
                {medicines.find((x) => x.id === item.medicineId)?.code}
              </span>
              {item.unit && (
                <span style={{ fontSize: 10, padding: "1px 5px", background: "#f1f5f9", borderRadius: 3, color: "#475569" }}>
                  {item.unit}
                </span>
              )}
            </div>
          </div>
        ),
      },
      {
        key: "facilityName",
        header: "Facility",
        sortable: true,
        render: (item) => <span>{item.facilityName}</span>,
      },
      {
        key: "quantityOnHand",
        header: "On Hand",
        isNumeric: true,
        sortable: true,
        render: (item) => (
          <div>
            <strong className="tabular-nums">{item.quantityOnHand.toLocaleString()}</strong>
            {item.minimumStockLevel > 0 && (
              <div
                title={`${item.quantityOnHand} / ${item.minimumStockLevel} minimum`}
                style={{
                  marginTop: 4,
                  height: 4,
                  borderRadius: 2,
                  background: "#e2e8f0",
                  overflow: "hidden",
                  width: 64,
                  marginLeft: "auto",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${Math.min(100, Math.round((item.quantityOnHand / (item.minimumStockLevel * 2)) * 100))}%`,
                    background: item.isBelowMinimum ? "#f59e0b" : "#22c55e",
                    borderRadius: 2,
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            )}
          </div>
        ),
      },
      {
        key: "quantityReserved",
        header: "Reserved",
        isNumeric: true,
        sortable: true,
        render: (item) => (
          <span className="tabular-nums" style={{ color: item.quantityReserved > 0 ? "var(--text-secondary)" : "var(--text-muted)" }}>
            {item.quantityReserved.toLocaleString()}
          </span>
        ),
      },
      {
        key: "availableQuantity",
        header: "Available",
        tooltip: "Authoritative allocatable balance: On Hand minus Reserved, Quarantined, and Expired quantities.",
        isNumeric: true,
        sortable: true,
        render: (item) => {
          const trueAvailable = getAllocatableAvailable(item);
          return (
            <strong className="tabular-nums" style={{ color: trueAvailable <= 0 ? "#dc2626" : "var(--text-primary)" }}>
              {trueAvailable.toLocaleString()}
            </strong>
          );
        },
      },
      {
        key: "minimumStockLevel",
        header: "Min Buffer",
        isNumeric: true,
        sortable: true,
        render: (item) => <span className="tabular-nums">{item.minimumStockLevel.toLocaleString()}</span>,
      },
      {
        key: "expiry",
        header: "Nearest Expiry (FEFO)",
        render: (item) => {
          const exp = batchSummaryByBalance.get(`${item.medicineId}:${item.facilityId}`)?.nearestExpiry;
          if (!exp || !Number.isFinite(exp)) return <span style={{ color: "#94a3b8" }}>-</span>;
          const daysLeft = Math.ceil((exp - now) / 86400000);
          return (
            <div>
              <span className="tabular-nums" style={{ fontSize: 12 }}>
                {new Date(exp).toLocaleDateString()}
              </span>
              <span
                style={{
                  display: "block",
                  fontSize: 10,
                  fontWeight: 600,
                  color: daysLeft <= 0 ? "#dc2626" : daysLeft <= 30 ? "#d97706" : "#059669",
                }}
              >
                {daysLeft <= 0 ? "Expired" : `${daysLeft}d left`}
              </span>
            </div>
          );
        },
      },
      {
        key: "status",
        header: "Status",
        render: (item) => getStatusBadge(item),
      },
      {
        key: "actions",
        header: "Actions",
        render: (item) => (
          <Link
            to={`/inventory/${item.id}`}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 12,
              color: "var(--brand-teal-700, #0f766e)",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            <Eye size={14} /> View
          </Link>
        ),
      },
    ],
    [medicines, batchSummaryByBalance, getAllocatableAvailable, getStatusBadge, now]
  );

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Clinical Logistics"
        title="Facility Inventory Management"
        subtitle="Authoritative stock balances, safety buffer thresholds, and batch expiry monitoring across healthcare facilities."
        actions={
          <div className={styles.actions}>
            <button type="button" onClick={() => setShowBatchLookup((x) => !x)}>
              <Search size={16} /> Batch lookup
            </button>
            {canManage && (
              <button type="button" onClick={() => setShowCreate((x) => !x)}>
                <Plus size={16} /> Add medicine
              </button>
            )}
            {canManage && (
              <Link className={styles.primaryLink} to="/inventory/receive">
                <PackagePlus size={16} /> Receive stock
              </Link>
            )}
            <Link className={styles.secondaryLink} to="/inventory/expiry">
              <CalendarCheck size={16} /> Expiry watch
            </Link>
          </div>
        }
      />

      {/* KPI Row (6 Cards) */}
      <section className={styles.kpiRow} aria-label="Inventory overview">
        <KPICard
          label="Active Medicines"
          value={isLoading ? "…" : medicines.filter((x) => x.isActive).length}
          context="Catalogued formulary items"
          icon={<Pill size={20} />}
          accent="#0f766e"
          variant="success"
          compact
        />
        <KPICard
          label="Facilities"
          value={isLoading ? "…" : facilities.filter((x) => x.isActive).length}
          context="Active dispensing sites"
          icon={<Building2 size={20} />}
          accent="#6366f1"
          compact
        />
        <KPICard
          label="Units on Hand"
          value={isLoading ? "…" : totalUnitsOnHand.toLocaleString()}
          context="Total across all facilities"
          icon={<Layers size={20} />}
          accent="#0891b2"
          compact
        />
        <KPICard
          label="Available Units"
          value={isLoading ? "…" : totalUnitsAvailable.toLocaleString()}
          context="Excludes reserves, expired & quarantines"
          icon={<Boxes size={20} />}
          accent="#10b981"
          compact
        />
        <KPICard
          label="Low Stock"
          value={isLoading ? "…" : lowMedicineCount}
          context="Below minimum threshold"
          icon={<TrendingDown size={20} />}
          accent={lowMedicineCount > 0 ? "#d97706" : "#64748b"}
          variant={lowMedicineCount > 0 ? "warning" : "default"}
          compact
        />
        <KPICard
          label="Quarantined Lots"
          value={isLoading ? "…" : activeQuarantineBatchIds.size}
          context="Segregated from allocation"
          icon={<ShieldAlert size={20} />}
          accent={activeQuarantineBatchIds.size > 0 ? "#dc2626" : "#64748b"}
          variant={activeQuarantineBatchIds.size > 0 ? "danger" : "default"}
          compact
        />
      </section>

      {/* Batch Quick Lookup Panel (Progressive Disclosure) */}
      {showBatchLookup && (
        <section className={styles.createPanel} aria-label="Batch lookup panel">
          <div>
            <h2>Direct Lot &amp; Batch Lookup</h2>
            <p>Jump straight to a lot control record by batch number (e.g. BATCH-001) to inspect cold-chain telemetry, transactions, or quarantine status.</p>
          </div>
          <form onSubmit={handleBatchLookup} className={styles.createForm} style={{ gridTemplateColumns: "1fr auto" }}>
            <label>
              Batch number
              <input
                type="text"
                placeholder="e.g. BATCH-001"
                value={batchLookupQuery}
                onChange={(e) => {
                  setBatchLookupQuery(e.target.value);
                  setBatchLookupError("");
                }}
              />
            </label>
            <button type="submit" disabled={lookingUpBatch || !batchLookupQuery.trim()}>
              {lookingUpBatch ? "Locating…" : "Open batch record"}
            </button>
          </form>
          {batchLookupError && (
            <small className={styles.fieldError} role="alert" style={{ display: "block", marginTop: 8 }}>
              {batchLookupError}
            </small>
          )}
        </section>
      )}

      {/* Stock Health Band */}
      {!isLoading && items.length > 0 && (() => {
        const activeMeds = items.filter((x) => x.isMedicineActive);
        const total = activeMeds.length || 1;
        const lowCount = activeMeds.filter((x) => x.isBelowMinimum).length;
        const expiringIds = new Set(expiringSoon.map((b) => `${b.medicineId}:${b.facilityId}`));
        const expiringCount = activeMeds.filter((x) => expiringIds.has(`${x.medicineId}:${x.facilityId}`)).length;
        const healthyCount = Math.max(0, total - lowCount - expiringCount);
        const healthPct = Math.round((healthyCount / total) * 100);
        const lowPct = Math.round((lowCount / total) * 100);
        const expiringPct = Math.max(0, 100 - healthPct - lowPct);
        return (
          <div className={styles.healthBand}>
            <div className={styles.healthBandLabel}>
              <span>Formulary Buffer Integrity</span>
              <span className={styles.healthBandLegend}>
                <span className={styles.dot} style={{ background: "#16a34a" }} /> Optimal ({healthyCount})
                {lowCount > 0 && (
                  <>
                    <span className={styles.dot} style={{ background: "#d97706" }} /> Low Stock ({lowCount})
                  </>
                )}
                {expiringCount > 0 && (
                  <>
                    <span className={styles.dot} style={{ background: "#dc2626" }} /> Expiring Soon ({expiringCount})
                  </>
                )}
              </span>
            </div>
            <div className={styles.healthBar}>
              {healthPct > 0 && <div style={{ width: `${healthPct}%`, background: "#22c55e" }} title={`Optimal: ${healthyCount}`} />}
              {lowPct > 0 && <div style={{ width: `${lowPct}%`, background: "#f59e0b" }} title={`Low Buffer: ${lowCount}`} />}
              {expiringPct > 0 && <div style={{ width: `${expiringPct}%`, background: "#ef4444" }} title={`Expiring: ${expiringCount}`} />}
            </div>
          </div>
        );
      })()}

      {canManage && showCreate && (
        <section className={styles.createPanel}>
          <div>
            <h2>Add medicine</h2>
            <p>Create a catalog item first, then receive a batch to put it into facility stock.</p>
          </div>
          <form noValidate onSubmit={submitMedicine} className={styles.createForm}>
            <label>
              Medicine code
              <input
                required
                placeholder="e.g. PARA-500"
                aria-invalid={Boolean(draftErrors.code)}
                aria-describedby="medicine-code-error"
                value={draft.code}
                onChange={(e) => {
                  const code = e.target.value;
                  setDraft({ ...draft, code });
                  setDraftErrors((errors) => ({ ...errors, code: validateMedicineCode(code) }));
                }}
                onBlur={(e) => {
                  const code = e.currentTarget.value;
                  setDraftErrors((errors) => ({ ...errors, code: validateMedicineCode(code) }));
                }}
              />
              {draftErrors.code && (
                <small id="medicine-code-error" className={styles.fieldError} role="alert">
                  {draftErrors.code}
                </small>
              )}
            </label>
            <label>
              Medicine name
              <input
                required
                placeholder="e.g. Paracetamol 500mg"
                aria-invalid={Boolean(draftErrors.name)}
                aria-describedby="medicine-name-error"
                value={draft.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setDraft({ ...draft, name });
                  setDraftErrors((errors) => ({ ...errors, name: validateMedicineName(name) }));
                }}
                onBlur={(e) => {
                  const name = e.currentTarget.value;
                  setDraftErrors((errors) => ({ ...errors, name: validateMedicineName(name) }));
                }}
              />
              {draftErrors.name && (
                <small id="medicine-name-error" className={styles.fieldError} role="alert">
                  {draftErrors.name}
                </small>
              )}
            </label>
            <label>
              Unit
              <input
                required
                placeholder="tablet, bottle, vial..."
                aria-invalid={Boolean(draftErrors.unit)}
                aria-describedby="medicine-unit-error"
                value={draft.unit}
                onChange={(e) => {
                  const unit = e.target.value;
                  setDraft({ ...draft, unit });
                  setDraftErrors((errors) => ({ ...errors, unit: validateUnit(unit) }));
                }}
                onBlur={(e) => {
                  const unit = e.currentTarget.value;
                  setDraftErrors((errors) => ({ ...errors, unit: validateUnit(unit) }));
                }}
              />
              {draftErrors.unit && (
                <small id="medicine-unit-error" className={styles.fieldError} role="alert">
                  {draftErrors.unit}
                </small>
              )}
            </label>
            <label>
              Minimum stock
              <input
                required
                type="text"
                inputMode="numeric"
                aria-invalid={Boolean(draftErrors.minimumStockLevel)}
                aria-describedby="minimum-stock-error"
                value={draft.minimumStockLevel}
                onChange={(e) => {
                  const minimumStockLevel = e.target.value;
                  setDraft({ ...draft, minimumStockLevel });
                  setDraftErrors((errors) => ({
                    ...errors,
                    minimumStockLevel: validateMinimumStock(minimumStockLevel),
                  }));
                }}
                onBlur={(e) => {
                  const minimumStockLevel = e.currentTarget.value;
                  setDraftErrors((errors) => ({
                    ...errors,
                    minimumStockLevel: validateMinimumStock(minimumStockLevel),
                  }));
                }}
              />
              {draftErrors.minimumStockLevel && (
                <small id="minimum-stock-error" className={styles.fieldError} role="alert">
                  {draftErrors.minimumStockLevel}
                </small>
              )}
            </label>
            <button disabled={saving} type="submit">
              {saving ? "Saving…" : "Create medicine"}
            </button>
          </form>
        </section>
      )}

      {notice && (
        <p className={styles.notice} role="status">
          <CheckCircle2 size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: 6 }} />
          {notice}
        </p>
      )}

      <InventoryAgentPanel />

      <section className={styles.inventorySection}>
        <div className={styles.sectionHeading}>
          <div>
            <p className="eyebrow" style={{ color: "var(--color-primary-700, #0f766e)" }}>
              STOCK REGISTER
            </p>
            <h2>Facility Stock Balances</h2>
          </div>
          <span>{filtered.length} balances</span>
        </div>

        <div className={styles.filters}>
          <label className={styles.search}>
            Search
            <input
              type="search"
              placeholder="Search medicine name, code, facility, or batch..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label>
            Facility
            <select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
              <option value="">All facilities</option>
              {facilities
                .filter((x) => x.isActive)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="low">Low stock / Below Buffer</option>
              <option value="healthy">Optimal buffer</option>
              <option value="expiring">Expiring soon (&lt; 30d)</option>
              <option value="expired">Contains expired stock</option>
              <option value="quarantine">Active Quarantines</option>
              <option value="active">Active formulary items</option>
              <option value="archived">Archived items</option>
            </select>
          </label>
          <label>
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="name">Medicine name</option>
              <option value="quantity">Stock on hand</option>
              <option value="available">Available stock</option>
              <option value="expiry">Nearest expiry (FEFO)</option>
            </select>
          </label>
        </div>

        {isLoading && (
          <div style={{ padding: "12px 0" }}>
            <TableSkeleton rows={5} columns={8} hasCheckbox={false} />
          </div>
        )}
        {error && (
          <div style={{ padding: "12px 0" }}>
            <ErrorBoundaryPrimitive
              title="Unable to retrieve inventory balances."
              cause={error}
              onRetry={() => void load()}
            />
          </div>
        )}
        {!isLoading && !error && filtered.length === 0 && (
          <EmptyStatePrimitive
            title="No inventory balances match these filters."
            description="Try adjusting your search criteria, selecting another facility, or register a new medicine."
            actionLabel="Reset filters"
            onAction={() => {
              setQuery("");
              setFacilityId("");
              setStatus("all");
            }}
            archetype="filtered-zero"
          />
        )}
        {!isLoading && !error && filtered.length > 0 && (
          <div className={styles.tableWrap} style={{ padding: 0, border: "none" }}>
            <DataTablePrimitive
              columns={inventoryColumns}
              data={filtered}
              keyExtractor={(item) => item.id}
              defaultDensity="normal"
              showDensityToggle={true}
              pageSize={25}
              pageSizeOptions={[10, 25, 50]}
            />
          </div>
        )}
      </section>
    </div>
  );
}
