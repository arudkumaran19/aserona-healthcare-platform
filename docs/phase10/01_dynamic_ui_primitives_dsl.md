# Composable Dynamic Operational Canvas DSL Engine (Phase 10)

## 1. Executive Summary
Phase 10 transitions Aserona's agentic user experience from rigid, hardcoded 16-archetype static cards to a fully composable, declarative, reactive Atomic Component Grammar. Agents can dynamically synthesize multi-column grids, interactive sliders, audit tables, and dual-authorization gates on the fly, with bidirectional state synchronization.

---

## 2. Architecture & Data Flow

```
+------------------------------------+
|  Agent Specialist Reasoning Node   |
+------------------------------------+
                  |
                  v (Emits DynamicCanvasDSL JSON)
+------------------------------------+
|    AdaptiveResponseRenderer.tsx    |
+------------------------------------+
                  |
                  v (Renders Component Tree)
+------------------------------------+
|   DynamicOperationalCanvas.tsx     |
|   - MetricPrimitive                |
|   - SliderControl (Interactive)    | <---> Bidirectional State Synchronization
|   - TablePrimitive                 |       (Dispatches RECALCULATE_PLAN)
|   - ActionGatePrimitive            |
+------------------------------------+
```

---

## 3. Atomic Primitives Specification

| Primitive | Type | Props | State Binding |
| :--- | :--- | :--- | :--- |
| `Stack` | Container | `direction` ("VERTICAL" / "HORIZONTAL"), `gap` (px) | N/A |
| `Grid` | Container | `columns` (1 to 4), `gap` (px) | N/A |
| `Card` | Container | `title`, `elevation`, `padding` | N/A |
| `Metric` | Display | `label`, `value`, `unit`, `status` ("optimal", "warning", "critical") | Optional |
| `Slider` | Interactive | `label`, `min`, `max`, `step`, `unit`, `impactFormula` | `bindProperty`, `onChangeDispatch` |
| `Table` | Display | `columns`, `rows`, `sortable` | Optional |
| `ActionGate` | Governance | `requiredRole`, `explanation`, `actions`, `requiresDualSignature` | Triggers Staged Mutation |

---

## 4. Example Dynamic Canvas JSON

```json
{
  "canvasId": "deficit-opt-001",
  "title": "Critical Deficit Multi-Route Optimization",
  "localState": {
    "safetyBuffer": 30,
    "allocatedPortion": 450
  },
  "root": {
    "type": "Stack",
    "props": { "direction": "VERTICAL", "gap": 16 },
    "children": [
      {
        "type": "Metric",
        "props": {
          "label": "Network Shortfall",
          "value": 450,
          "unit": "vials",
          "status": "critical"
        }
      },
      {
        "type": "Slider",
        "props": {
          "label": "Safety Buffer Retained",
          "min": 10,
          "max": 100,
          "step": 5,
          "unit": "%"
        },
        "stateBinding": {
          "bindProperty": "safetyBuffer",
          "onChangeDispatch": "RECALCULATE_PLAN"
        }
      },
      {
        "type": "ActionGate",
        "props": {
          "requiredRole": "FacilityManager",
          "explanation": "Authorize emergency transfer of 450 vials",
          "actions": [
            {
              "actionId": "sign-transfer",
              "label": "Sign & Execute Transfer",
              "variant": "primary",
              "requiresDualSignature": true
            }
          ]
        }
      }
    ]
  }
}
```

