import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Clock,
  Package,
} from 'lucide-react';

interface MetricProps {
  label: string;
  value: string | number;
  unit?: string;
  status?: 'normal' | 'warning' | 'critical' | 'success' | 'info';
  icon?: string;
  trend?: string;
}

export const MetricPrimitive: React.FC<MetricProps> = ({
  label,
  value,
  unit,
  status = 'normal',
  icon,
  trend,
}) => {
  const statusStyles = {
    normal: 'border-slate-200 bg-white text-slate-900',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    critical: 'border-rose-200 bg-rose-50 text-rose-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    info: 'border-blue-200 bg-blue-50 text-blue-900',
  }[status] || 'border-slate-200 bg-white text-slate-900';

  const renderIcon = () => {
    switch (icon) {
      case 'AlertTriangle': return <AlertTriangle size={18} className="text-amber-600" />;
      case 'ShieldCheck': return <ShieldCheck size={18} className="text-emerald-600" />;
      case 'ShieldAlert': return <ShieldAlert size={18} className="text-rose-600" />;
      case 'TrendingUp': return <TrendingUp size={18} className="text-blue-600" />;
      case 'Clock': return <Clock size={18} className="text-slate-500" />;
      default: return <Package size={18} className="text-slate-500" />;
    }
  };

  return (
    <div className={`p-4 rounded-lg border shadow-xs transition-all ${statusStyles}`}>
      <div className="flex items-center justify-between text-xs font-medium opacity-80">
        <span>{label}</span>
        {icon && renderIcon()}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-bold tracking-tight">{value}</span>
        {unit && <span className="text-xs font-medium opacity-70">{unit}</span>}
      </div>
      {trend && (
        <div className="mt-1 text-[11px] font-medium opacity-80 flex items-center gap-1">
          {trend}
        </div>
      )}
    </div>
  );
};

