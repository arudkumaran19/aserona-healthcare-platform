import React, { useState, useMemo } from "react";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { TableSkeleton } from "./SkeletonPrimitive";
import { EmptyStatePrimitive, EmptyStateArchetype } from "./EmptyStatePrimitive";
import { GuidedTooltip } from "./GuidedTooltip";

export type TableDensity = "compact" | "normal" | "relaxed";

export interface ColumnDef<T> {
  key: string;
  header: string;
  tooltip?: string;
  width?: string | number;
  align?: "left" | "center" | "right";
  isNumeric?: boolean;
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
}

interface DataTablePrimitiveProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor: (row: T, index: number) => string | number;
  isLoading?: boolean;
  loadingRows?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  emptyArchetype?: EmptyStateArchetype;
  defaultDensity?: TableDensity;
  showDensityToggle?: boolean;
  pageSize?: number;
  pageSizeOptions?: number[];
  className?: string;
  style?: React.CSSProperties;
}

/**
 * World-Class Accessible DataTable Primitive
 * Standards:
 * 1. Density Switching: Compact (32px), Normal (40px), Relaxed (48px).
 * 2. Zero Cumulative Layout Shift via geometry-matching TableSkeleton.
 * 3. Stripe Call-and-Response Empty States.
 * 4. Tabular Figures (tabular-nums) for dosages, unit counts, and timestamps.
 * 5. Guided Tooltips for clinical header abbreviations.
 * 6. Strict No Em-Dash rule in all labels and copy.
 */
