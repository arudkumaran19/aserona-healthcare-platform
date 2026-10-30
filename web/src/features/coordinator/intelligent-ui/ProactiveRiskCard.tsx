import React, { useState } from 'react';
import { ShieldAlert, AlertTriangle, AlertOctagon, CheckCircle2, ChevronRight, Activity, ArrowRight } from 'lucide-react';
import { apiRequest } from '@/services/apiClient';

export interface ProactiveRecommendationData {
  id?: string;
  recommendedActionType: string;
  explanation: string;
  potentialImpact: string;
  requiredRole: string;
  status: string;
}

export interface ProactiveRiskData {
  id: string;
  facilityName: string;
  riskCategory: 'InventoryRisk' | 'ExpiryRisk' | 'ProcurementRisk' | 'ColdChainRisk' | 'DeliveryRisk' | 'FacilityRisk';
  severity: 'Critical' | 'High' | 'Moderate' | 'Low' | 'Informational';
  status: string;
  title: string;
  evidence: string;
  detectionMethod: string;
  confidenceScore: number;
  recommendedAction?: string;
  detectedAtUtc?: string;
  recommendations?: ProactiveRecommendationData[];
}

export const ProactiveRiskCard: React.FC<{ data?: ProactiveRiskData } & Partial<ProactiveRiskData>> = (props) => {
  const d = props.data || props;
  const [status, setStatus] = useState(d.status || 'Detected');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const severityStyles = {
    Critical: 'border-rose-500/50 bg-rose-500/10 text-rose-400',
    High: 'border-amber-500/50 bg-amber-500/10 text-amber-400',
    Moderate: 'border-yellow-500/50 bg-yellow-500/10 text-yellow-400',
    Low: 'border-blue-500/50 bg-blue-500/10 text-blue-400',
    Informational: 'border-slate-500/50 bg-slate-500/10 text-slate-400',
  };

  const handleUpdateStatus = async (newStatus: string) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      if (d.id) {
        await apiRequest(`/api/proactive/risks/${d.id}/status`, {
          method: 'POST',
          body: JSON.stringify({ status: newStatus, resolutionNotes: 'Updated via ProactiveRiskCard action.' }),
        });
      }
      setStatus(newStatus);
      setFeedback(`Status updated to ${newStatus}`);
    } catch (err: any) {
      setFeedback(err.message || 'Failed to update status');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`my-3 rounded-xl border p-5 shadow-sm bg-card ${severityStyles[d.severity || 'Moderate']?.split(' ')[0] || 'border-border'}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          {d.severity === 'Critical' ? (
            <AlertOctagon className="h-5 w-5 text-rose-500" />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-500" />
          )}
          <div>
            <h3 className="font-semibold text-foreground text-sm">{d.title || 'Operational Risk Finding'}</h3>
            <p className="text-xs text-muted-foreground">{d.facilityName || 'Facility Scoped'} • {d.riskCategory}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${severityStyles[d.severity || 'Moderate']}`}>
            {d.severity}
          </span>
          <span className="text-xs bg-muted px-2 py-0.5 rounded text-muted-foreground font-mono">
            {status}
          </span>
        </div>
      </div>

      {/* Evidence & Details */}
      <div className="my-3 space-y-2 text-xs">
        <p className="text-foreground leading-relaxed bg-muted/30 p-2.5 rounded-lg border border-border/30">
          <span className="font-semibold text-primary">Evidence: </span>
          {d.evidence}
        </p>
        <div className="flex items-center justify-between text-muted-foreground text-[11px]">
          <span>Method: <strong className="text-foreground">{d.detectionMethod}</strong></span>
          <span>Confidence: <strong className="text-foreground">{Math.round((d.confidenceScore || 0.95) * 100)}%</strong></span>
        </div>
      </div>

      {/* Recommended Action */}
      {d.recommendedAction && (
        <div className="p-3 rounded-lg bg-teal-500/10 border border-teal-500/20 text-xs text-teal-800 dark:text-teal-300">
          <div className="font-semibold flex items-center gap-1.5 mb-1">
            <Activity className="h-4 w-4 text-teal-600" />
            <span>Recommended Proactive Intervention</span>
          </div>
          <p>{d.recommendedAction}</p>
        </div>
      )}

      {/* Feedback Message */}
      {feedback && (
        <p className="mt-2 text-xs text-primary font-medium">{feedback}</p>
      )}

      {/* Action Buttons */}
      {status !== 'Resolved' && status !== 'Dismissed' && (
        <div className="mt-4 flex items-center justify-end gap-2 pt-2 border-t border-border/40">
          <button
            onClick={() => handleUpdateStatus('Dismissed')}
            disabled={submitting}
            className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition"
          >
            Dismiss
          </button>
          <button
            onClick={() => handleUpdateStatus('Accepted')}
            disabled={submitting}
            className="px-3 py-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90 rounded-md font-medium inline-flex items-center gap-1 transition"
          >
            <span>Accept Recommendation</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

