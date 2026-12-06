export type ComponentType =
  | "Stack"
  | "Grid"
  | "Card"
  | "Metric"
  | "Table"
  | "Badge"
  | "Banner"
  | "Slider"
  | "Stepper"
  | "Toggle"
  | "RouteMap"
  | "ActionGate";

export interface StateBinding {
  bindProperty: string;
  onChangeDispatch?: "UPDATE_LOCAL_ONLY" | "RECALCULATE_PLAN";
}

export interface CanvasNode {
  id: string;
  type: ComponentType | string;
  props: Record<string, unknown>;
  stateBinding?: StateBinding;
  children?: CanvasNode[];
}

export interface ActionButton {
  actionId: string;
  label: string;
  variant?: "primary" | "secondary" | "danger" | "outline";
  payloadMapping?: Record<string, string>;
  requiresDualSignature?: boolean;
}

export interface ActionGateProps {
  requiredRole?: string;
  explanation?: string;
  actions: ActionButton[];
}

export interface DynamicCanvasDSL {
  canvasId: string;
  title: string;
  subtitle?: string;
  version?: string;
  localState?: Record<string, unknown>;
  root: CanvasNode;
  metadata?: Record<string, unknown>;
}

