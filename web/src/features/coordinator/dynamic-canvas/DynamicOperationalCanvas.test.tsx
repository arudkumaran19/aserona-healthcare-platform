import { describe, it, expect } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { DynamicOperationalCanvas } from "./DynamicOperationalCanvas";
import type { DynamicCanvasDSL } from "./dynamicCanvasTypes";
import { ExecutionStepsTrace } from "../ExecutionStepsTrace";
import type { SubagentTraceItem } from "../ExecutionStepsTrace";

describe("Phase 10: Dynamic Operational Canvas & Modern Chat UX", () => {
  const sampleCanvasDSL: DynamicCanvasDSL = {
    canvasId: "test-canvas-1",
    title: "Critical Deficit Multi-Route Optimization",
    version: "1.0",
    root: {
      type: "stack",
      id: "root-stack",
      props: { direction: "VERTICAL", gap: 4 },
      children: [
        {
          type: "metric",
          id: "deficit-metric",
          props: {
            label: "Network Deficit",
            value: 450,
            unit: "vials",
            status: "critical",
          },
        },
        {
          type: "slider",
          id: "route-slider",
          props: {
            label: "Safety Buffer Retained",
            min: 10,
            max: 100,
            step: 5,
            value: 30,
            unit: "%",
          },
        },
        {
          type: "table",
          id: "donor-table",
          props: {
            columns: [
              { key: "facility", label: "Donor Facility" },
              { key: "stock", label: "Stock" },
              { key: "transfer", label: "Transfer" },
            ],
            rows: [
              { facility: "Kandy Base Hospital", stock: 1200, transfer: 300 },
              { facility: "Galle Karapitiya", stock: 800, transfer: 150 },
            ],
          },
        },
        {
          type: "action_gate",
          id: "approval-gate",
          props: {
            requiredRole: "FacilityManager",
            explanation: "Authorize emergency transfer of 450 vials",
            actions: [
              {
                actionId: "act-sign-transfer",
                label: "Sign & Execute Transfer",
                variant: "primary",
                requiresDualSignature: true,
              },
            ],
          },
        },
      ],
    },
  };

  it("renders DynamicOperationalCanvas title and atomic components", () => {
    render(<DynamicOperationalCanvas dsl={sampleCanvasDSL} />);

    expect(screen.getByText("Critical Deficit Multi-Route Optimization")).toBeInTheDocument();
    expect(screen.getByText("Network Deficit")).toBeInTheDocument();
    expect(screen.getByText("450")).toBeInTheDocument();
    expect(screen.getByText("vials")).toBeInTheDocument();
    expect(screen.getByText("Kandy Base Hospital")).toBeInTheDocument();
    expect(screen.getByText("Authorize emergency transfer of 450 vials")).toBeInTheDocument();
    expect(screen.getByText(/Dual Electronic Sign-off Required/i)).toBeInTheDocument();
  });

  it("allows interactive slider adjustments and updates state", () => {
    const onStateChange = vi.fn();
    render(
      <DynamicOperationalCanvas
        dsl={sampleCanvasDSL}
        onStateChange={onStateChange}
      />
    );

    const slider = screen.getByRole("slider");
    expect(slider).toBeInTheDocument();
    expect(slider).toHaveValue("30");

    fireEvent.change(slider, { target: { value: "50" } });
    expect(slider).toHaveValue("50");
    expect(onStateChange).toHaveBeenCalledWith("route-slider", 50);
  });

  it("handles ActionGate button click and triggers execution callback", () => {
    const onActionExecute = vi.fn();
    render(
      <DynamicOperationalCanvas
        dsl={sampleCanvasDSL}
        onActionExecute={onActionExecute}
      />
    );

    const submitBtn = screen.getByRole("button", { name: /Sign & Execute Transfer/i });
    expect(submitBtn).toBeInTheDocument();

    fireEvent.click(submitBtn);
    expect(onActionExecute).toHaveBeenCalledWith("act-sign-transfer", expect.any(Object));
  });

  it("renders ExecutionStepsTrace with subagents and tool calls", () => {
    const trace = [
      {
        subagentId: "sub-1",
        role: "DemandForecastingSpecialist",
        model: "gemini-2.5-pro",
        durationMs: 412,
        status: "completed",
        toolCalls: [
          {
            id: "call-1",
            toolName: "fetch_consumption_velocity",
            durationMs: 145,
            status: "success",
            snippet: '{"medicineId": "med-paracetamol", "days": 30}',
            skillName: "demand-forecasting-v2",
          },
        ],
      },
    ];

    render(<ExecutionStepsTrace subagents={trace as SubagentTraceItem[]} />);

    expect(screen.getByText("Operational Execution Steps")).toBeInTheDocument();
    expect(screen.getByText(/1 subagents/i)).toBeInTheDocument();

    expect(screen.getByText("DemandForecastingSpecialist")).toBeInTheDocument();
    expect(screen.getByText("fetch_consumption_velocity")).toBeInTheDocument();
    expect(screen.getByText(/demand-forecasting-v2/i)).toBeInTheDocument();
  });
});
