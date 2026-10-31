import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Wrench,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
  ShieldCheck,
  PackageSearch,
  TrendingUp,
  Truck,
  ShoppingCart,
} from 'lucide-react';

export interface ToolCallItem {
  id?: string;
  name?: string;
  toolName?: string;
  latencyMs?: number;
  durationMs?: number;
  argsSnippet?: string;
  snippet?: string;
  status?: 'SUCCESS' | 'RESTRICTED' | 'DIFF_STAGED' | 'FAILED' | 'success' | 'error' | 'running';
  skillName?: string;
}

export interface SkillCallItem {
  id?: string;
  skillName: string;
  domain?: string;
  algorithm?: string;
  latencyMs?: number;
}

export interface SubagentTraceItem {
  subagentId?: string;
  agentRole?: string;
  role?: string;
  specialistTitle?: string;
  latencyMs?: number;
  durationMs?: number;
  status?: string;
  model?: string;
  toolCalls?: ToolCallItem[];
  skillCalls?: SkillCallItem[];
}

export interface ExecutionStepsTraceProps {
  subagents?: SubagentTraceItem[];
  compact?: boolean;
}

export const ExecutionStepsTrace: React.FC<ExecutionStepsTraceProps> = ({
  subagents,
  compact = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(!compact);

  if (!subagents || subagents.length === 0) return null;

  const totalTools = subagents.reduce((acc, s) => acc + (s.toolCalls?.length || 0), 0);
  const totalSkills = subagents.reduce((acc, s) => acc + (s.skillCalls?.length || 0), 0);
  const totalDuration = subagents.reduce((acc, s) => acc + (s.latencyMs || s.durationMs || 0), 0);

  const getAgentIcon = (role?: string) => {
    const lower = (role || '').toLowerCase();
    if (lower.includes('inventory')) return <PackageSearch size={14} className="text-emerald-600" />;
    if (lower.includes('demand')) return <TrendingUp size={14} className="text-blue-600" />;
    if (lower.includes('redistrib') || lower.includes('logistics')) return <Truck size={14} className="text-amber-600" />;
    if (lower.includes('procure')) return <ShoppingCart size={14} className="text-purple-600" />;
    if (lower.includes('compliance') || lower.includes('trace') || lower.includes('safety')) return <ShieldCheck size={14} className="text-emerald-700" />;
    return <Cpu size={14} className="text-slate-600" />;
  };

  const getStatusBadge = (status?: string) => {
    const s = (status || '').toUpperCase();
    switch (s) {
      case 'SUCCESS':
      case 'DONE':
      case 'COMPLETED':
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">SUCCESS</span>;
      case 'DIFF_STAGED':
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">DIFF_STAGED</span>;
      case 'RESTRICTED':
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">RESTRICTED</span>;
      case 'FAILED':
      case 'ERROR':
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold">FAILED</span>;
      case 'RUNNING':
      case 'ACTIVE':
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold animate-pulse">RUNNING</span>;
      default:
        return <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">{s || 'OK'}</span>;
    }
  };

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs my-2 text-xs">
      {/* Header bar / Toggle */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 transition-colors text-slate-700 font-medium cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Layers size={14} className="text-blue-600" />
          <span>Operational Execution Steps</span>
          <span className="text-[10px] text-slate-400 font-mono">
            ({subagents.length} subagents &bull; {totalTools} tools &bull; {totalSkills} skills)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
            <Clock size={11} /> {totalDuration}ms
          </span>
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {/* Accordion Content */}
      {isExpanded && (
        <div className="p-3 space-y-3 divide-y divide-slate-100">
          {subagents.map((agent, aIdx) => {
            const roleName = agent.agentRole || agent.role || agent.specialistTitle || `Specialist-${aIdx + 1}`;
            const duration = agent.latencyMs || agent.durationMs || 0;
            return (
              <div key={agent.subagentId || aIdx} className={aIdx > 0 ? 'pt-3' : ''}>
                {/* Agent Header */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    {getAgentIcon(roleName)}
                    <span className="font-semibold text-slate-900">{roleName}</span>
                    {agent.model && (
                      <span className="text-[9px] font-mono text-slate-400 bg-slate-100 px-1 rounded">
                        {agent.model}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-slate-500">{duration}ms</span>
                    {getStatusBadge(agent.status)}
                  </div>
                </div>

                {/* Sub-steps: Tool Calls & Skills */}
                <div className="pl-5 space-y-1 mt-1 border-l-2 border-slate-100 ml-1.5">
                  {/* Tool Calls */}
                  {agent.toolCalls?.map((tool, tIdx) => {
                    const toolName = tool.name || tool.toolName || `tool-${tIdx}`;
                    const toolDuration = tool.latencyMs || tool.durationMs || 0;
                    const snippet = tool.argsSnippet || tool.snippet;
                    return (
                      <div
                        key={tool.id || tIdx}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-1.5 rounded bg-slate-50/70 border border-slate-200/60 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          <Wrench size={11} className="text-slate-500 shrink-0" />
                          <span className="font-mono text-slate-800 font-medium truncate">{toolName}</span>
                          {snippet && (
                            <span className="font-mono text-[10px] text-slate-400 truncate max-w-[200px]" title={snippet}>
                              {snippet}
                            </span>
                          )}
                          {tool.skillName && (
                            <span className="text-[9px] font-mono text-blue-600 bg-blue-50 px-1 py-0.2 rounded border border-blue-200">
                              skill: {tool.skillName}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 mt-0.5 sm:mt-0">
                          <span className="text-[10px] font-mono text-slate-400">{toolDuration}ms</span>
                          {getStatusBadge(tool.status)}
                        </div>
                      </div>
                    );
                  })}

                  {/* Algorithmic Skill Calls */}
                  {agent.skillCalls?.map((skill, sIdx) => (
                    <div
                      key={skill.id || sIdx}
                      className="flex items-center justify-between p-1.5 rounded bg-purple-50/40 border border-purple-200/50 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5">
                        <Sparkles size={11} className="text-purple-600 shrink-0" />
                        <span className="font-medium text-purple-900">{skill.skillName}</span>
                        <span className="text-[10px] text-purple-600 font-mono">({skill.algorithm})</span>
                      </div>
                      {skill.latencyMs !== undefined && (
                        <span className="text-[10px] font-mono text-purple-500">{skill.latencyMs}ms</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
