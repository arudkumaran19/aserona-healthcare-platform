import React from 'react';
import { Clock, ShieldAlert, CheckCircle2, AlertTriangle, Calendar } from 'lucide-react';

export interface AlertTimelineEntry {
  id: string;
  timestamp: string;
  category: string;
  title: string;
  severity: string;
  status: string;
  facilityName?: string;
}

export interface OperationalAlertTimelineProps {
  data?: {
    alerts: AlertTimelineEntry[];
    sweepInterval?: string;
  };
  alerts?: AlertTimelineEntry[];
}

export const OperationalAlertTimeline: React.FC<OperationalAlertTimelineProps> = (props) => {
  const alerts = props.data?.alerts || props.alerts || [];

  return (
    <div className="my-3 rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Autonomous Operational Alert Timeline</h3>
        </div>
        <span className="text-[11px] text-muted-foreground">
          Autonomous sweeps active
        </span>
      </div>

      <div className="relative pl-6 border-l-2 border-border/60 space-y-4">
        {alerts.map((al) => (
          <div key={al.id} className="relative group">
            {/* Timeline dot */}
            <div className={`absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-background ${
              al.severity === 'Critical' ? 'bg-rose-500' : al.severity === 'High' ? 'bg-amber-500' : 'bg-primary'
            }`} />

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">{al.title}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  al.severity === 'Critical' ? 'bg-rose-500/10 text-rose-500' : 'bg-amber-500/10 text-amber-500'
                }`}>
                  {al.severity}
                </span>
                <span className="text-[10px] text-muted-foreground ml-auto">
                  {al.timestamp}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {al.facilityName ? `${al.facilityName} • ` : ''}Category: {al.category} • Status: {al.status}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