export function DataTablePrimitive<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  loadingRows = 5,
  emptyTitle = "No records found.",
  emptyDescription = "There are currently no items matching your criteria in this register.",
  emptyActionLabel,
  onEmptyAction,
  emptyArchetype = "zero-data",
  defaultDensity = "normal",
  showDensityToggle = true,
  pageSize,
  pageSizeOptions = [10, 25, 50],
  className = "",
  style,
}: DataTablePrimitiveProps<T>) {
  const [density, setDensity] = useState<TableDensity>(defaultDensity);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [activePageSize, setActivePageSize] = useState(pageSize ?? 0);

  const rowHeightMap: Record<TableDensity, string> = {
    compact: "var(--table-row-h-compact, 32px)",
    normal: "var(--table-row-h-normal, 40px)",
    relaxed: "var(--table-row-h-relaxed, 48px)",
  };

  const handleHeaderSort = (colKey: string, sortable?: boolean) => {
    if (!sortable) return;
    if (sortKey === colKey) {
      if (sortDir === "asc") {
        setSortDir("desc");
      } else {
        setSortKey(null);
        setSortDir("asc");
      }
    } else {
      setSortKey(colKey);
      setSortDir("asc");
    }
  };

  // Sort data if sortable column is active
  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const valA = (a as Record<string, unknown>)[sortKey];
      const valB = (b as Record<string, unknown>)[sortKey];

      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDir === "asc" ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      return sortDir === "asc" ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [data, sortKey, sortDir]);

  const effectivePageSize = pageSize ? (activePageSize > 0 ? activePageSize : pageSize) : 0;
  const totalPages = effectivePageSize > 0 ? Math.max(1, Math.ceil(sortedData.length / effectivePageSize)) : 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = useMemo(() => {
    if (effectivePageSize <= 0) return sortedData;
    const start = (safePage - 1) * effectivePageSize;
    return sortedData.slice(start, start + effectivePageSize);
  }, [sortedData, effectivePageSize, safePage]);

  return (
    <div
      role="region"
      aria-label="Authoritative clinical data register"
      className={`data-table-primitive ${className}`}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        width: "100%",
        ...style,
      }}
    >
      {/* Top Action Toolbar / Density Switcher */}
      {showDensityToggle && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span
            style={{
              fontSize: "0.6875rem",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--color-slate-400, #94a3b8)",
            }}
          >
            Row Density:
          </span>
          <div
            style={{
              display: "inline-flex",
              borderRadius: "6px",
              padding: "2px",
              background: "var(--color-slate-100, #f1f5f9)",
              border: "1px solid var(--border-default, #e2e8f0)",
            }}
          >
            {(["compact", "normal", "relaxed"] as TableDensity[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDensity(d)}
                aria-pressed={density === d}
                style={{
                  padding: "3px 8px",
                  borderRadius: "4px",
                  border: "none",
                  background: density === d ? "#ffffff" : "transparent",
                  color: density === d ? "var(--brand, #0f766e)" : "var(--color-slate-600, #475569)",
                  fontSize: "0.6875rem",
                  fontWeight: density === d ? 600 : 500,
                  cursor: "pointer",
                  boxShadow: density === d ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
                  textTransform: "capitalize",
                  transition: "all 120ms ease",
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Table Container */}
      <div
        style={{
          width: "100%",
          overflowX: "auto",
          background: "var(--bg-surface, #ffffff)",
          border: "1px solid var(--border-default, #e2e8f0)",
          borderRadius: "10px",
          boxShadow: "var(--shadow-micro, 0 1px 2px rgba(15,23,42,0.04))",
        }}
      >
        {isLoading ? (
          <TableSkeleton rows={loadingRows} columns={columns.length} hasCheckbox={false} />
        ) : sortedData.length === 0 ? (
          <EmptyStatePrimitive
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
            archetype={emptyArchetype}
          />
        ) : (
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
              fontSize: density === "compact" ? "0.75rem" : "0.8125rem",
            }}
          >
            <thead>
              <tr
                style={{
                  background: "var(--color-slate-50, #f8fafc)",
                  borderBottom: "1px solid var(--border-default, #e2e8f0)",
                }}
              >
                {columns.map((col) => {
                  const isSorted = sortKey === col.key;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      tabIndex={col.sortable ? 0 : undefined}
                      role={col.sortable ? "button" : undefined}
                      onClick={() => handleHeaderSort(col.key, col.sortable)}
                      onKeyDown={(e) => {
                        if (col.sortable && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleHeaderSort(col.key, col.sortable);
                        }
                      }}
                      aria-sort={
                        isSorted
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className={col.sortable ? "focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none" : undefined}
                      style={{
                        padding: density === "compact" ? "8px 12px" : "12px 16px",
                        fontWeight: 600,
                        color: isSorted ? "var(--brand, #0f766e)" : "var(--color-slate-700, #334155)",
                        width: col.width,
                        textAlign: col.align || (col.isNumeric ? "right" : "left"),
                        cursor: col.sortable ? "pointer" : "default",
                        userSelect: "none",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          justifyContent: col.align === "right" || col.isNumeric ? "flex-end" : "flex-start",
                        }}
                      >
                        {col.tooltip ? (
                          <GuidedTooltip title={col.header} content={col.tooltip} placement="top">
                            <span style={{ borderBottom: "1px dotted #94a3b8" }}>{col.header}</span>
                          </GuidedTooltip>
                        ) : (
                          <span>{col.header}</span>
                        )}

                        {col.sortable && (
                          <span style={{ color: isSorted ? "var(--brand, #0f766e)" : "#94a3b8" }}>
                            {isSorted ? (
                              sortDir === "asc" ? (
                                <ArrowUp size={13} />
                              ) : (
                                <ArrowDown size={13} />
                              )
                            ) : (
                              <ArrowUpDown size={13} />
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map((row, rIdx) => (
                <tr
                  key={keyExtractor(row, rIdx)}
                  style={{
                    height: rowHeightMap[density],
                    borderBottom: rIdx < sortedData.length - 1 ? "1px solid var(--border-subtle, #f1f5f9)" : "none",
                    background: rIdx % 2 === 1 ? "rgba(248, 250, 252, 0.4)" : "#ffffff",
                    transition: "background 100ms ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--color-slate-50, #f8fafc)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background =
                      rIdx % 2 === 1 ? "rgba(248, 250, 252, 0.4)" : "#ffffff";
                  }}
                >
                  {columns.map((col) => {
                    const cellContent = col.render
                      ? col.render(row, rIdx)
                      : String((row as Record<string, unknown>)[col.key] ?? "-");

                    return (
                      <td
                        key={col.key}
                        className={col.isNumeric ? "tabular-nums" : ""}
                        style={{
                          padding: density === "compact" ? "6px 12px" : "10px 16px",
                          color: "var(--color-slate-800, #1e293b)",
                          textAlign: col.align || (col.isNumeric ? "right" : "left"),
                          fontFamily: col.isNumeric ? "var(--font-mono, monospace)" : "inherit",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {cellContent}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!isLoading && effectivePageSize > 0 && sortedData.length > 0 && (
        <div
          aria-label="Table pagination"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            padding: "8px 4px",
            fontSize: "0.75rem",
            color: "var(--color-slate-600, #475569)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="tabular-nums">
              Showing {((safePage - 1) * effectivePageSize) + 1}–{Math.min(safePage * effectivePageSize, sortedData.length)} of {sortedData.length}
            </span>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span>Rows:</span>
              <select
                aria-label="Rows per page"
                value={effectivePageSize}
                onChange={(e) => {
                  setActivePageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                style={{
                  border: "1px solid var(--border-default, #e2e8f0)",
                  borderRadius: "6px",
                  padding: "3px 8px",
                  fontSize: "0.75rem",
                  background: "#ffffff",
                  color: "var(--text-primary, #0f172a)",
                }}
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                border: "1px solid var(--border-default, #e2e8f0)",
                background: safePage <= 1 ? "#f8fafc" : "#ffffff",
                color: safePage <= 1 ? "#94a3b8" : "var(--text-primary, #0f172a)",
                cursor: safePage <= 1 ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              Previous
            </button>
            <span className="tabular-nums" style={{ padding: "0 6px", fontWeight: 600 }}>
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              style={{
                padding: "4px 10px",
                borderRadius: "6px",
                border: "1px solid var(--border-default, #e2e8f0)",
                background: safePage >= totalPages ? "#f8fafc" : "#ffffff",
                color: safePage >= totalPages ? "#94a3b8" : "var(--text-primary, #0f172a)",
                cursor: safePage >= totalPages ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

