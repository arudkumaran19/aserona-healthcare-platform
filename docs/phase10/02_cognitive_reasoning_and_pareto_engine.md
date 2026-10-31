# Cognitive Reasoning & Multi-Objective Pareto Engine (Phase 10)

## 1. Overview
When supply deficits occur, operational managers face competing trade-offs across velocity, financial expenditure, shelf-life expiry risk, and donor hospital network equity. The Phase 10 Pareto Optimization Engine mathematically computes non-dominated options on the multi-attribute Pareto frontier and produces explainable decision rankings.

---

## 2. Multi-Objective Evaluation Formula

Given candidate operational pathways $P_1, P_2, \dots, P_k$:

$$\text{Utility}(P) = w_{\text{speed}} \cdot S_{\text{speed}} + w_{\text{cost}} \cdot S_{\text{cost}} + w_{\text{shelf}} \cdot S_{\text{shelf}} + w_{\text{donor}} \cdot S_{\text{donor}} - \text{Penalty}_{\text{cold-chain}}$$

Where:
- $S_{\text{speed}} = 100 \times \left(1 - \frac{T - T_{\min}}{T_{\max} - T_{\min}}\right)$
- $S_{\text{cost}} = 100 \times \left(1 - \frac{C - C_{\min}}{C_{\max} - C_{\min}}\right)$
- $S_{\text{shelf}} = 100 \times \left(\frac{R - R_{\min}}{R_{\max} - R_{\min}}\right)$
- $S_{\text{donor}} = 100 \times \left(\frac{B - B_{\min}}{B_{\max} - B_{\min}}\right)$
- $\text{Penalty}_{\text{cold-chain}} = 15 \times \text{Risk}_{\text{thermal}}$

---

## 3. Pareto Dominance Rule
Pathway $A$ dominates pathway $B$ ($A \succ B$) if and only if:
1. $A$ is no worse than $B$ on all 4 dimensions ($T_A \le T_B$, $C_A \le C_B$, $R_A \ge R_B$, $B_A \ge B_B$).
2. $A$ is strictly better than $B$ on at least one dimension.

Non-dominated pathways form the **Pareto Optimal Frontier**.

---

## 4. Reflexion & Self-Correction Verification Checklist
Before any plan is emitted to the user or staged for execution, the `PlanVerificationEngine` runs internal critique nodes:
1. **Conservation of Mass:** Transfer quantity $\le$ donor usable stock $-$ safety stock.
2. **Shelf-life vs Transit Feasibility:** Transit duration must leave $\ge 7$ days expiry buffer upon arrival.
3. **Cold-Chain Integrity:** Cold-chain drugs ($2^\circ\text{C} - 8^\circ\text{C}$) require active refrigerated transport.
4. **Phase 09 Traceability Invariants:** Quarantined or recalled batches are strictly blocked.
5. **Non-Clinical Safety Firewall:** Immediate block if clinical diagnostic, dosage, or prescribing text is generated.

