import React, { useState, useEffect } from 'react';
import type { DynamicCanvasDSL, CanvasNode } from './dynamicCanvasTypes';
import { MetricPrimitive } from './MetricPrimitive';
import { SliderControl } from './SliderControl';
import { TablePrimitive } from './TablePrimitive';
import { ActionGatePrimitive } from './ActionGatePrimitive';
import { Sparkles, Layers } from 'lucide-react';

interface DynamicOperationalCanvasProps {
  dsl: DynamicCanvasDSL | string;
  onStateChangeDispatch?: (property: string, value: unknown) => void;
  onStateChange?: (property: string, value: unknown) => void;
  onActionExecute?: (actionId: string, payload: Record<string, unknown>) => void;
  onActionGateSubmit?: (actionId: string, payload: Record<string, unknown>) => void;
}

export const DynamicOperationalCanvas: React.FC<DynamicOperationalCanvasProps> = ({
  dsl,
  onStateChangeDispatch,
  onStateChange,
  onActionExecute,
  onActionGateSubmit,
}) => {
  // Safely parse if string is provided
  const parsedDsl: DynamicCanvasDSL | null = React.useMemo(() => {
    if (typeof dsl === 'object' && dsl !== null) return dsl;
    if (typeof dsl === 'string') {
      try {
        return JSON.parse(dsl);
      } catch {
        return null; // Progressive streaming or invalid JSON fallback
      }
    }
    return null;
  }, [dsl]);

  const [localState, setLocalState] = useState<Record<string, unknown>>(() => parsedDsl?.localState || {});

  useEffect(() => {
    if (parsedDsl?.localState) {
      setLocalState((prev) => ({ ...parsedDsl.localState, ...prev }));
    }
  }, [parsedDsl?.canvasId, parsedDsl?.localState]);

  if (!parsedDsl || !parsedDsl.root) {
    return (
      <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-400 flex items-center justify-center gap-2">
        <Sparkles size={14} className="animate-spin text-blue-500" />
        Streaming dynamic operational canvas...
      </div>
    );
  }

  const handleStateChange = (property: string, value: unknown, dispatchType?: string) => {
    setLocalState((prev) => ({ ...prev, [property]: value }));
    onStateChange?.(property, value);
    if (dispatchType === 'RECALCULATE_PLAN') {
      onStateChangeDispatch?.(property, value);
    }
  };

interface NodeProps {
  direction?: string;
  orientation?: string;
  gap?: number;
  columns?: number | Array<{ key: string; label: string; sortable?: boolean }>;
  title?: string;
  label?: string;
  value?: string | number;
  unit?: string;
  status?: 'normal' | 'warning' | 'critical' | 'success' | 'info';
  variant?: string;
  icon?: string;
  trend?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  impactFormula?: string;
  rows?: Record<string, unknown>[];
  actions?: Array<{ actionId: string; label: string; variant?: "primary" | "secondary" | "danger" | "outline"; requiresDualSignature?: boolean }>;
  required_role?: string;
  requiredRole?: string;
  explanation?: string;
  description?: string;
  confirmPhrase?: string;
  submitLabel?: string;
  id?: string;
}

  const renderNode = (node: CanvasNode): React.ReactNode => {
    if (!node) return null;
    const props = { ...(node.props || {}) } as NodeProps;
    const nodeType = (node.type || '').toString().toLowerCase();

    switch (nodeType) {
      case 'stack': {
        const isHorizontal = props.direction === 'HORIZONTAL' || props.orientation === 'horizontal';
        const gap = props.gap || 16;
        return (
          <div
            key={node.id}
            className={`flex ${isHorizontal ? 'flex-row' : 'flex-col'}`}
            style={{ gap: `${gap}px` }}
          >
            {node.children?.map(renderNode)}
          </div>
        );
      }

      case 'grid': {
        const cols = props.columns || 2;
        const colClasses = {
          1: 'grid-cols-1',
          2: 'grid-cols-1 sm:grid-cols-2',
          3: 'grid-cols-1 sm:grid-cols-3',
          4: 'grid-cols-2 sm:grid-cols-4',
        }[cols as 1 | 2 | 3 | 4] || 'grid-cols-1 sm:grid-cols-2';

        return (
          <div key={node.id} className={`grid ${colClasses} gap-4`}>
            {node.children?.map(renderNode)}
          </div>
        );
      }

      case 'card':
        return (
          <div key={node.id} className="p-4 border border-slate-200 rounded-lg bg-white shadow-xs">
            {props.title && <h4 className="font-semibold text-xs text-slate-800 mb-2">{props.title}</h4>}
            {node.children?.map(renderNode)}
          </div>
        );

      case 'metric': {
        const status = props.status || (props.variant === 'danger' ? 'critical' : props.variant === 'warning' ? 'warning' : 'normal');
        return (
          <MetricPrimitive
            key={node.id}
            label={props.label || ''}
            value={props.value ?? ''}
            unit={props.unit}
            status={status}
            icon={props.icon}
            trend={props.trend}
          />
        );
      }

      case 'slider': {
        const bindProp = node.stateBinding?.bindProperty || node.id;
        const currentVal = bindProp && localState[bindProp] !== undefined
          ? Number(localState[bindProp])
          : Number(props.value ?? props.min ?? 0);

        return (
          <SliderControl
            key={node.id}
            label={props.label || ''}
            value={currentVal}
            min={Number(props.min || 0)}
            max={Number(props.max || 100)}
            step={Number(props.step || 1)}
            unit={props.unit}
            impactFormula={props.impactFormula}
            onChange={(val) => {
              handleStateChange(bindProp, val, node.stateBinding?.onChangeDispatch || 'RECALCULATE_PLAN');
            }}
          />
        );
      }

      case 'table':
        return (
          <TablePrimitive
            key={node.id}
            title={props.title}
            columns={Array.isArray(props.columns) ? props.columns : []}
            rows={props.rows || []}
          />
        );

      case 'actiongate':
      case 'action_gate': {
        const actions = props.actions && Array.isArray(props.actions) && props.actions.length > 0
          ? props.actions
          : [
              {
                actionId: props.id || node.id,
                label: props.submitLabel || 'Execute Action',
                variant: 'primary' as const,
                requiresDualSignature: Boolean(props.requiredRole || props.confirmPhrase),
              },
            ];

        return (
          <ActionGatePrimitive
            key={node.id}
            requiredRole={props.required_role || props.requiredRole || 'FacilityManager'}
            explanation={props.explanation || props.description}
            actions={actions}
            localState={localState}
            onExecuteAction={(actId, payload) => {
              onActionExecute?.(actId, payload);
              onActionGateSubmit?.(actId, payload);
            }}
          />
        );
      }

      default:
        return (
          <div key={node.id} className="p-2 border border-slate-200 rounded text-xs text-slate-500">
            Unsupported node type: {node.type}
          </div>
        );
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden my-3">
      {/* Canvas Header */}
      <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-sm text-slate-900 tracking-tight">{parsedDsl.title}</h3>
            <span className="text-[10px] font-mono font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Layers size={10} /> Dynamic Canvas
            </span>
          </div>
          {parsedDsl.subtitle && (
            <p className="text-xs text-slate-500 mt-0.5">{parsedDsl.subtitle}</p>
          )}
        </div>
      </div>

      {/* Canvas Body */}
      <div className="p-5">{renderNode(parsedDsl.root)}</div>
    </div>
  );
};
