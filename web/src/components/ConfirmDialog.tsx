/**
 * SHARED REACT DESIGN SYSTEM - primary owner: Aserona Core Platform.
 * Upgraded in Milestone 4: WCAG 2.2 AA compliant focus trapping, Escape key listener,
 * unique accessibility IDs, and focus restoration.
 */
import React, { useEffect, useRef, useId, type ReactNode } from 'react';

export interface ConfirmDialogProps {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isDanger?: boolean;
  variant?: 'danger' | 'warning' | 'primary';
  busy?: boolean;
  isLoading?: boolean;
  isOpen?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  isDanger = false,
  variant,
  busy = false,
  isLoading = false,
  isOpen = true,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const messageId = useId();

  const isBusy = busy || isLoading;
  const isDestructive = destructive || isDanger || variant === 'danger';

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement;
      document.body.style.overflow = 'hidden';

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable && focusable.length > 0) {
        focusable[0].focus();
      }

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !isBusy) {
          e.preventDefault();
          onCancel();
          return;
        }
        if (e.key === 'Tab') {
          const elements = dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (!elements || elements.length === 0) return;
          const first = elements[0];
          const last = elements[elements.length - 1];

          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleKeyDown);
        previousFocusRef.current?.focus();
      };
    }
  }, [isOpen, onCancel, isBusy]);

  if (isOpen === false) {
    return null;
  }

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onCancel}>
      <div
        ref={dialogRef}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={message ? messageId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id={titleId} className="dialog__title">
          {title}
        </h3>
        {message && (
          <p id={messageId} className="dialog__message">
            {message}
          </p>
        )}
        {children}
        <div className="dialog__actions">
          <button
            type="button"
            className="focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
            onClick={onCancel}
            disabled={isBusy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`${isDestructive ? 'button--destructive' : ''} focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none`}
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
