"""Composable Dynamic Operational Canvas DSL Engine for Aserona Agentic AI (Phase 10).

Transitions the platform from rigid, hardcoded archetype cards to a 
declarative, composable atomic component grammar.

Enables the AI to dynamically synthesize interactive operational interfaces
with bidirectional state binding (sliders, tables, metrics, action gates).
"""

from __future__ import annotations

import json
from enum import Enum
from typing import Any, Dict, List, Literal, Optional, Union
from pydantic import BaseModel, Field, model_validator


class LayoutDirection(str, Enum):
    VERTICAL = "VERTICAL"
    HORIZONTAL = "HORIZONTAL"


class ComponentType(str, Enum):
    STACK = "Stack"
    GRID = "Grid"
    CARD = "Card"
    METRIC = "Metric"
    TABLE = "Table"
    BADGE = "Badge"
    BANNER = "Banner"
    SLIDER = "Slider"
    STEPPER = "Stepper"
    TOGGLE = "Toggle"
    ROUTE_MAP = "RouteMap"
    ACTION_GATE = "ActionGate"


class StateBinding(BaseModel):
    """Binds an interactive control to a canvas state property with optional recalculation dispatch."""
    bind_property: str = Field(..., description="Key in local canvas state dictionary")
    on_change_dispatch: Literal["UPDATE_LOCAL_ONLY", "RECALCULATE_PLAN"] = "UPDATE_LOCAL_ONLY"


class CanvasNode(BaseModel):
    """Base recursive node in the dynamic operational canvas component tree."""
    id: str = Field(..., description="Unique node identifier within canvas")
    type: ComponentType = Field(..., description="Atomic primitive type")
    props: Dict[str, Any] = Field(default_factory=dict, description="Component configuration props")
    state_binding: Optional[StateBinding] = Field(None, description="Bidirectional state binding definition")
    children: List[CanvasNode] = Field(default_factory=list, description="Child nodes for container primitives")


class ActionButton(BaseModel):
    action_id: str
    label: str
    variant: Literal["primary", "secondary", "danger", "outline"] = "primary"
    payload_mapping: Dict[str, str] = Field(default_factory=dict, description="Maps payload keys to static values or $state_keys")
    requires_dual_signature: bool = False


class ActionGateProps(BaseModel):
    required_role: str = "FacilityManager"
    explanation: Optional[str] = None
    actions: List[ActionButton] = Field(default_factory=list)


class DynamicOperationalCanvas(BaseModel):
    """The root model of an AI-synthesized interactive operational canvas."""
    canvas_id: str
    title: str
    subtitle: Optional[str] = None
    local_state: Dict[str, Any] = Field(default_factory=dict, description="Initial reactive state dictionary")
    root: CanvasNode
    metadata: Dict[str, Any] = Field(default_factory=dict)

    def to_dsl_json(self) -> str:
        """Serializes canvas to standard JSON format for streaming or storage."""
        return self.model_dump_json(by_alias=True, indent=2)

    @classmethod
    def from_dsl_json(cls, json_str: str) -> DynamicOperationalCanvas:
        """Deserializes canvas from standard JSON format."""
        return cls.model_validate_json(json_str)


# ─── Fluent Canvas Builder Helper ─────────────────────────────────────────────

class CanvasBuilder:
    """Fluent helper to programmatically assemble atomic canvas trees with strict validation."""

    def __init__(self, canvas_id: str, title: str, subtitle: str | None = None):
        self.canvas_id = canvas_id
        self.title = title
        self.subtitle = subtitle
        self.local_state: Dict[str, Any] = {}
        self.metadata: Dict[str, Any] = {}
        self._root_children: List[CanvasNode] = []

    def with_state(self, key: str, initial_value: Any) -> CanvasBuilder:
        self.local_state[key] = initial_value
        return self

    def add_metric_card(
        self,
        node_id: str,
        label: str,
        value: str | int | float,
        unit: str | None = None,
        status: Literal["normal", "warning", "critical", "success", "info"] = "normal",
        icon: str | None = None,
        trend: str | None = None,
    ) -> CanvasBuilder:
        node = CanvasNode(
            id=node_id,
            type=ComponentType.METRIC,
            props={
                "label": label,
                "value": value,
                "unit": unit,
                "status": status,
                "icon": icon,
                "trend": trend,
            },
        )
        self._root_children.append(node)
        return self

    def add_interactive_slider(
        self,
        node_id: str,
        label: str,
        bind_property: str,
        min_val: float,
        max_val: float,
        step: float = 1.0,
        unit: str | None = None,
        impact_formula: str | None = None,
        recalculate_on_change: bool = False,
    ) -> CanvasBuilder:
        dispatch = "RECALCULATE_PLAN" if recalculate_on_change else "UPDATE_LOCAL_ONLY"
        node = CanvasNode(
            id=node_id,
            type=ComponentType.SLIDER,
            props={
                "label": label,
                "min": min_val,
                "max": max_val,
                "step": step,
                "unit": unit,
                "impactFormula": impact_formula,
            },
            state_binding=StateBinding(
                bind_property=bind_property,
                on_change_dispatch=dispatch,
            ),
        )
        self._root_children.append(node)
        return self

    def add_table(
        self,
        node_id: str,
        columns: List[Dict[str, str]],
        rows: List[Dict[str, Any]],
        title: str | None = None,
    ) -> CanvasBuilder:
        node = CanvasNode(
            id=node_id,
            type=ComponentType.TABLE,
            props={
                "title": title,
                "columns": columns,
                "rows": rows,
            },
        )
        self._root_children.append(node)
        return self

    def add_action_gate(
        self,
        node_id: str,
        required_role: str,
        actions: List[ActionButton],
        explanation: str | None = None,
    ) -> CanvasBuilder:
        node = CanvasNode(
            id=node_id,
            type=ComponentType.ACTION_GATE,
            props=ActionGateProps(
                required_role=required_role,
                explanation=explanation,
                actions=actions,
            ).model_dump(),
        )
        self._root_children.append(node)
        return self

    def build(self) -> DynamicOperationalCanvas:
        root_stack = CanvasNode(
            id=f"{self.canvas_id}-root-stack",
            type=ComponentType.STACK,
            props={"direction": LayoutDirection.VERTICAL.value, "gap": 16},
            children=self._root_children,
        )
        return DynamicOperationalCanvas(
            canvas_id=self.canvas_id,
            title=self.title,
            subtitle=self.subtitle,
            local_state=self.local_state,
            root=root_stack,
            metadata=self.metadata,
        )

