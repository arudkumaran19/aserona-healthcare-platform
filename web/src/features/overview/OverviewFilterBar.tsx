/**
 * 5-Dimensional Filter Bar for Operational Overview Dashboard
 * Dimensions: Facility, Product Category, Accredited Supplier, Date Range, Status Severity.
 * Strict WCAG 2.2 AA compliance and non-color cues.
 */

import React from "react";
import {
  MOCK_FILTER_FACILITIES,
  MOCK_FILTER_CATEGORIES,
  MOCK_FILTER_SUPPLIERS,
} from "./fixtures/overviewFixtures";
import { Filter, RotateCcw } from "lucide-react";

export interface OverviewFilters {
  facilityId: string;
  category: string;
  supplierId: string;
  dateRange: "TODAY" | "7D" | "30D" | "QTD" | "YTD";
  statusSeverity: "ALL" | "OPTIMAL" | "WARNING" | "CRITICAL";
}

export interface OverviewFilterBarProps {
  filters: OverviewFilters;
  onChange: (updated: OverviewFilters) => void;
  onReset: () => void;
  isFiltered: boolean;
  totalMatchingRecords?: number;
}

export function OverviewFilterBar({
  filters,
  onChange,
  onReset,
  isFiltered,
  totalMatchingRecords,
}: OverviewFilterBarProps) {
  const handleFilterChange = (field: keyof OverviewFilters, value: string) => {
    onChange({
      ...filters,
      [field]: value,
    });
  };

  const selectStyle: React.CSSProperties = {
    padding: "6px 10px",
    borderRadius: "6px",
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    fontSize: "0.8125rem",
    fontWeight: 500,
    outline: "none",
    cursor: "pointer",
  };

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        padding: "12px 16px",
        marginBottom: "20px",
        boxShadow: "0 1px 2px rgba(0,0,0,0.02)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.8125rem",
              fontWeight: 700,
              color: "#0f766e",
              marginRight: "6px",
            }}
          >
            <Filter size={15} />
            Filters:
          </div>

          {/* Dim 1: Facility */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label htmlFor="filter-facility" className="sr-only">Facility Filter</label>
            <select
              id="filter-facility"
              aria-label="Filter by Facility"
              value={filters.facilityId}
              onChange={(e) => handleFilterChange("facilityId", e.target.value)}
              style={selectStyle}
            >
              {MOCK_FILTER_FACILITIES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Dim 2: Product Category */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label htmlFor="filter-category" className="sr-only">Category Filter</label>
            <select
              id="filter-category"
              aria-label="Filter by Category"
              value={filters.category}
              onChange={(e) => handleFilterChange("category", e.target.value)}
              style={selectStyle}
            >
              {MOCK_FILTER_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Dim 3: Accredited Supplier */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label htmlFor="filter-supplier" className="sr-only">Supplier Filter</label>
            <select
              id="filter-supplier"
              aria-label="Filter by Supplier"
              value={filters.supplierId}
              onChange={(e) => handleFilterChange("supplierId", e.target.value)}
              style={selectStyle}
            >
              {MOCK_FILTER_SUPPLIERS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Dim 4: Temporal Date Range */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label htmlFor="filter-date-range" className="sr-only">Date Range Filter</label>
            <select
              id="filter-date-range"
              aria-label="Filter by Date Range"
              value={filters.dateRange}
              onChange={(e) => handleFilterChange("dateRange", e.target.value)}
              style={selectStyle}
            >
              <option value="TODAY">Today (Last 24 Hours)</option>
              <option value="7D">Last 7 Days</option>
              <option value="30D">Last 30 Days (Default)</option>
              <option value="QTD">Quarter-to-Date (QTD)</option>
              <option value="YTD">Year-to-Date (YTD)</option>
            </select>
          </div>

          {/* Dim 5: Operational Severity */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label htmlFor="filter-severity" className="sr-only">Severity Filter</label>
            <select
              id="filter-severity"
              aria-label="Filter by Severity"
              value={filters.statusSeverity}
              onChange={(e) => handleFilterChange("statusSeverity", e.target.value)}
              style={selectStyle}
            >
              <option value="ALL">All Status Severities</option>
              <option value="OPTIMAL">Optimal / Nominal</option>
              <option value="WARNING">Warning (Elevated Risk)</option>
              <option value="CRITICAL">Critical (Immediate Intervention)</option>
            </select>
          </div>
        </div>

        {/* Reset Action */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {totalMatchingRecords !== undefined && (
            <span className="font-mono tabular-nums" style={{ fontSize: "0.75rem", color: "#64748b" }}>
              {totalMatchingRecords} records in scope
            </span>
          )}

          {isFiltered && (
            <button
              type="button"
              onClick={onReset}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                color: "#475569",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <RotateCcw size={12} />
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default OverviewFilterBar;
