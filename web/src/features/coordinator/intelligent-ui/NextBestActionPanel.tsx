import React from 'react';
import { Sparkles, ArrowRight, CheckCircle2, Clock, ShieldCheck, Zap } from 'lucide-react';

export interface NextBestActionItem {
  actionId: string;
  title: string;
  category: string;
  urgency: 'Immediate' | 'Urgent' | 'Routine';
  actionType: string;
  description: string;
  requiredRole: string;
  targetUrl: string;
  priorityScore: number;
}

export interface NextBestActionPanelProps {
  data?: {
    actions: NextBestActionItem[];
    lastEvaluated?: string;
  };
  actions?: NextBestActionItem[];
  onActionClick?: (action: NextBestActionItem) => void;
}

export const NextBestActionPanel: React.FC<NextBestActionPanelProps> = (props) => {
  const actions = props.data?.actions || props.actions || [];
  const onActionClick = props.onActionClick;

  const urgencyStyles = {
    Immediate: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    Urgent: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
    Routine: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  };

  return (
    <div className="my-3 rounded-xl border border-border bg-card p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
            <Zap className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Intelligent Next-Best Actions</h3>
            <p className="text-xs text-muted-foreground">Prioritized for your active role & hospital context</p>
          </div>
        </div>
        <span className="text-[11px] bg-muted px-2 py-0.5 rounded text-muted-foreground font-mono">
          {actions.length} Recommended
        </span>
      </div>

      <div className="space-y-2.5">
        {actions.map((act) => (
          <div
            key={act.actionId}
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${urgencyStyles[act.urgency] || urgencyStyles.Routine}`}>
                  {act.urgency}
                </span>
                <span className="text-xs font-semibold text-foreground">{act.title}</span>
                <span className="text-[10px] text-muted-foreground font-mono">[{act.category}]</span>
              </div>
              <p className="text-xs text-muted-foreground">{act.description}</p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <span className="text-[10px] text-muted-foreground bg-muted px-2 py-1 rounded">
                Role: {act.requiredRole}
              </span>
              <button
                onClick={() => onActionClick ? onActionClick(act) : (window.location.href = act.targetUrl)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition"
              >
                <span>Execute</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

