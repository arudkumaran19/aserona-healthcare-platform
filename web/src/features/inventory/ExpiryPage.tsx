import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader, KPICard } from "../../components/ui";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import {
  ExpiryRescueRecommendationDto,
  inventoryApi,
} from "../../services/inventoryApi";
import {
  coldChainApi,
  getQuarantineBatchId,
  isQuarantineActive,
  QuarantineRecordDto,
} from "../../services/coldChainApi";
import type { Batch, Facility } from "../../types/inventory";
import {
  ArrowLeft,
  AlertTriangle,
  AlertCircle,
  Eye,
  Search,
  RotateCcw,
  PackageX,
  Activity,
  Calendar,
  ArrowRightLeft,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";

export function ExpiryPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [quarantines, setQuarantines] = useState<QuarantineRecordDto[]>([]);
  const [rescueRecs, setRescueRecs] = useState<ExpiryRescueRecommendationDto[]>([]);

  const [days, setDays] = useState(90);
  const [facilityFilter, setFacilityFilter] = useState("");
  const [query, setQuery] = useState("");
  const [requestVersion, setRequestVersion] = useState(0);
  const requestKey = `${days}:${requestVersion}`;
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [requestError, setRequestError] = useState<{ key: string; message: string }>();

  const [selectedRescue, setSelectedRescue] = useState<ExpiryRescueRecommendationDto | null>(null);
  const [proposingTransfer, setProposingTransfer] = useState(false);
  const [rescueNotice, setRescueNotice] = useState("");
  const [rescueError, setRescueError] = useState("");

  const [now] = useState(() => Date.now());

  const reload = useCallback(() => {
    setRequestVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      inventoryApi.expiring(days),
      inventoryApi.facilities(),
      coldChainApi.getActiveQuarantines().catch(() => [] as QuarantineRecordDto[]),
      inventoryApi
        .expiryRescueRecommendations({ moderateDays: days })
        .catch(() => [] as ExpiryRescueRecommendationDto[]),
    ])
      .then(([rows, locations, activeQ, recs]) => {
        if (!cancelled) {
          setBatches(
            [...rows].sort(
              (a, b) => new Date(a.expiryDateUtc).getTime() - new Date(b.expiryDateUtc).getTime()
            )
          );
          setFacilities(locations);
          setQuarantines(activeQ);
          setRescueRecs(recs);
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setRequestError({ key: requestKey, message: e.message });
      })
      .finally(() => {
        if (!cancelled) setLoadedRequestKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [days, requestKey]);

  const activeQuarantineBatchIds = useMemo(
    () => new Set(quarantines.filter(isQuarantineActive).map(getQuarantineBatchId).filter(Boolean)),
    [quarantines]
  );

  const isLoading = loadedRequestKey !== requestKey;
  const error = requestError?.key === requestKey ? requestError.message : "";

  const visible = useMemo(
    () =>
      batches.filter((x) => {
        const matchesQuery = `${x.medicineName} ${x.batchNumber}`
          .toLowerCase()
          .includes(query.trim().toLowerCase());
        const matchesFacility = !facilityFilter || x.facilityId === facilityFilter;
        return matchesQuery && matchesFacility;
      }),
    [batches, query, facilityFilter]
  );

  const critical = batches.filter((x) => new Date(x.expiryDateUtc).getTime() < now).length;
  const expiringSoon = batches.filter((x) => {
    const ms = new Date(x.expiryDateUtc).getTime() - now;
    return ms > 0 && ms <= 30 * 86400000;
  }).length;

  const confirmProposeRescue = async () => {
    if (!selectedRescue || proposingTransfer) return;
    setProposingTransfer(true);
    setRescueError("");
    setRescueNotice("");
    try {
      const response = await inventoryApi.proposeExpiryRescue({
        medicineId: selectedRescue.medicineId,
        batchId: selectedRescue.batchId,
        sourceFacilityId: selectedRescue.sourceFacilityId,
        recipientFacilityId: selectedRescue.candidateRecipientFacilityId,
        quantity: selectedRescue.recommendedTransferQuantity,
        notes: `FEFO Expiry Rescue (${selectedRescue.daysUntilExpiry}d remaining)`,
      });
      setRescueNotice(
        `Rescue transfer ${response.transferNumber} proposed (${response.quantityProposed.toLocaleString()} units from ${selectedRescue.sourceFacilityName} to ${selectedRescue.candidateRecipientFacilityName}).`
      );
      setSelectedRescue(null);
      reload();
    } catch (e) {
      setRescueError(e instanceof Error ? e.message : "Could not propose rescue transfer.");
      setSelectedRescue(null);
    } finally {
      setProposingTransfer(false);
    }
  };

  return (
    <div className="page-container">
      <div style={{ marginBottom: 8 }}>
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
        eyebrow="FEFO Batch Risk Monitoring"
        title="Expiry Watch & Rescue"
        subtitle="Batches sorted in First-Expired, First-Out (FEFO) order. Quarantined and expired lots are excluded from allocation."
      />

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <KPICard
          label="Within Window"
          value={isLoading ? "-" : batches.length}
          context={`Active lots expiring within ${days} days`}
          icon={<Activity size={20} />}
          accent="#6366f1"
        />
        <KPICard
          label="Expiring Soon"
          value={isLoading ? "-" : expiringSoon}
          context="Within 30 days"
          icon={<Calendar size={20} />}
          accent="#d97706"
          variant={expiringSoon > 0 ? "warning" : "default"}
        />
        <KPICard
          label="Already Expired"
          value={isLoading ? "-" : critical}
          context="Requires retirement or disposal"
          icon={<PackageX size={20} />}
          accent="#dc2626"
          variant={critical > 0 ? "danger" : "default"}
        />
      </div>

      {rescueNotice && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 10,
            color: "#15803d",
            marginBottom: 20,
            fontSize: 13,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{rescueNotice}</span>
        </div>
      )}

      {rescueError && (
        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 18px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 10,
            color: "#b91c1c",
            marginBottom: 20,
            fontSize: 13,
          }}
        >
          <AlertCircle size={18} />
          <span>{rescueError}</span>
        </div>
      )}

      {/* Filters */}
      <div
        style={{
          display: "flex",
          gap: 16,
          marginBottom: 24,
          alignItems: "flex-end",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 160 }}>
          <label
            htmlFor="expiry-window-select"
            style={{
              fontSize: "var(--text-xs, 12px)",
              fontWeight: 600,
              color: "var(--text-secondary, #64748b)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Expiry window
          </label>
          <select
            id="expiry-window-select"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            style={{
              height: 40,
              padding: "0 12px",
              border: "1px solid var(--border-base, #e2e8f0)",
              borderRadius: "var(--radius-md, 8px)",
              fontSize: "var(--text-sm, 13px)",
              background: "#fff",
              color: "var(--text-primary, #0f172a)",
              cursor: "pointer",
            }}
          >
            <option value={30}>Next 30 days</option>
            <option value={90}>Next 90 days</option>
            <option value={180}>Next 180 days</option>
          </select>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 200 }}>
          <label
            htmlFor="expiry-facility-select"
            style={{
              fontSize: "var(--text-xs, 12px)",
              fontWeight: 600,
              color: "var(--text-secondary, #64748b)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Facility
          </label>
          <select
            id="expiry-facility-select"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            style={{
              height: 40,
              padding: "0 12px",
              border: "1px solid var(--border-base, #e2e8f0)",
              borderRadius: "var(--radius-md, 8px)",
              fontSize: "var(--text-sm, 13px)",
              background: "#fff",
              color: "var(--text-primary, #0f172a)",
            }}
          >
            <option value="">All facilities</option>
            {facilities
              .filter((f) => f.isActive)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
          </select>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 240 }}>
          <label
            htmlFor="expiry-search-input"
            style={{
              fontSize: "var(--text-xs, 12px)",
              fontWeight: 600,
              color: "var(--text-secondary, #64748b)",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            Search batches
          </label>
          <div style={{ position: "relative" }}>
            <Search
              size={16}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted, #94a3b8)",
              }}
            />
            <input
              id="expiry-search-input"
              type="search"
              placeholder="Search medicine name or batch number..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                padding: "0 12px 0 38px",
                border: "1px solid var(--border-base, #e2e8f0)",
                borderRadius: "var(--radius-md, 8px)",
                fontSize: "var(--text-sm, 13px)",
                background: "#fff",
              }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          style={{
            height: 40,
            padding: "0 16px",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            border: "1px solid var(--border-base, #e2e8f0)",
            borderRadius: "var(--radius-md, 8px)",
            background: "#fff",
            fontSize: "var(--text-sm, 13px)",
            fontWeight: 600,
            color: "var(--text-secondary, #64748b)",
            cursor: "pointer",
          }}
        >
          <RotateCcw size={14} /> Refresh
        </button>
      </div>

      {isLoading && (
        <div style={{ padding: 40, textAlign: "center", color: "var(--text-secondary)" }}>
          <div className="spinner mb-3" style={{ margin: "0 auto" }} />
          <p role="status">Loading expiry data…</p>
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
            onClick={reload}
            type="button"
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

      {!isLoading && !error && visible.length === 0 && (
        <div
          style={{
            padding: "48px 24px",
            textAlign: "center",
            background: "var(--surface-card, #ffffff)",
            border: "1px solid var(--border-base, #e2e8f0)",
            borderRadius: "var(--radius-xl, 12px)",
            color: "var(--text-secondary, #64748b)",
            marginBottom: 24,
          }}
        >
          <AlertTriangle size={36} style={{ margin: "0 auto 12px", color: "#cbd5e1" }} />
          <p style={{ margin: 0, fontWeight: 500 }}>
            No active batches match this expiry window and search.
          </p>
        </div>
      )}

      {!isLoading && !error && visible.length > 0 && (
        <div
          style={{
            background: "var(--surface-card, #ffffff)",
            border: "1px solid var(--border-base, #e2e8f0)",
            borderRadius: "var(--radius-xl, 12px)",
            overflow: "hidden",
            boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
            marginBottom: 28,
          }}
        >
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--text-sm, 13px)" }}>
              <thead>
                <tr style={{ background: "var(--surface-subtle, #f8fafc)", borderBottom: "1px solid var(--border-base, #e2e8f0)" }}>
                  {["FEFO #", "Medicine", "Batch", "Facility", "Quantity", "Expires", "Alert Level", "Action"].map((h, i) => (
                    <th
                      key={h}
                      style={{
                        padding: "11px 16px",
                        textAlign: i === 4 ? "right" : "left",
                        fontSize: "var(--text-xs, 11px)",
                        fontWeight: 600,
                        color: "var(--text-muted, #94a3b8)",
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((batch, idx) => {
                  const expired = new Date(batch.expiryDateUtc).getTime() < now;
                  const quarantined = activeQuarantineBatchIds.has(batch.id);
                  const daysLeft = Math.ceil((new Date(batch.expiryDateUtc).getTime() - now) / 86400000);
                  const badgeStyle: React.CSSProperties = quarantined
                    ? { background: "#fee2e2", color: "#991b1b" }
                    : expired
                    ? { background: "#fee2e2", color: "#b91c1c" }
                    : daysLeft <= 30
                    ? { background: "#fef3c7", color: "#b45309" }
                    : { background: "#dcfce7", color: "#15803d" };

                  return (
                    <tr
                      key={batch.id}
                      style={{
                        borderBottom: idx < visible.length - 1 ? "1px solid var(--border-subtle, #f1f5f9)" : "none",
                      }}
                    >
                      <td className="tabular-nums" style={{ padding: "13px 16px", fontWeight: 700, color: quarantined || expired ? "#94a3b8" : "#0f766e" }}>
                        {quarantined || expired ? "Blocked" : `#${idx + 1}`}
                      </td>
                      <td style={{ padding: "13px 16px", fontWeight: 600, color: "var(--text-primary, #0f172a)" }}>
                        {batch.medicineName}
                      </td>
                      <td style={{ padding: "13px 16px" }}>
                        <code
                          style={{
                            background: "var(--surface-subtle, #f1f5f9)",
                            padding: "2px 7px",
                            borderRadius: 4,
                            fontSize: 12,
                            color: "var(--text-secondary, #475569)",
                          }}
                        >
                          {batch.batchNumber}
                        </code>
                      </td>
                      <td style={{ padding: "13px 16px", color: "var(--text-secondary, #64748b)" }}>
                        {facilities.find((f) => f.id === batch.facilityId)?.name ?? "Unknown"}
                      </td>
                      <td className="tabular-nums" style={{ padding: "13px 16px", textAlign: "right", fontWeight: 600, color: "var(--text-primary, #0f172a)" }}>
                        {batch.quantityOnHand.toLocaleString()}
                      </td>
                      <td className="tabular-nums" style={{ padding: "13px 16px", color: "var(--text-secondary, #64748b)" }}>
                        {new Date(batch.expiryDateUtc).toLocaleDateString()}
                      </td>
                      <td style={{ padding: "13px 16px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            padding: "3px 10px",
                            borderRadius: 9999,
                            fontSize: 11,
                            fontWeight: 600,
                            ...badgeStyle,
                          }}
                        >
                          {quarantined && <ShieldAlert size={11} />}
                          {quarantined
                            ? "Quarantined"
                            : expired
                            ? "Expired"
                            : daysLeft <= 30
                            ? `Expiring (${daysLeft}d)`
                            : `Monitor (${daysLeft}d)`}
                        </span>
                      </td>
                      <td style={{ padding: "13px 16px" }}>
                        <Link
                          to={`/batches/${batch.id}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            color: "var(--color-primary-700, #0f766e)",
                            fontSize: 12,
                            fontWeight: 600,
                            textDecoration: "none",
                          }}
                        >
                          <Eye size={14} /> Review batch
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FEFO Expiry Rescue Recommendations */}
      {!isLoading && rescueRecs.length > 0 && (
        <section
          aria-label="FEFO expiry rescue recommendations"
          style={{
            background: "#ffffff",
            border: "1px solid var(--border-base, #e2e8f0)",
            borderRadius: "var(--radius-xl, 12px)",
            padding: "24px",
            boxShadow: "var(--shadow-card, 0 1px 3px rgba(0,0,0,0.06))",
          }}
        >
          <div style={{ marginBottom: 16 }}>
            <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "#0f766e" }}>
              Redistribution Optimization
            </p>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#0f172a" }}>
              Expiry Rescue Recommendations ({rescueRecs.length})
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
              Calculated strictly respecting each donor facility's minimum safety stock retention threshold.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14 }}>
            {rescueRecs
              .filter((r) => !facilityFilter || r.sourceFacilityId === facilityFilter)
              .map((rec) => {
                const isQuarantined = activeQuarantineBatchIds.has(rec.batchId);
                return (
                  <div
                    key={`${rec.batchId}-${rec.candidateRecipientFacilityId}`}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: 10,
                      padding: 16,
                      background: "#f8fafc",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div>
                        <strong style={{ fontSize: 14, color: "#0f172a" }}>{rec.medicineName}</strong>
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          <code>{rec.batchNumber}</code> · {rec.daysUntilExpiry}d left
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: 9999,
                          background: rec.urgency === "CRITICAL" ? "#fee2e2" : "#fef3c7",
                          color: rec.urgency === "CRITICAL" ? "#b91c1c" : "#b45309",
                        }}
                      >
                        {rec.urgency}
                      </span>
                    </div>

                    <div style={{ fontSize: 12, color: "#334155" }}>
                      <div>
                        <strong>{rec.sourceFacilityName}</strong> &rarr; <strong>{rec.candidateRecipientFacilityName}</strong> ({rec.distanceKm.toFixed(1)} km)
                      </div>
                      <div className="tabular-nums" style={{ marginTop: 4, color: "#475569" }}>
                        Safe transferable: <strong>{rec.safeTransferableQuantity.toLocaleString()}</strong> (Donor min retention:{" "}
                        {rec.donorMinRetentionThreshold.toLocaleString()}) · Recommended:{" "}
                        <strong style={{ color: "#0f766e" }}>{rec.recommendedTransferQuantity.toLocaleString()}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isQuarantined || rec.recommendedTransferQuantity <= 0}
                      onClick={() => setSelectedRescue(rec)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        height: 36,
                        borderRadius: 8,
                        border: "none",
                        background: isQuarantined ? "#cbd5e1" : "#0f766e",
                        color: "#ffffff",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: isQuarantined ? "not-allowed" : "pointer",
                      }}
                    >
                      <ArrowRightLeft size={14} />
                      {isQuarantined ? "Quarantined · Transfer Blocked" : "Propose rescue transfer"}
                    </button>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      <ConfirmDialog
        isOpen={selectedRescue !== null}
        title="Propose FEFO expiry rescue transfer?"
        message={
          selectedRescue
            ? `Create transfer proposal for ${selectedRescue.recommendedTransferQuantity.toLocaleString()} units of ${selectedRescue.medicineName} (${selectedRescue.batchNumber}) from ${selectedRescue.sourceFacilityName} to ${selectedRescue.candidateRecipientFacilityName}? Human approval will still be required before dispatch.`
            : ""
        }
        confirmLabel="Submit transfer proposal"
        busy={proposingTransfer}
        onConfirm={() => void confirmProposeRescue()}
        onCancel={() => setSelectedRescue(null)}
      />
    </div>
  );
}
