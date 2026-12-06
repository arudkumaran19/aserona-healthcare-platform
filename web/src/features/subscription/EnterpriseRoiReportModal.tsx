import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  TrendingUp,
  ShieldCheck,
  Clock,
  Printer,
  X,
  AlertCircle,
} from 'lucide-react';
import { subscriptionApi, type EnterpriseRoiReport } from '@/services/subscriptionApi';

interface EnterpriseRoiReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizationName?: string;
}

export const EnterpriseRoiReportModal: React.FC<EnterpriseRoiReportModalProps> = ({
  isOpen,
  onClose,
  organizationName = 'National Healthcare Network Alliance',
}) => {
  const [report, setReport] = useState<EnterpriseRoiReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setLoading(true);
    setError(null);

    subscriptionApi
      .getEnterpriseRoiReport()
      .then((data) => {
        if (mounted) setReport(data);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Failed to load ROI report');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  // Lock body scroll and Escape key listener
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roi-report-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="p-6 bg-slate-950 text-white flex items-start justify-between border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <TrendingUp className="w-5 h-5" />
              </span>
              <h2 id="roi-report-title" className="text-xl font-bold">
                Enterprise ROI & Value Realization Report
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Quantified Financial Return & Operational Benefit for{' '}
              <span className="text-white font-medium">{organizationName}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              title="Print Executive Presentation"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Export</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {loading ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400">
              <Clock className="w-8 h-8 animate-spin mx-auto text-emerald-600 mb-2" />
              <p className="text-sm font-medium">Computing empirical enterprise value realization...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          ) : report ? (
            <>
              {/* Executive Summary Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                    Total Annual Savings
                  </span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-black font-mono text-emerald-950 dark:text-emerald-100">
                      ${report.totalAnnualSavingsUsd.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1 block">
                    Empirical cost avoidance
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider block">
                    Annual Software Cost
                  </span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100">
                      ${report.annualSoftwareCostUsd.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500">/ yr</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    All modules & users included
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60">
                  <span className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider block">
                    Net Bottom-Line ROI
                  </span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-black font-mono text-indigo-950 dark:text-indigo-100">
                      {report.returnOnInvestmentMultiple}x
                    </span>
                    <span className="text-xs text-indigo-600 font-bold">return</span>
                  </div>
                  <span className="text-[10px] text-indigo-700 dark:text-indigo-400 mt-1 block">
                    +${report.netAnnualBenefitUsd.toLocaleString()} net gain
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">
                    Financial Payback Period
                  </span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-black font-mono text-amber-950 dark:text-amber-100">
                      {report.paybackPeriodDays}
                    </span>
                    <span className="text-xs text-amber-700 font-bold">Days</span>
                  </div>
                  <span className="text-[10px] text-amber-700 dark:text-amber-400 mt-1 block">
                    Full software investment recouped
                  </span>
                </div>
              </div>

              {/* 4 Value Drivers Detailed Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Empirical Value Drivers & Cost Avoidance Pillars
                  </h3>
                  <span className="text-xs text-slate-500">Validated against live ledger records</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {report.valueDrivers.map((driver, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {driver.driverName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                          {driver.metricIndicator}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                          ${driver.estimatedAnnualSavingsUsd.toLocaleString()}
                        </span>
                        <span className="text-xs text-slate-500">saved / yr</span>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {driver.basisDescription}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Operational Ledger Activity Metrics */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-around gap-4 text-center">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide block">
                    Inter-Facility Transfers
                  </span>
                  <span className="text-lg font-black font-mono text-slate-900 dark:text-slate-100">
                    {report.totalTransfersCompleted} completed
                  </span>
                </div>
                <div className="h-8 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />
                <div>
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide block">
                    Cold-Chain Excursions Prevented
                  </span>
                  <span className="text-lg font-black font-mono text-slate-900 dark:text-slate-100">
                    {report.excursionsMitigatedCount} alerts mitigated
                  </span>
                </div>
                <div className="h-8 w-px bg-slate-300 dark:bg-slate-700 hidden sm:block" />
                <div>
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wide block">
                    Biologic Waste Reduction
                  </span>
                  <span className="text-lg font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {report.wasteReductionPercentage}% verified
                  </span>
                </div>
              </div>

              {/* Executive Methodology Footnote */}
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Methodology & Compliance Note:</strong> ROI calculations adhere to standard healthcare supply
                  accounting standards (HFMA and Gartner Healthcare Benchmarks). Savings are derived from verified
                  electronic stock movements, FEFO inventory cycling, reduced third-party courier dispatch, and USP &lt;1150&gt;
                  temperature integrity telemetry.
                </span>
              </div>
            </>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Aserona Healthcare Intelligence &middot; 21 CFR Part 11 &middot; GS1 EPCIS 2.0
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 transition-colors"
          >
            Close Report
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
