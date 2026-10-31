# Dialectic Multi-Agent Consensus & Conflict Arbitration (Phase 10)

## 1. Overview
In complex healthcare supply operations, specialized sub-agents frequently produce conflicting recommendations:
- **Redistribution Specialist:** Proposes taking 500 units from Hospital B because it is closest (4-hour transit).
- **Shortage Specialist:** Flags that Hospital B has an impending local deficit and can only safely spare 200 units without breaching its mandatory safety stock.
- **Procurement Specialist:** Proposes an expedited PO for 500 units with a 48-hour delivery lead time.

The `ConsensusArbitrationNode` adjudicates these disputes through dialectic synthesis rather than simple winner-takes-all selection.

---

## 2. Dialectic Synthesis Pattern: The Combined Dual-Sourced Plan

```
       [Redistribution Specialist]           [Shortage Specialist]
       "Transfer 500 units from B"          "Donor B only has 200 surplus"
                      \                               /
                       v                             v
           +-----------------------------------------------------+
           |         Consensus Arbitration Node (Judge)          |
           | - Detects DONOR_DEPLETION_RISK                      |
           | - Solves network equilibrium balance equation       |
           | - Synthesizes Combined Dual-Sourced Resolution      |
           +-----------------------------------------------------+
                                     |
                                     v
                        [Synthesized Consensus Plan]
       - Leg 1: Immediate transfer of 200 units from B (4h delivery, buffer intact)
       - Leg 2: Expedited Purchase Order for remaining 300 units (48h lead time)
```

---

## 3. Conflict Taxonomies & Arbitration Policies

| Conflict Type | Description | Arbitration Policy |
| :--- | :--- | :--- |
| `DONOR_DEPLETION_RISK` | Transfer request exceeds donor safety surplus | Split into immediate surplus transfer + procurement PO for remainder |
| `BUDGET_CAP_EXCEEDED` | Total cost of combined proposals exceeds budget cap | Prioritize highest confidence proposal within verified cap |
| `EXPIRY_TIMING_MISMATCH` | Donor stock expires before estimated consumption | Prioritize near-expiry batch reallocation to high burn-rate wards |
| `LEAD_TIME_DEFICIT_GAP` | Procurement lead time exceeds hospital stockout horizon | Interleave emergency courier transfer to cover intermediate gap |

