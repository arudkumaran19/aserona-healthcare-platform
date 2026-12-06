import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  ArrowRight,
  Info,
} from 'lucide-react';
import { DataTablePrimitive, type ColumnDef, type TableDensity } from '@/components/ui/DataTablePrimitive';
import type { SupplierPerformanceRow } from '@/fixtures/supportingDomainFixtures';
import { MOCK_SUPPLIER_PERFORMANCE_ROWS } from '@/fixtures/supportingDomainFixtures';

export interface SupplierPerformanceTableProps {
  suppliers?: SupplierPerformanceRow[];
  onSelectSupplier?: (supplierId: string) => void;
  onInitiateDualSourcing?: (supplierId: string) => void;
  isLoading?: boolean;
  defaultDensity?: TableDensity;
  className?: string;
}

export const SupplierPerformanceTable: React.FC<SupplierPerformanceTableProps> = ({
  suppliers = MOCK_SUPPLIER_PERFORMANCE_ROWS,
  onSelectSupplier,
  onInitiateDualSourcing,
  isLoading = false,
  defaultDensity = 'normal',
  className = '',
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('ALL');

  const categories = Array.from(new Set(suppliers.map((s) => s.category)));

  const filteredSuppliers = suppliers.filter((s) => {
    if (filterCategory !== 'ALL' && s.category !== filterCategory) return false;
    return true;
  });

  const columns: ColumnDef<SupplierPerformanceRow>[] = [
    {
      key: 'supplierName',
      header: 'Supplier & Category',
      tooltip: 'Registered manufacturer or procurement vendor',
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-slate-900 text-xs">{row.supplierName}</span>
            {row.isSingleSource && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                Single Source (Vulnerable)
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500">{row.category}</span>
        </div>
      ),
    },
    {
      key: 'orders',
      header: 'Orders & Fulfillment',
      tooltip: 'Completed deliveries against total purchase orders',
      render: (row) => (
        <div className="flex flex-col text-xs font-mono tabular-nums">
          <span className="font-medium text-slate-900">
            {row.completedDeliveries} / {row.totalOrders} deliveries
          </span>
          <span className="text-[10px] text-slate-500">
            {row.onTimeDeliveries} on-time ({Math.round((row.onTimeDeliveries / (row.completedDeliveries || 1)) * 100)}%)
          </span>
        </div>
      ),
    },
    {
      key: 'otif',
      header: 'OTIF Fulfillment Rate',
      tooltip: 'On-Time In-Full fulfillment rate derived from ASN receiving receipts',
      render: (row) => {
        // Sample-size gating: if completed deliveries < 3, flag insufficient data
        if (row.completedDeliveries < 3) {
          return (
            <span className="text-[11px] font-mono text-slate-400 italic">
              INSUFFICIENT_DATA (n &lt; 3)
            </span>
          );
        }

        const isGood = row.onTimeInFullRatePct >= 90;
        const isWarning = row.onTimeInFullRatePct >= 80 && row.onTimeInFullRatePct < 90;

        return (
          <div className="flex items-center gap-2">
            <span
              className={`font-mono font-bold text-xs tabular-nums ${
                isGood ? 'text-emerald-700' : isWarning ? 'text-amber-700' : 'text-rose-700'
              }`}
            >
              {row.onTimeInFullRatePct.toFixed(1)}%
            </span>
            <div className="w-16 bg-slate-200 rounded-full h-1.5 overflow-hidden">
              <div
                className={`h-1.5 rounded-full ${
                  isGood ? 'bg-emerald-600' : isWarning ? 'bg-amber-500' : 'bg-rose-600'
                }`}
                style={{ width: `${Math.min(row.onTimeInFullRatePct, 100)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'leadTime',
      header: 'Lead Time Variance',
      tooltip: 'Empirical receiving delivery lag against stated SLA days',
      render: (row) => {
        if (row.completedDeliveries < 3) {
          return (
            <span className="text-[11px] font-mono text-slate-400 italic">
              INSUFFICIENT_DATA (n &lt; 3)
            </span>
          );
        }

        const variance = row.leadTimeVarianceDays;
        const isLate = variance > 2.0;

        return (
          <div className="flex flex-col text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1">
              <span className="font-semibold text-slate-900">{row.averageLeadTimeDays.toFixed(1)}d</span>
              <span className={`text-[11px] flex items-center ${isLate ? 'text-rose-700 font-bold' : 'text-slate-500'}`}>
                ({variance >= 0 ? `+${variance.toFixed(1)}` : variance.toFixed(1)}d SLA)
              </span>
            </div>
            <span className="text-[10px] text-slate-400">Stated SLA: {row.statedLeadTimeDays}d</span>
          </div>
        );
      },
    },
    {
      key: 'riskTier',
      header: 'Empirical Risk Tier',
      tooltip: 'Sample-gated risk tiering based strictly on empirical logistics metrics',
      render: (row) => {
        if (row.completedDeliveries < 3 || row.riskTier === 'INSUFFICIENT_DATA') {
          return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
              INSUFFICIENT_DATA (n &lt; 3)
            </span>
          );
        }

        const isHigh = row.riskTier === 'HIGH';
        const isMed = row.riskTier === 'MEDIUM';

        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
              isHigh
                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                : isMed
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            {isHigh ? <ShieldAlert size={12} /> : <ShieldCheck size={12} />}
            {row.riskTier} RISK
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.isSingleSource && onInitiateDualSourcing && (
            <button
              type="button"
              onClick={() => onInitiateDualSourcing(row.supplierId)}
              className="px-2 py-1 text-xs font-semibold rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 shadow-sm"
            >
              Dual-Source Split
            </button>
          )}
          {onSelectSupplier && (
            <button
              type="button"
              onClick={() => onSelectSupplier(row.supplierId)}
              className="p-1 text-slate-500 hover:text-slate-800 rounded"
              title="Inspect Supplier Telemetry"
            >
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div
      role="region"
      aria-label="Supplier Performance & OTIF Ledger"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 block mb-0.5">
          Empirical Procurement &amp; Lead-Time Analytics
        </span>
        <h3 className="text-base font-semibold text-slate-900">
          Supplier Performance &amp; OTIF Reliability Table
        </h3>
        <p className="text-xs text-slate-600 mt-1 max-w-3xl">
          On-Time In-Full (OTIF) fulfillment rates, lead-time variance, and dual-sourcing concentration metrics derived strictly from advance shipping notices and physical warehouse receiving receipts.
        </p>
      </div>

      {/* 2. Mandatory Anti-Fabrication Integrity Banner */}
      <div className="p-3 bg-slate-50 border-b border-slate-200 text-xs text-slate-700 flex items-start gap-2">
        <Info size={15} className="text-indigo-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed text-[11px]">
          <strong>Operational Telemetry Notice:</strong> Delivery reliability, OTIF, and lead-time variance are derived from empirical Advance Shipping Notices (ASN) and physical receiving logs. Financial health and solvency metrics are not estimated or fabricated.
        </p>
      </div>

      {/* 3. Category Filter & Controls */}
      <div className="p-4 border-b border-slate-200 bg-white flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Filter Category:</span>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="text-xs bg-white border border-slate-300 rounded px-2.5 py-1 text-slate-700"
          >
            <option value="ALL">All Therapeutic Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-slate-500 font-mono">
          Showing {filteredSuppliers.length} suppliers
        </span>
      </div>

      {/* 4. Accessible Table Primitive */}
      <div className="p-4">
        <DataTablePrimitive
          columns={columns}
          data={filteredSuppliers}
          keyExtractor={(row) => row.supplierId}
          isLoading={isLoading}
          defaultDensity={defaultDensity}
          emptyTitle="No suppliers found."
          emptyDescription="No vendors match your therapeutic category filter."
        />
      </div>
    </div>
  );
};

export default SupplierPerformanceTable;
