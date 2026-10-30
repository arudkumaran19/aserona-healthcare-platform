"""Compound Intent Decomposer & Parallel Orchestration Engine for Aserona Coordinator.

Decomposes compound multi-part supply requests into typed sub-tasks,
executes read-only operations concurrently, chains dependent evaluations,
and synthesizes a verified operational report with strict mutation boundaries.
"""

from __future__ import annotations

import asyncio
import logging
from dataclasses import asdict, dataclass, field
from typing import Any, Callable, Coroutine

logger = logging.getLogger(__name__)


@dataclass
class SubTask:
    """A single decoupled operational sub-task."""
    sub_task_id: str
    task_intent: str
    target_specialist: str
    parameters: dict[str, Any]
    dependencies: list[str] = field(default_factory=list)
    execution_strategy: str = "PARALLEL"  # PARALLEL | SEQUENTIAL
    status: str = "PENDING"  # PENDING | IN_PROGRESS | COMPLETED | FAILED | SKIPPED
    result: dict[str, Any] | None = None
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class CompoundIntentDecomposer:
    """Parses compound multi-specialist objectives into structured sub-task DAGs."""

    COMPOUND_TRIGGERS = [
        " and ",
        " as well as ",
        " also ",
        " in addition ",
        " along with ",
        ", and ",
        ";",
    ]

    @classmethod
    def is_compound(cls, objective: str) -> bool:
        """Determines if the objective contains multiple operational requests."""
        lower = objective.lower()
        if not any(trig in lower for trig in cls.COMPOUND_TRIGGERS):
            return False

        # Must mention at least two distinct operational intents
        intents_found = 0
        if any(w in lower for w in ["stock", "inventory", "balance", "how many", "how much", "quantity", "how much do we have", "how much is"]):
            intents_found += 1
        if any(w in lower for w in ["forecast", "burn rate", "demand", "days of supply", "shortage"]):
            intents_found += 1
        if any(w in lower for w in ["expiry", "expire", "batch", "shelf life"]):
            intents_found += 1
        if any(w in lower for w in ["transfer", "redistribut", "donor", "surplus"]):
            intents_found += 1
        if any(w in lower for w in ["procure", "purchase order", "buy", "supplier"]):
            intents_found += 1

        return intents_found >= 2

    @classmethod
    def decompose(
        cls,
        objective: str,
        base_entities: dict[str, Any],
    ) -> list[SubTask]:
        """Decomposes a compound objective into an ordered list of dependent/independent sub-tasks."""
        lower = objective.lower()
        subtasks: list[SubTask] = []
        task_counter = 1

        med = base_entities.get("medicine", "Essential Medicine")
        fac = base_entities.get("facility", "Central Facility")
        horizon = base_entities.get("horizon_days", 30)

        # 1. Inventory Audit sub-task
        if any(w in lower for w in ["stock", "inventory", "balance", "how many", "quantity"]):
            subtasks.append(
                SubTask(
                    sub_task_id=f"sub-{task_counter}",
                    task_intent="InventoryAudit",
                    target_specialist="InventoryAuditSpecialist",
                    parameters={"medicine_name": med, "facility_name": fac},
                    dependencies=[],
                    execution_strategy="PARALLEL",
                )
            )
            task_counter += 1

        # 2. Expiry Audit sub-task
        if any(w in lower for w in ["expiry", "expire", "batch", "shelf life"]):
            subtasks.append(
                SubTask(
                    sub_task_id=f"sub-{task_counter}",
                    task_intent="ExpiryAudit",
                    target_specialist="InventoryAuditSpecialist",
                    parameters={"medicine_name": med, "facility_name": fac, "horizon_days": horizon},
                    dependencies=[],
                    execution_strategy="PARALLEL",
                )
            )
            task_counter += 1

        # 3. Demand & Shortage Forecast sub-task
        demand_task_id = None
        if any(w in lower for w in ["forecast", "burn rate", "demand", "days of supply", "shortage"]):
            demand_task_id = f"sub-{task_counter}"
            subtasks.append(
                SubTask(
                    sub_task_id=demand_task_id,
                    task_intent="DemandForecast",
                    target_specialist="DemandShortageSpecialist",
                    parameters={"medicine_name": med, "facility_name": fac, "horizon_days": horizon},
                    dependencies=[],
                    execution_strategy="PARALLEL",
                )
            )
            task_counter += 1

        # 4. Redistribution sub-task (dependent on Demand if present)
        if any(w in lower for w in ["transfer", "redistribut", "donor", "surplus"]):
            deps = [demand_task_id] if demand_task_id else []
            subtasks.append(
                SubTask(
                    sub_task_id=f"sub-{task_counter}",
                    task_intent="RedistributionEvaluation",
                    target_specialist="RedistributionSpecialist",
                    parameters={"medicine_name": med, "facility_name": fac},
                    dependencies=deps,
                    execution_strategy="SEQUENTIAL" if deps else "PARALLEL",
                )
            )
            task_counter += 1

        # 5. Procurement sub-task (dependent on Demand if present)
        if any(w in lower for w in ["procure", "purchase order", "buy", "supplier", "order"]):
            deps = [demand_task_id] if demand_task_id else []
            subtasks.append(
                SubTask(
                    sub_task_id=f"sub-{task_counter}",
                    task_intent="ProcurementEvaluation",
                    target_specialist="ProcurementSpecialist",
                    parameters={"medicine_name": med, "facility_name": fac},
                    dependencies=deps,
                    execution_strategy="SEQUENTIAL" if deps else "PARALLEL",
                )
            )
            task_counter += 1

        return subtasks

    @classmethod
    async def execute_subtasks(
        cls,
        subtasks: list[SubTask],
        specialist_executors: dict[str, Callable[[dict[str, Any]], Coroutine[Any, Any, dict[str, Any]]]],
    ) -> list[SubTask]:
        """Executes subtasks honoring parallel vs sequential execution stages with partial failure isolation."""
        # Partition tasks into independent (no deps) and dependent (has deps)
        independent_tasks = [t for t in subtasks if not t.dependencies]
        dependent_tasks = [t for t in subtasks if t.dependencies]

        # Stage 1: Run independent tasks concurrently
        async def _run_single(task: SubTask) -> None:
            task.status = "IN_PROGRESS"
            executor = specialist_executors.get(task.task_intent)
            if not executor:
                task.status = "FAILED"
                task.error = f"No executor registered for intent '{task.task_intent}'"
                return
            try:
                task.result = await executor(task.parameters)
                task.status = "COMPLETED"
            except Exception as ex:
                logger.warning("Subtask %s failed: %s", task.sub_task_id, ex)
                task.status = "FAILED"
                task.error = str(ex)

        if independent_tasks:
            await asyncio.gather(*[_run_single(t) for t in independent_tasks], return_exceptions=True)

        # Stage 2: Run dependent tasks sequentially, piping outputs from prerequisite tasks
        completed_results = {t.sub_task_id: t.result for t in independent_tasks if t.status == "COMPLETED"}

        for task in dependent_tasks:
            task.status = "IN_PROGRESS"
            # Merge any context from dependencies
            for dep_id in task.dependencies:
                dep_res = completed_results.get(dep_id)
                if dep_res and isinstance(dep_res, dict):
                    if "projected_deficit_units" in dep_res:
                        task.parameters["shortage_quantity"] = dep_res["projected_deficit_units"]

            executor = specialist_executors.get(task.task_intent)
            if not executor:
                task.status = "FAILED"
                task.error = f"No executor registered for intent '{task.task_intent}'"
                continue
            try:
                task.result = await executor(task.parameters)
                task.status = "COMPLETED"
                completed_results[task.sub_task_id] = task.result
            except Exception as ex:
                logger.warning("Dependent subtask %s failed: %s", task.sub_task_id, ex)
                task.status = "FAILED"
                task.error = str(ex)

        return subtasks

    @classmethod
    def synthesize_compound_response(
        cls,
        subtasks: list[SubTask],
        medicine: str,
        facility: str,
    ) -> str:
        """Synthesizes structured findings across all executed subtasks into a unified report."""
        lines = [
            f"### Integrated Operational Supply Analysis: {medicine}",
            f"**Facility:** {facility}\n",
        ]

        for task in subtasks:
            if task.task_intent == "InventoryAudit":
                lines.append("#### 1. Inventory & Stock Balance")
                if task.status == "COMPLETED" and task.result:
                    usable = task.result.get("usable_stock", task.result.get("stock_balance", "Unknown"))
                    unit = task.result.get("unit", "units")
                    lines.append(f"- **Current Available Balance:** {usable} {unit}")
                    if "batches" in task.result:
                        lines.append(f"- **Active Batches:** {len(task.result['batches'])} tracked")
                else:
                    lines.append(f"- *Inventory Audit Status:* {task.error or 'Data unavailable'}")
                lines.append("")

            elif task.task_intent == "ExpiryAudit":
                lines.append("#### 2. Expiry & Shelf-Life Risk")
                if task.status == "COMPLETED" and task.result:
                    exp_batches = task.result.get("expiring_batches", [])
                    if exp_batches:
                        lines.append(f"- **Batches Expiring Soon:** {len(exp_batches)} batch(es) flagged within horizon")
                        for b in exp_batches[:2]:
                            lines.append(f"  - Batch {b.get('batch_number')}: {b.get('quantity')} units (Expiry: {b.get('expiry_date')})")
                    else:
                        lines.append("- **Expiry Risk:** No batches expiring within the specified horizon.")
                else:
                    lines.append(f"- *Expiry Audit Status:* {task.error or 'Data unavailable'}")
                lines.append("")

            elif task.task_intent == "DemandForecast":
                lines.append("#### 3. Demand & Consumption Velocity")
                if task.status == "COMPLETED" and task.result:
                    dos = task.result.get("days_of_supply_remaining", "N/A")
                    rate = task.result.get("daily_consumption_rate", "N/A")
                    deficit = task.result.get("projected_deficit_units", 0)
                    lines.append(f"- **Burn Rate:** {rate} units/day")
                    lines.append(f"- **Days of Supply Remaining:** {dos} days")
                    lines.append(f"- **Projected Deficit:** {deficit} units")
                else:
                    lines.append(f"- *Demand Analysis Status:* {task.error or 'Data unavailable'}")
                lines.append("")

            elif task.task_intent == "RedistributionEvaluation":
                lines.append("#### 4. Inter-Facility Redistribution Options")
                if task.status == "COMPLETED" and task.result:
                    donor = task.result.get("donor_facility")
                    qty = task.result.get("transfer_quantity", task.result.get("quantity"))
                    time_hrs = task.result.get("estimated_transit_hours", task.result.get("transit_time_hours"))
                    dist = task.result.get("distance_km")
                    if donor and qty:
                        lines.append(f"- **Candidate Donor Facility:** {donor}")
                        lines.append(f"- **Feasible Transfer Quantity:** {qty} units")
                        lines.append(f"- **Transit Logistics:** ~{time_hrs} hours ({dist} km)")
                    else:
                        lines.append("- **Redistribution:** No suitable regional donor facility has sufficient surplus.")
                else:
                    lines.append(f"- *Redistribution Status:* {task.error or 'Data unavailable'}")
                lines.append("")

            elif task.task_intent == "ProcurementEvaluation":
                lines.append("#### 5. Supplier Procurement Options")
                if task.status == "COMPLETED" and task.result:
                    supp = task.result.get("recommended_supplier", task.result.get("supplier_name"))
                    lead = task.result.get("lead_time_days")
                    price = task.result.get("unit_price")
                    if supp:
                        lines.append(f"- **Recommended Supplier:** {supp}")
                        lines.append(f"- **Lead Time:** {lead} business days")
                        if price:
                            lines.append(f"- **Unit Price:** LKR {price}")
                    else:
                        lines.append("- **Procurement:** No verified active suppliers available for this item.")
                else:
                    lines.append(f"- *Procurement Status:* {task.error or 'Data unavailable'}")
                lines.append("")

        lines.append("> **Operational Note:** All execution proposals require explicit managerial authorization before PO generation or stock transfer dispatch.")
        return "\n".join(lines)

