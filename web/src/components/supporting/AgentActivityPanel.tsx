import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  Package,
  ShoppingCart,
  Truck,
  Thermometer,
  Activity,
  AlertTriangle,
  Briefcase,
  Pill,
  Leaf,
  Clock,
  RotateCw,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Play,
  Terminal,
  GitBranch,
  Wrench,
  FileCheck2,
  Copy,
  Check,
} from 'lucide-react';
import type {
  ActivityEvent,
  SpecialistAgentExecution,
  SubTaskNode,
  ToolInvocationRecord,
} from '@/fixtures/agentActivityFixtures';
import { MOCK_AGENT_ACTIVITY_SHORTAGE } from '@/fixtures/agentActivityFixtures';

export type WorkflowStatusType =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_APPROVAL'
  | 'APPROVED'
  | 'COMPLETED'
  | 'FAILED'
  | 'REJECTED'
  | 'CANCELLED';

export interface AgentActivityPanelProps {
  workflowId?: string;
  correlationId?: string;
  objective?: string;
  workflowType?: string;
  status?: WorkflowStatusType;
  tenantId?: string;
  facilityName?: string;
  elapsedSeconds?: number;
  progressPct?: number;

  specialists?: SpecialistAgentExecution[];
  subTasks?: SubTaskNode[];
  toolInvocations?: ToolInvocationRecord[];
  activityEvents?: ActivityEvent[];

  factualSummary?: string;
  verifiedFacts?: string[];
  unresolvedExceptions?: string[];
  nextSteps?: string[];
  backendResultJson?: string;

  compact?: boolean;
  defaultTab?: 'stream' | 'dag' | 'tools' | 'raw';
  onRefresh?: () => void;
  onCancelExecution?: () => void;
  className?: string;
}

const SPECIALIST_CONFIG: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string; size?: number }> }
> = {
  DemandAgent: { label: 'Demand Forecasting', icon: TrendingUp },
  InventoryAgent: { label: 'Inventory & FEFO', icon: Package },
  ProcurementAgent: { label: 'Procurement Policy', icon: ShoppingCart },
  RedistributionAgent: { label: 'Redistribution Routing', icon: Truck },
  ColdChainComplianceAgent: { label: 'Cold Chain & MKT', icon: Thermometer },
  EpidemicSurgeAgent: { label: 'Epidemic Surge (SEIR)', icon: Activity },
  RecallContainmentAgent: { label: 'Recall Containment', icon: AlertTriangle },
  SupplierRiskAgent: { label: 'Supplier OTIF Risk', icon: Briefcase },
  FormularyAgent: { label: 'Formulary & NEML', icon: Pill },
  EcoLogisticsAgent: { label: 'Eco-Logistics (GLEC)', icon: Leaf },
};

