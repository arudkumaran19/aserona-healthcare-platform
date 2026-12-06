import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Copy, Check, Home } from 'lucide-react';

export interface BreadcrumbCrumb {
  label: string;
  to?: string;
  isCurrent?: boolean;
  copyableValue?: string;
  badge?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbCrumb[];
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleCopy = async (value: string, index: number) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Ignore clipboard write errors gracefully
    }
  };

  return (
    <nav
      aria-label="Breadcrumb navigation"
      className={`flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-4 ${className}`}
    >
      <Link
        to="/"
        className="inline-flex items-center gap-1 hover:text-teal-700 dark:hover:text-teal-300 transition-colors py-0.5 px-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
        title="Overview Dashboard"
      >
        <Home className="w-3.5 h-3.5" />
        <span className="sr-only">Home</span>
      </Link>

      {items.map((item, idx) => {
        const isLast = idx === items.length - 1 || item.isCurrent;

        return (
          <React.Fragment key={idx}>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 shrink-0" />
            <div className="inline-flex items-center gap-1.5">
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="hover:text-teal-700 dark:hover:text-teal-300 font-medium transition-colors py-0.5 px-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className={`font-semibold ${
                    isLast
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}

              {item.badge && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {item.badge}
                </span>
              )}

              {item.copyableValue && (
                <button
                  type="button"
                  onClick={() => handleCopy(item.copyableValue!, idx)}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors"
                  title={`Copy ${item.label} identifier: ${item.copyableValue}`}
                  aria-label={`Copy ${item.label} identifier`}
                >
                  <span>{item.copyableValue}</span>
                  {copiedIndex === idx ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-400 hover:text-slate-600" />
                  )}
                </button>
              )}
            </div>
          </React.Fragment>
        );
      })}
    </nav>
  );
};

