import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Info, Loader2, X } from "lucide-react";

// --- Types -----------------------------------------------------------------

export type ToastVariant = "success" | "error" | "warning" | "info" | "loading";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  title?: string;
  duration?: number;
  action?: ToastAction;
}

export interface Toast {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
  duration: number;
  action?: ToastAction;
  createdAt: number;
}

export interface ToastContextValue {
  toast: (
    variantOrOptions: ToastVariant | ({ variant: ToastVariant; message: string } & ToastOptions),
    message?: string,
    duration?: number
  ) => string;
  success: (message: string, options?: ToastOptions) => string;
  error: (message: string, options?: ToastOptions) => string;
  warning: (message: string, options?: ToastOptions) => string;
  info: (message: string, options?: ToastOptions) => string;
  loading: (message: string, options?: ToastOptions) => string;
  dismiss: (id: string) => void;
}

// --- Context ---------------------------------------------------------------

const ToastContext = createContext<ToastContextValue | null>(null);

// --- Provider --------------------------------------------------------------

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef<Record<string, number>>({});

  const dismiss = useCallback((id: string) => {
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (
      variantOrOptions: ToastVariant | ({ variant: ToastVariant; message: string } & ToastOptions),
      message?: string,
      duration?: number
    ): string => {
      const id = `toast-${++nextId.current}`;

      let variant: ToastVariant = "info";
      let msg = "";
      let title: string | undefined;
      let action: ToastAction | undefined;
      let dur: number;

      if (typeof variantOrOptions === "object") {
        variant = variantOrOptions.variant;
        msg = variantOrOptions.message;
        title = variantOrOptions.title;
        action = variantOrOptions.action;
        dur =
          variantOrOptions.duration ??
          (variant === "error" ? 6000 : variant === "loading" ? 0 : 3800);
      } else {
        variant = variantOrOptions;
        msg = message || "";
        dur = duration ?? (variant === "error" ? 6000 : variant === "loading" ? 0 : 3800);
      }

      const newToast: Toast = {
        id,
        variant,
        title,
        message: msg,
        duration: dur,
        action,
        createdAt: Date.now(),
      };

      setToasts((prev) => [...prev.slice(-4), newToast]);

      if (dur > 0) {
        timers.current[id] = window.setTimeout(() => {
          dismiss(id);
        }, dur);
      }

      return id;
    },
    [dismiss]
  );

  const ctx: ToastContextValue = {
    toast,
    success: (msg, opts) => toast({ variant: "success", message: msg, ...opts }),
    error: (msg, opts) => toast({ variant: "error", message: msg, ...opts }),
    warning: (msg, opts) => toast({ variant: "warning", message: msg, ...opts }),
    info: (msg, opts) => toast({ variant: "info", message: msg, ...opts }),
    loading: (msg, opts) => toast({ variant: "loading", message: msg, duration: 0, ...opts }),
    dismiss,
  };

  return (
    <ToastContext.Provider value={ctx}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

// --- Hook ------------------------------------------------------------------

const DEFAULT_TOAST_CTX: ToastContextValue = {
  toast: () => "",
  success: () => "",
  error: () => "",
  warning: () => "",
  info: () => "",
  loading: () => "",
  dismiss: () => {},
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx || DEFAULT_TOAST_CTX;
}

// --- Toast Item ------------------------------------------------------------

const ICONS: Record<ToastVariant, React.ReactNode> = {
  success: <CheckCircle2 size={18} style={{ color: "var(--color-success-600, #16a34a)", flexShrink: 0 }} />,
  error: <XCircle size={18} style={{ color: "var(--color-danger-600, #dc2626)", flexShrink: 0 }} />,
  warning: <AlertTriangle size={18} style={{ color: "var(--color-warning-600, #d97706)", flexShrink: 0 }} />,
  info: <Info size={18} style={{ color: "var(--color-primary-600, #0d9488)", flexShrink: 0 }} />,
  loading: (
    <Loader2
      size={18}
      style={{
        color: "var(--color-primary-600, #0d9488)",
        flexShrink: 0,
        animation: "spin 1s linear infinite",
      }}
    />
  ),
};

const BORDER_COLORS: Record<ToastVariant, string> = {
  success: "var(--color-success-500, #22c55e)",
  error: "var(--color-danger-500, #ef4444)",
  warning: "var(--color-warning-500, #f59e0b)",
  info: "var(--color-primary-500, #14b8a6)",
  loading: "var(--color-primary-500, #14b8a6)",
};

function ToastItem({ t, onDismiss }: { t: Toast; onDismiss: (id: string) => void }) {
  const isAssertive = t.variant === "error" || t.variant === "warning";

  return (
    <div
      role={isAssertive ? "alert" : "status"}
      aria-live={isAssertive ? "assertive" : "polite"}
      className={`toast toast-${t.variant}`}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "12px",
        padding: "14px 16px",
        background: "#ffffff",
        color: "var(--color-slate-900, #0f172a)",
        borderRadius: "10px",
        boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 6px -2px rgba(15, 23, 42, 0.05)",
        fontSize: "0.8125rem",
        width: "380px",
        maxWidth: "calc(100vw - 32px)",
        pointerEvents: "all",
        border: "1px solid var(--border-default, #e2e8f0)",
        borderLeft: `4px solid ${BORDER_COLORS[t.variant]}`,
        animation: "toastIn 200ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div style={{ marginTop: "1px" }}>{ICONS[t.variant]}</div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "3px" }}>
        {t.title && (
          <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--color-slate-900, #0f172a)" }}>
            {t.title}
          </span>
        )}
        <span style={{ lineHeight: 1.45, color: "var(--color-slate-700, #334155)" }}>{t.message}</span>

        {t.action && (
          <div style={{ marginTop: "6px" }}>
            <button
              type="button"
              onClick={() => {
                t.action?.onClick();
                onDismiss(t.id);
              }}
              style={{
                background: "var(--color-slate-100, #f1f5f9)",
                border: "1px solid var(--border-default, #cbd5e1)",
                borderRadius: "5px",
                padding: "4px 10px",
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "var(--color-slate-800, #1e293b)",
                cursor: "pointer",
                transition: "background 150ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "var(--color-slate-200, #e2e8f0)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "var(--color-slate-100, #f1f5f9)";
              }}
            >
              {t.action.label}
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(t.id)}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          color: "var(--color-slate-400, #94a3b8)",
          padding: "2px",
          display: "flex",
          alignItems: "center",
          flexShrink: 0,
          borderRadius: "4px",
          transition: "color 150ms ease",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = "var(--color-slate-700, #334155)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = "var(--color-slate-400, #94a3b8)";
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
}

// --- Container -------------------------------------------------------------

function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-label="Notifications"
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        pointerEvents: "none",
      }}
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
