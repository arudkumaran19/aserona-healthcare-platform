"""Unit tests for Phase 10 Composable Dynamic Operational Canvas DSL Engine."""

from __future__ import annotations

import json
import pytest
from aserona_agents.orchestration.ui_dsl import (
    DynamicOperationalCanvas,
    CanvasBuilder,
    ComponentType,
    ActionButton,
)


def test_canvas_builder_assembles_valid_tree():
    """Verify fluent builder correctly populates state, metrics, sliders, and action gates."""
    builder = CanvasBuilder(
        canvas_id="canvas-emergency-shortage-01",
        title="Emergency Shortage Allocation Canvas",
        subtitle="Dynamic Multi-Donor Hospital Stock Redistribution",
    )

    canvas = (
        builder
        .with_state("allocatedDonorA", 600)
        .with_state("allocatedDonorB", 400)
        .add_metric_card(
            node_id="m1",
            label="Total Shortage",
            value=1000,
            unit="vials",
            status="critical",
            icon="AlertTriangle",
        )
        .add_interactive_slider(
            node_id="s1",
            label="Donor Hospital A Allocation",
            bind_property="allocatedDonorA",
            min_val=0,
            max_val=800,
            step=50,
            unit="vials",
            recalculate_on_change=True,
        )
        .add_table(
            node_id="t1",
            title="Batch Details",
            columns=[
                {"key": "batch", "label": "Batch Lot"},
                {"key": "expiry", "label": "Expiry Date"},
                {"key": "qty", "label": "Available"},
            ],
            rows=[
                {"batch": "LOT-2026-X", "expiry": "2028-12-31", "qty": 800},
                {"batch": "LOT-2026-Y", "expiry": "2027-06-30", "qty": 400},
            ],
        )
        .add_action_gate(
            node_id="ag1",
            required_role="FacilityManager",
            explanation="Execution will trigger transfer reservation and transit route dispatch.",
            actions=[
                ActionButton(
                    action_id="EXECUTE_REDISTRIBUTION",
                    label="Authorize & Execute Allocation",
                    variant="primary",
                    payload_mapping={
                        "medicineId": "MED-AMX-500",
                        "qtyA": "$allocatedDonorA",
                        "qtyB": "$allocatedDonorB",
                    },
                    requires_dual_signature=True,
                )
            ],
        )
        .build()
    )

    assert canvas.canvas_id == "canvas-emergency-shortage-01"
    assert canvas.local_state["allocatedDonorA"] == 600
    assert canvas.local_state["allocatedDonorB"] == 400
    assert len(canvas.root.children) == 4

    # Verify types
    assert canvas.root.children[0].type == ComponentType.METRIC
    assert canvas.root.children[1].type == ComponentType.SLIDER
    assert canvas.root.children[2].type == ComponentType.TABLE
    assert canvas.root.children[3].type == ComponentType.ACTION_GATE

    # Verify state binding
    slider_node = canvas.root.children[1]
    assert slider_node.state_binding is not None
    assert slider_node.state_binding.bind_property == "allocatedDonorA"
    assert slider_node.state_binding.on_change_dispatch == "RECALCULATE_PLAN"


def test_canvas_json_roundtrip_serialization():
    """Verify JSON DSL serialization and roundtrip deserialization preserve full fidelity."""
    builder = CanvasBuilder("c-test", "Test Canvas")
    builder.with_state("speedWeight", 0.75)
    builder.add_metric_card("m-test", "Transit Speed", "3.2 hours", status="success")
    original = builder.build()

    json_str = original.to_dsl_json()
    assert "canvas_id" in json_str or "canvasId" in json_str

    deserialized = DynamicOperationalCanvas.from_dsl_json(json_str)
    assert deserialized.canvas_id == "c-test"
    assert deserialized.title == "Test Canvas"
    assert deserialized.local_state["speedWeight"] == 0.75
    assert len(deserialized.root.children) == 1
    assert deserialized.root.children[0].props["label"] == "Transit Speed"

