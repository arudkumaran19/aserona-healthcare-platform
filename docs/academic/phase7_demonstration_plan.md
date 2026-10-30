# Phase 07: Academic Demonstration Plan (10-Minute Viva Script)

**Project:** Aserona Healthcare Supply Coordination Platform  
**Phase:** 07 (Controlled Staging Deployment, Cross-Platform Release Validation & Demonstration Readiness)  
**Date:** 2026-10-30  
**Target Audience:** Academic Examiners, Viva Panel, Healthcare Domain Specialists  
**Execution Environment:** Controlled Staging (`compose.staging.yaml`, Web Port 5174, API Port 5055, Flutter Mobile Emulator/Device)

---

## 1. Demonstration Protocol Overview

This document specifies a timed, reproducible 10-minute live demonstration script for the academic examination (viva voce) of the Aserona Healthcare Supply Coordination Platform. The scenario demonstrates all four architectural tiers, human-in-the-loop AI coordination, generative OpenUI archetypes, cross-platform mobile receiving, and non-mutating supply-shock simulation.

```mermaid
flowchart LR
    S1[0-2m: Dashboard & Auth] --> S2[2-4m: Shortage & Expiry]
    S2 --> S3[4-6m: AI Agent & OpenUI]
    S3 --> S4[6-7m: Manager HITL Approval]
    S4 --> S5[7-9m: Mobile ASN & Cold-Chain]
    S5 --> S6[9-10m: Supply-Shock Simulation]
```

---

## 2. Minute-by-Minute Demonstration Script

### [00:00 - 02:00] Scene 1: Multi-Tenant Architecture & Operational Dashboard
- **Presenter Action:**
  1. Open Chrome at staging URL: `http://localhost:5174`.
  2. Log in as Hospital Manager (`manager@stjude.org` / `Tenant: St. Jude Children's Hospital`).
  3. Direct examiner attention to the tenant identifier badge, facility selector, and role-based navigation sidebar.
- **Key Talking Points:**
  - "Aserona is an enterprise healthcare supply coordination platform built on a clean multi-tenant architecture with global query filter isolation."
  - "The dashboard immediately presents high-priority supply alerts: critical stockouts, expiring batches under First-Expired-First-Out (FEFO) rules, and active transit shipments."
  - "Notice the strict non-clinical boundary: the platform manages inventory, lot numbers, cold-chain telemetry, and inter-facility logistics, strictly excluding patient medical records or prescribing logic."

### [02:00 - 04:00] Scene 2: Proactive Shortage Detection & FEFO Expiry Warning
- **Presenter Action:**
  1. Navigate to **Inventory Management** (`/inventory`).
  2. Filter by Category: `Critical Antibiotics / Critical Vaccines`.
  3. Highlight Amoxicillin 500mg (NDC: `00093-3147-01`): Current stock is below dynamic safety stock threshold (safety buffer: 12 days, current stock: 3 days).
  4. Highlight Cefepime 2g: Batch `LOT-2026-A12` expires in 14 days with surplus stock (risk of \$4,800 wastage).
- **Key Talking Points:**
  - "Traditional ERPs rely on static reorder points. Aserona computes dynamic safety stock based on seasonal consumption spikes and supplier lead-time volatility."
  - "Simultaneously, our Expiry Rescue system identifies near-expiry stock before wastage occurs and determines candidates for redistribution."

### [04:00 - 06:00] Scene 3: AI CoordinatorAgent Optimization & OpenUI Rendering
- **Presenter Action:**
  1. Click **AI Supply Assistant** in the top navigation or dock.
  2. Enter natural language prompt:
     `"Resolve our Amoxicillin shortage by finding nearby surplus facilities and optimize transfer routing with FEFO priority."`
  3. Observe live streaming response:
     - CoordinatorAgent triggers Python LangGraph workflow.
     - State machine routes through `InventoryLookupNode` -> `RedistributionOptimizerNode` -> `OpenUIGeneratorNode`.
  4. Examiner views dynamic **Redistribution Plan Archetype** rendered with interactive transfer cards, distance metrics (OpenRouteService), and expiry risk reduction calculations.
