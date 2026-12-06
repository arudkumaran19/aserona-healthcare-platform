/**
 * Supporting Records Drawer
 * Accessible slide-over drawer enabling direct drill-down from summary metric tiles
 * to supporting operational records with zero layout shift.
 */

import React, { useEffect, useRef } from "react";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import type { SupportingRecordItem } from "./fixtures/overviewFixtures";
import { X, ShieldAlert, CheckCircle2, AlertTriangle } from "lucide-react";

export interface SupportingRecordsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  metricBadge?: string;
  records: SupportingRecordItem[];
}

export function SupportingRecordsDrawer({
  isOpen,
  onClose,
  title,
  metricBadge,
  records,
}: SupportingRecordsDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Initial focus and focus restoration
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      document.body.style.overflow = "hidden";

      // Focus close button or first interactive element after drawer opens
      const timer = setTimeout(() => {
        const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable && focusable.length > 0) {
          focusable[0].focus();
        } else {
          drawerRef.current?.focus();
        }
      }, 0);

      return () => {
        clearTimeout(timer);
        document.body.style.overflow = "";
        previousFocusRef.current?.focus();
      };
    } else {
      document.body.style.overflow = "";
      previousFocusRef.current?.focus();
    }
  }, [isOpen]);

  // Focus trap & Escape key listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!isOpen) return;

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab") {
        const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;

        const firstElement = focusable[0];
        const lastElement = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    }

    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const columns: ColumnDef<SupportingRecordItem>[] = [
    {
      key: "referenceCode",
      header: "Record Reference",
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono tabular-nums font-bold" style={{ color: "#0f172a" }}>
            {row.referenceCode}
          </span>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.category}</div>
        </div>
      ),
    },
    {
      key: "headline",
      header: "Operational Summary",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a", fontSize: "0.8125rem" }}>{row.headline}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.facilityName}</div>
        </div>
      ),
    },
    {
      key: "severity",
      header: "Severity",
      render: (row) => {
        const colors = {
          OPTIMAL: { bg: "#ecfdf5", border: "#a7f3d0", text: "#059669", icon: CheckCircle2 },
          WARNING: { bg: "#fffbeb", border: "#fde68a", text: "#d97706", icon: AlertTriangle },
          CRITICAL: { bg: "#fef2f2", border: "#fecaca", text: "#dc2626", icon: ShieldAlert },
        }[row.severity];
        const Icon = colors.icon;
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
              background: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            <Icon size={12} />
            {row.severity}
          </span>
        );
      },
    },
    {
      key: "timestampUtc",
      header: "Logged Time",
      render: (row) => (
        <span className="font-mono tabular-nums" style={{ fontSize: "0.75rem", color: "#64748b" }}>
          {row.timestampUtc.slice(11, 16)} UTC
        </span>
      ),
    },
  ];

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(15, 23, 42, 0.5)",
          backdropFilter: "blur(2px)",
          zIndex: 300,
        }}
      />

      {/* Slide-over panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        tabIndex={-1}
        style={{
          position: "fixed",
          right: 0,
          top: 0,
          bottom: 0,
          width: "min(680px, 100vw)",
          background: "#ffffff",
          boxShadow: "-10px 0 25px -5px rgba(0, 0, 0, 0.15)",
          zIndex: 301,
          display: "flex",
          flexDirection: "column",
          animation: "slideInRight 200ms ease",
          outline: "none",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#f8fafc",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <h3 id="drawer-title" style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
                {title}
              </h3>
              {metricBadge && (
                <span
                  style={{
                    padding: "2px 8px",
                    background: "#f0fdfa",
                    border: "1px solid #ccfbf1",
                    color: "#0f766e",
                    borderRadius: "4px",
                    fontSize: "0.6875rem",
                    fontWeight: 700,
                  }}
                >
                  {metricBadge}
                </span>
              )}
            </div>
            <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "4px" }}>
              Contextual supporting evidence and transaction ledger
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close supporting records drawer"
            style={{
              background: "none",
              border: "none",
              color: "#64748b",
              cursor: "pointer",
              padding: "6px",
              borderRadius: "6px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          <DataTablePrimitive
            columns={columns}
            data={records}
            keyExtractor={(row) => row.id}
            emptyTitle="No supporting records found."
            emptyDescription="There are currently no transaction records matching this metric filter."
          />
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 16px",
              background: "#0f766e",
              color: "#ffffff",
              border: "none",
              borderRadius: "6px",
              fontSize: "0.8125rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>
      </div>
    </>
  );
}

export default SupportingRecordsDrawer;
