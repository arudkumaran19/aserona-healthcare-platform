import React, { useState } from 'react';
import {
  Smartphone,
  Radio,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import type { ServiceEndpointStatus } from '@/fixtures/supportingDomainFixtures';
import {
  MOCK_SERVICE_ENDPOINTS,
  MOCK_RUNTIME_STATS,
  MOCK_MOBILE_SYNC_STATS,
} from '@/fixtures/supportingDomainFixtures';

export interface IntegrationHealthPanelProps {
  endpoints?: ServiceEndpointStatus[];
  runtimeStats?: {
    uptimeSeconds: number;
    uptimeFormatted: string;
    memoryWorkingSetMb: number;
    databaseConnected: boolean;
    databaseProvider: string;
    latencyP50Ms: number;
    latencyP95Ms: number;
    latencyP99Ms: number;
    httpStatusDistribution: { status2xxPct: number; status4xxPct: number; status5xxPct: number };
    activeWorkflows: number;
    quarantinedBatches: number;
  };
  mobileSync?: {
    lamportClock: number;
    pendingTransactionsCount: number;
    isEdgeOnline: boolean;
    lastSyncUtc: string;
    failedRetriesCount: number;
  };
  onProbeEndpoint?: (endpointId: string) => Promise<void> | void;
  onProbeAll?: () => Promise<void> | void;
  onDrainMobileQueue?: () => Promise<void> | void;
  isLoading?: boolean;
  className?: string;
}

export const IntegrationHealthPanel: React.FC<IntegrationHealthPanelProps> = ({
  endpoints = MOCK_SERVICE_ENDPOINTS,
  runtimeStats = MOCK_RUNTIME_STATS,
  mobileSync = MOCK_MOBILE_SYNC_STATS,
  onProbeEndpoint,
  onProbeAll,
  onDrainMobileQueue,
  isLoading = false,
  className = '',
}) => {
  const [probingId, setProbingId] = useState<string | null>(null);
  const [isProbingAll, setIsProbingAll] = useState(false);
  const [isDrainingQueue, setIsDrainingQueue] = useState(false);

  const handleProbe = async (id: string) => {
    if (!onProbeEndpoint) return;
    setProbingId(id);
    try {
      await onProbeEndpoint(id);
    } finally {
      setProbingId(null);
    }
  };

  const handleProbeAll = async () => {
    if (!onProbeAll) return;
    setIsProbingAll(true);
    try {
      await onProbeAll();
    } finally {
      setIsProbingAll(false);
    }
  };

  const handleDrainMobile = async () => {
    if (!onDrainMobileQueue) return;
    setIsDrainingQueue(true);
    try {
      await onDrainMobileQueue();
    } finally {
      setIsDrainingQueue(false);
    }
  };

  const getStatusBadge = (status: ServiceEndpointStatus['status']) => {
    switch (status) {
      case 'ONLINE':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={11} className="text-emerald-600" />
            ONLINE
          </span>
        );
      case 'DEGRADED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertCircle size={11} className="text-amber-600" />
            DEGRADED
          </span>
        );
      case 'OFFLINE':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
            <XCircle size={11} className="text-rose-600" />
            OFFLINE
          </span>
        );
    }
  };

  return (
    <div
      role="region"
      aria-label="Integration & Platform Health Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 block mb-0.5">
            Microservice Telemetry &amp; Gateway Health
          </span>
          <h3 className="text-base font-semibold text-slate-900">
            Platform Service Connectivity &amp; Edge Sync
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Health diagnostics across Core API, Multi-Agent Runtime, Mobile Lamport Edge, and Clinical Interoperability Gateways.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onProbeAll && (
            <button
              type="button"
              onClick={handleProbeAll}
              disabled={isProbingAll || isLoading}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-semibold shadow-sm flex items-center gap-1.5"
            >
              <RefreshCw size={12} className={isProbingAll ? 'animate-spin' : ''} />
              Run Diagnostics Probe
            </button>
          )}
        </div>
      </div>

      {/* 2. Runtime & Resource Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Process Uptime</span>
          <span className="text-base font-bold text-slate-900 font-mono mt-0.5">
            {runtimeStats.uptimeFormatted}
          </span>
          <span className="text-[10px] text-slate-400">99.98% Service SLA</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Working Set Memory</span>
          <span className="text-base font-bold text-indigo-700 font-mono mt-0.5">
            {runtimeStats.memoryWorkingSetMb.toFixed(1)} MB
          </span>
          <span className="text-[10px] text-slate-400 font-mono">{runtimeStats.databaseProvider}</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">Latency Percentiles</span>
          <div className="flex items-baseline gap-1.5 text-xs font-mono font-bold mt-0.5">
            <span className="text-emerald-700">p50: {runtimeStats.latencyP50Ms}ms</span>
            <span className="text-amber-700">p95: {runtimeStats.latencyP95Ms}ms</span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono">p99: {runtimeStats.latencyP99Ms}ms</span>
        </div>

        <div className="p-3 flex flex-col">
          <span className="text-[10px] font-medium text-slate-500 uppercase">HTTP 2xx Success Rate</span>
          <span className="text-base font-bold text-emerald-700 font-mono mt-0.5">
            {runtimeStats.httpStatusDistribution.status2xxPct}%
          </span>
          <span className="text-[10px] text-slate-400">
            5xx: {runtimeStats.httpStatusDistribution.status5xxPct}%
          </span>
        </div>
      </div>

      {/* 3. Mobile Edge Sync Telemetry Banner */}
      <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap text-xs">
        <div className="flex items-center gap-3">
          <Smartphone size={18} className="text-indigo-600" />
          <div className="flex flex-col">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              Mobile Edge Sync Store
              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {mobileSync.isEdgeOnline ? 'Online' : 'Offline'}
              </span>
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              Lamport Clock: {mobileSync.lamportClock} | Pending Offline Queue:{' '}
              <strong className="text-slate-800">{mobileSync.pendingTransactionsCount} operations</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onDrainMobileQueue && (
            <button
              type="button"
              onClick={handleDrainMobile}
              disabled={isDrainingQueue || mobileSync.pendingTransactionsCount === 0}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-sm"
            >
              {isDrainingQueue ? 'Draining...' : 'Drain Edge Queue'}
            </button>
          )}
        </div>
      </div>

      {/* 4. Service Endpoints Table */}
      <div className="p-4 space-y-3">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
          <Radio size={14} className="text-indigo-600" />
          Monitored Integration Gateways &amp; APIs ({endpoints.length})
        </h4>

        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="p-2.5">Service Name</th>
                <th className="p-2.5">Endpoint &amp; Protocol</th>
                <th className="p-2.5">Port</th>
                <th className="p-2.5">Latency</th>
                <th className="p-2.5">Uptime (24h)</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Diagnostic Probe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {endpoints.map((ep) => (
                <tr key={ep.id} className="hover:bg-slate-50">
                  <td className="p-2.5">
                    <span className="font-semibold text-slate-900 block">{ep.name}</span>
                    {ep.version && <span className="text-[10px] text-slate-500 font-mono">{ep.version}</span>}
                  </td>
                  <td className="p-2.5 font-mono text-[11px] text-slate-700">
                    <span className="text-slate-500 block text-[10px]">{ep.protocol}</span>
                    <span className="truncate max-w-[240px] block">{ep.endpoint}</span>
                  </td>
                  <td className="p-2.5 font-mono text-slate-600 tabular-nums">{ep.port || '—'}</td>
                  <td className="p-2.5 font-mono font-medium text-slate-800 tabular-nums">{ep.latencyMs}ms</td>
                  <td className="p-2.5 font-mono text-slate-600 tabular-nums">{ep.uptimePct.toFixed(2)}%</td>
                  <td className="p-2.5">{getStatusBadge(ep.status)}</td>
                  <td className="p-2.5 text-right">
                    {onProbeEndpoint && (
                      <button
                        type="button"
                        onClick={() => handleProbe(ep.id)}
                        disabled={probingId === ep.id}
                        className="px-2 py-1 text-[11px] font-medium rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        {probingId === ep.id ? 'Probing...' : 'Probe'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default IntegrationHealthPanel;