export const AgentActivityPanel: React.FC<AgentActivityPanelProps> = ({
  workflowId = MOCK_AGENT_ACTIVITY_SHORTAGE.workflowId,
  correlationId = MOCK_AGENT_ACTIVITY_SHORTAGE.correlationId,
  objective = MOCK_AGENT_ACTIVITY_SHORTAGE.objective,
  workflowType = MOCK_AGENT_ACTIVITY_SHORTAGE.workflowType,
  status = MOCK_AGENT_ACTIVITY_SHORTAGE.status,
  tenantId = MOCK_AGENT_ACTIVITY_SHORTAGE.tenantId,
  facilityName = MOCK_AGENT_ACTIVITY_SHORTAGE.facilityName,
  elapsedSeconds = MOCK_AGENT_ACTIVITY_SHORTAGE.elapsedSeconds,
  progressPct = MOCK_AGENT_ACTIVITY_SHORTAGE.progressPct,

  specialists = MOCK_AGENT_ACTIVITY_SHORTAGE.specialists,
  subTasks = MOCK_AGENT_ACTIVITY_SHORTAGE.subTasks,
  toolInvocations = MOCK_AGENT_ACTIVITY_SHORTAGE.toolInvocations,
  activityEvents = MOCK_AGENT_ACTIVITY_SHORTAGE.activityEvents,

  factualSummary = MOCK_AGENT_ACTIVITY_SHORTAGE.factualSummary,
  verifiedFacts = MOCK_AGENT_ACTIVITY_SHORTAGE.verifiedFacts ?? [],
  unresolvedExceptions = MOCK_AGENT_ACTIVITY_SHORTAGE.unresolvedExceptions ?? [],
  nextSteps = MOCK_AGENT_ACTIVITY_SHORTAGE.nextSteps ?? [],
  backendResultJson = MOCK_AGENT_ACTIVITY_SHORTAGE.backendResultJson,

  compact: _compact = false,
  defaultTab = 'stream',
  onRefresh,
  onCancelExecution,
  className = '',
}) => {
  const [activeTab, setActiveTab] = useState<'stream' | 'dag' | 'tools' | 'raw'>(defaultTab);
  const [streamFilter, setStreamFilter] = useState<'ALL' | 'TOOLS' | 'EVIDENCE' | 'CONSTRAINTS' | 'APPROVALS'>('ALL');
  const [copiedJson, setCopiedJson] = useState(false);

  // Format elapsed time (mm:ss)
  const formattedDuration = useMemo(() => {
    const mins = Math.floor(elapsedSeconds / 60);
    const secs = elapsedSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [elapsedSeconds]);

  // Filter activity events
  const filteredEvents = useMemo(() => {
    if (!activityEvents) return [];
    return activityEvents.filter((evt) => {
      if (streamFilter === 'TOOLS') return evt.event_type === 'TOOL_INVOKED' || evt.event_type === 'TOOL_COMPLETED';
      if (streamFilter === 'EVIDENCE') return evt.event_type === 'EVIDENCE_RECORDED';
      if (streamFilter === 'CONSTRAINTS') return evt.event_type === 'CONSTRAINT_CHECKED';
      if (streamFilter === 'APPROVALS') return evt.event_type === 'APPROVAL_REQUESTED';
      return true;
    });
  }, [activityEvents, streamFilter]);

  const handleCopyJson = () => {
    if (backendResultJson) {
      navigator.clipboard.writeText(backendResultJson);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    }
  };

  const getStatusBadge = (s: WorkflowStatusType) => {
    switch (s) {
      case 'COMPLETED':
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={13} className="text-emerald-600" />
            {s}
          </span>
        );
      case 'WAITING_FOR_APPROVAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-amber-50 text-amber-800 border border-amber-200">
            <Clock size={13} className="text-amber-600" />
            AWAITING APPROVAL
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-50 text-blue-800 border border-blue-200">
            <RotateCw size={13} className="animate-spin text-blue-600" />
            RUNNING
          </span>
        );
      case 'FAILED':
      case 'REJECTED':
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-rose-50 text-rose-800 border border-rose-200">
            <XCircle size={13} className="text-rose-600" />
            {s}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-slate-50 text-slate-800 border border-slate-200">
            <Play size={13} className="text-slate-500" />
            {s}
          </span>
        );
    }
  };

  return (
    <div
      role="region"
      aria-label="Agent Activity & LangGraph Orchestration Panel"
      className={`bg-white border border-slate-200 rounded-lg shadow-sm flex flex-col ${className}`}
    >
      {/* 1. Header & Progress Ribbon */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800 rounded">
              {workflowType.replace(/_/g, ' ')}
            </span>
            <span className="text-xs font-mono text-slate-500" title={`Correlation: ${correlationId}`}>
              ID: {workflowId}
            </span>
            {facilityName && (
              <span className="text-xs text-slate-600 font-medium bg-slate-100 px-2 py-0.5 rounded">
                Facility: {facilityName}
              </span>
            )}
          </div>
          <h2 className="text-base font-semibold text-slate-900 leading-snug">{objective}</h2>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Progress:</span>
              <span className="text-xs font-bold text-slate-800 tabular-nums">{progressPct}%</span>
              {getStatusBadge(status)}
            </div>
            <div className="w-36 bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
              <div
                className="bg-indigo-600 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
            <div className="flex items-center gap-1 text-xs text-slate-600 bg-white border border-slate-200 px-2.5 py-1.5 rounded font-mono">
              <Clock size={13} className="text-slate-400" />
              <span>{formattedDuration}</span>
            </div>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                title="Refresh Orchestration State"
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded border border-slate-200"
              >
                <RotateCw size={14} />
              </button>
            )}
            {onCancelExecution && status === 'IN_PROGRESS' && (
              <button
                type="button"
                onClick={onCancelExecution}
                className="text-xs text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2.5 py-1.5 rounded font-medium"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Specialist Swarm Ribbon (10 Agents) */}
      <div className="px-4 py-3 border-b border-slate-200 bg-white">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Specialist Agents Participating ({specialists.length})
          </span>
          <span className="text-xs text-slate-400 font-mono">Tenant: {tenantId}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {specialists.map((agent) => {
            const config = SPECIALIST_CONFIG[agent.agentName] || {
              label: agent.agentName,
              icon: Terminal,
            };
            const Icon = config.icon;

            const isDone = agent.status === 'COMPLETED';
            const isRunning = agent.status === 'RUNNING';
            const isFailed = agent.status === 'FAILED';

            return (
              <div
                key={agent.agentName}
                className={`p-2 rounded border text-left flex flex-col gap-1 transition-colors ${
                  isRunning
                    ? 'border-blue-400 bg-blue-50/40 ring-1 ring-blue-300'
                    : isDone
                    ? 'border-slate-200 bg-slate-50/40'
                    : isFailed
                    ? 'border-rose-300 bg-rose-50/30'
                    : 'border-slate-100 bg-white opacity-60'
                }`}
                title={agent.summary || agent.roleTitle}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <Icon size={14} className={isRunning ? 'text-blue-600 animate-pulse' : 'text-slate-600'} />
                    <span className="text-xs font-semibold text-slate-800 truncate">{agent.agentName}</span>
                  </div>
                  {isDone && <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />}
                  {isRunning && <RotateCw size={12} className="text-blue-600 animate-spin shrink-0" />}
                  {isFailed && <AlertCircle size={12} className="text-rose-600 shrink-0" />}
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 tabular-nums">
                  <span>{agent.toolCallCount} tools</span>
                  {agent.latencyMs && <span>{agent.latencyMs}ms</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Tab Navigation */}
      <div className="border-b border-slate-200 bg-slate-50/50 px-4">
        <nav role="tablist" aria-label="Agent Activity Sections" className="flex gap-4">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stream'}
            onClick={() => setActiveTab('stream')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'stream'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity size={14} />
            Live Activity Stream ({activityEvents.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dag'}
            onClick={() => setActiveTab('dag')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'dag'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitBranch size={14} />
            SubTask DAG Plan ({subTasks.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'tools'}
            onClick={() => setActiveTab('tools')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'tools'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench size={14} />
            Tool Invocations ({toolInvocations.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'raw'}
            onClick={() => setActiveTab('raw')}
            className={`py-2.5 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-colors ${
              activeTab === 'raw'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck2 size={14} />
            Execution Audit & Output
          </button>
        </nav>
      </div>

      {/* 4. Tab Content */}
      <div className="p-4 flex-1 overflow-auto min-h-[300px]">
        {/* Tab 1: Live Activity Stream */}
        {activeTab === 'stream' && (
          <div role="tabpanel" aria-label="Live Activity Stream" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-500">Filter Event Stream:</span>
              <div className="flex items-center gap-1">
                {(['ALL', 'TOOLS', 'EVIDENCE', 'CONSTRAINTS', 'APPROVALS'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStreamFilter(cat)}
                    className={`px-2.5 py-1 text-xs rounded font-medium transition-colors ${
                      streamFilter === cat
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">No activity stream events matching filter.</div>
            ) : (
              <div className="space-y-2 border-l-2 border-slate-200 pl-3 ml-2">
                {filteredEvents.map((evt) => (
                  <div
                    key={evt.event_id}
                    className="relative bg-slate-50 hover:bg-slate-100/70 p-2.5 rounded border border-slate-200 text-xs flex flex-col gap-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-slate-200 text-slate-700">
                          {evt.agent_name}
                        </span>
                        <span className="font-semibold text-slate-800">{evt.event_type}</span>
                        {evt.status === 'PASSED' && (
                          <span className="px-1 text-[10px] font-bold rounded bg-emerald-100 text-emerald-800">
                            PASSED
                          </span>
                        )}
                        {evt.status === 'VIOLATED' && (
                          <span className="px-1 text-[10px] font-bold rounded bg-rose-100 text-rose-800">VIOLATED</span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {new Date(evt.timestamp_utc * 1000).toLocaleTimeString()}
                      </span>
                    </div>

                    <p className="text-slate-700 leading-relaxed">{evt.message}</p>

                    {evt.tool_summary && (
                      <div className="mt-1 bg-white p-1.5 rounded border border-slate-200 font-mono text-[11px] text-slate-600 truncate">
                        {evt.tool_summary}
                      </div>
                    )}

                    {evt.evidence_refs && evt.evidence_refs.length > 0 && (
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500">
                        <span>Refs:</span>
                        {evt.evidence_refs.map((ref) => (
                          <span key={ref} className="font-mono bg-slate-200/80 px-1 rounded text-slate-700">
                            {ref}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: SubTask DAG Plan */}
        {activeTab === 'dag' && (
          <div role="tabpanel" aria-label="SubTask DAG Plan" className="flex flex-col gap-3">
            <p className="text-xs text-slate-500">
              LangGraph Directed Acyclic Graph (DAG) task plan with resolved dependencies and execution states.
            </p>

            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">SubTask ID</th>
                    <th className="p-2.5">Objective</th>
                    <th className="p-2.5">Assigned Agent</th>
                    <th className="p-2.5">Dependencies</th>
                    <th className="p-2.5">Priority</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subTasks.map((task) => (
                    <tr key={task.subTaskId} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-slate-600 font-medium">{task.subTaskId}</td>
                      <td className="p-2.5 text-slate-800">{task.objective}</td>
                      <td className="p-2.5 font-medium text-slate-700">{task.assignedAgent}</td>
                      <td className="p-2.5 text-slate-500 font-mono">
                        {task.dependencies.length > 0 ? task.dependencies.join(', ') : 'None (Root)'}
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            task.priority === 'CRITICAL' || task.priority === 'EMERGENCY'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="p-2.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            task.status === 'COMPLETED'
                              ? 'text-emerald-700'
                              : task.status === 'IN_PROGRESS'
                              ? 'text-blue-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {task.status === 'COMPLETED' && <CheckCircle2 size={12} />}
                          {task.status === 'IN_PROGRESS' && <RotateCw size={12} className="animate-spin" />}
                          {task.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Tool & Skill Invocations */}
        {activeTab === 'tools' && (
          <div role="tabpanel" aria-label="Tool & Skill Invocations" className="flex flex-col gap-3">
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Timestamp</th>
                    <th className="p-2.5">Tool Name</th>
                    <th className="p-2.5">Specialist Agent</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Parameters Snippet</th>
                    <th className="p-2.5 text-right">Latency</th>
                    <th className="p-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {toolInvocations.map((tool) => (
                    <tr key={tool.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-slate-500 text-[11px] whitespace-nowrap">
                        {tool.timestampUtc.substring(11, 19)}
                      </td>
                      <td className="p-2.5 font-mono font-medium text-slate-900">{tool.toolName}</td>
                      <td className="p-2.5 text-slate-700">{tool.agentName}</td>
                      <td className="p-2.5">
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {tool.category}
                        </span>
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-slate-600 max-w-[240px] truncate" title={tool.parameterSnippet}>
                        {tool.parameterSnippet || '—'}
                      </td>
                      <td className="p-2.5 text-right font-mono text-slate-600 tabular-nums">{tool.latencyMs}ms</td>
                      <td className="p-2.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 size={12} />
                          {tool.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Execution Audit & Verified Facts */}
        {activeTab === 'raw' && (
          <div role="tabpanel" aria-label="Execution Audit & Output" className="flex flex-col gap-4">
            {factualSummary && (
              <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded">
                <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wider mb-1">
                  Synthesized Operational Finding
                </h3>
                <p className="text-xs text-indigo-950 leading-relaxed">{factualSummary}</p>
              </div>
            )}

            {(verifiedFacts || []).length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Verified Ground-Truth Facts ({(verifiedFacts || []).length})
                </h3>
                <ul className="space-y-1.5">
                  {(verifiedFacts || []).map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-800">
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(unresolvedExceptions || []).length > 0 && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded">
                <h3 className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-1">Unresolved Exceptions</h3>
                <ul className="space-y-1">
                  {(unresolvedExceptions || []).map((ex, idx) => (
                    <li key={idx} className="text-xs text-rose-900 flex items-center gap-1.5">
                      <AlertCircle size={13} className="text-rose-600 shrink-0" />
                      <span>{ex}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(nextSteps || []).length > 0 && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Recommended Operational Next Steps ({(nextSteps || []).length})
                </h3>
                <ol className="space-y-1 list-decimal pl-4 text-xs text-slate-700">
                  {(nextSteps || []).map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {backendResultJson && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Backend Execution JSON Result
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded"
                  >
                    {copiedJson ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    {copiedJson ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="p-3 bg-slate-900 text-slate-100 rounded text-[11px] font-mono overflow-x-auto max-h-64 leading-tight">
                  {backendResultJson}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AgentActivityPanel;