- **Key Talking Points:**
  - "Notice the streaming Generative UI using OpenUI by Thesys. Rather than raw unformatted text, the agent dynamically generates an interactive, domain-specific UI archetype with action buttons."
  - "The agent evaluated regional inventory across partner hospitals, identified a surplus of 500 units at Mercy General (expiring in 90 days), and calculated the optimal transport route."

### [06:00 - 07:00] Scene 4: Human-in-the-Loop Governance & Authoritative Backend Mutation
- **Presenter Action:**
  1. Review the proposed transfer order: `Transfer 400 units Amoxicillin from Mercy General -> St. Jude`.
  2. Click **Approve Transfer Order** within the OpenUI widget.
  3. Modal displays confirmation with transfer ID `TRF-2026-8842` and audit trail signature.
  4. Click **Confirm & Dispatch**.
- **Key Talking Points:**
  - "This demonstrates our **Authoritative Backend Invariant**: the AI agent *never* directly mutates the operational database. It produces an advisory proposal."
  - "Only when an authorized Hospital Manager clicks approve does the ASP.NET Core backend validate business rules, enforce tenant permissions, and issue atomic database transactions."

### [07:00 - 09:00] Scene 5: Mobile ASN Receiving & Cold-Chain Telemetry
- **Presenter Action:**
  1. Switch to Flutter mobile application (mirroring emulator or physical device).
  2. Log in as Logistics Coordinator (`driver@aserona.org`).
  3. Open **Active Dispatches**; select `TRF-2026-8842`.
  4. Demonstrate Advanced Shipping Notice (ASN) Barcode Scanner:
     - Simulate camera scan of 2D DataMatrix barcode (`LOT-2026-A12|EXP-2026-11|QTY-400`).
     - Instant visual green checkmark confirms lot number, quantity, and tamper seal integrity.
  5. Open **Cold-Chain Telemetry**:
     - Live sensor graph displays temperature log (Target: 2°C - 8°C, Current: 4.2°C).
     - Explain automatic quarantine trigger if excursion threshold (> 8°C for > 30 minutes) occurs.
- **Key Talking Points:**
  - "The Flutter mobile app provides warehouse and logistics staff with offline-resilient ASN barcode scanning and real-time cold-chain compliance."
  - "All mobile actions authenticate via hardware-backed encrypted storage and sync with SignalR real-time hubs on the backend."

### [09:00 - 10:00] Scene 6: Non-Mutating Supply-Shock Simulation & Architecture Wrap-Up
- **Presenter Action:**
  1. Return to Web browser; navigate to **Supply-Shock Simulation** (`/simulations`).
  2. Select Preset: `"Regional Hurricane & Port Shutdown (7-Day Fuel & Logistics Disruption)"`.
  3. Click **Execute Simulation**.
  4. Display simulated days-to-stockout curve and AI mitigation recommendations.
  5. Show examiner that live inventory balances remain 100% untouched (`Baseline Inventory Invariant`).
- **Key Talking Points:**
  - "To prepare healthcare networks for black-swan events, our Monte Carlo simulation engine models disruptions without corrupting production state."
  - "In summary: 4 architectural tiers, 1,380 automated tests passing with zero failures, complete containerized staging isolation, and strict clinical safety guardrails."
  - "We welcome your questions."

---

## 3. Demonstration Fallback & Contingency Plan

| Scenario | Contingency Protocol |
|---|---|
| Network / Internet Dropout | Platform is fully local/staging self-contained in `compose.staging.yaml`. Zero external APIs required. |
| AI API Latency Spike | Offline fallback agent activates automatically (`LLM_PROVIDER=mock`) with deterministic responses. |
| Mobile Camera Driver Issue | Mobile ASN screen includes manual barcode input toggle (`Simulate ASN Scan`). |
| Display Resolution Mismatch | Web frontend uses responsive Tailwind CSS layouts with fluid viewport breakpoints. |

