"""Agent-Specific Knowledge Capability Gate for Aserona Multi-Agent Swarm.

Enforces capability-based access control (CBAC) so that specialist agents only
retrieve institutional knowledge within their authorized clinical and operational scope:
- cold_chain: GDP cold-chain thermal guidelines, MKT limits, vaccine handling SOPs.
- procurement: Supplier SLAs, dual-sourcing requirements, commercial contracts.
- demand_shortage: Epidemic surge models, SEIR buffers, WHO NEML substitution.
- recall_containment: FDA 21 CFR Part 11/Part 7 recall quarantine and reverse logistics.
- sustainability: ISO 14083 / GLEC freight emissions, green packaging standards.
- coordinator: Cross-domain synthesis with universal reference clearance.
"""

from __future__ import annotations

import logging
from typing import Dict, List, Optional, Set
from aserona_agents.models.rag_governance_models import DocumentMetadata

logger = logging.getLogger(__name__)

# Capability domain mapping: capability -> set of permitted category keywords
CAPABILITY_CATEGORY_MAP: Dict[str, Set[str]] = {
    "cold_chain": {
        "GDP_COLD_CHAIN",
        "THERMAL_STABILITY",
        "EQUIPMENT_SPECIFICATION",
        "VACCINE_STORAGE",
        "GLOBAL_REGULATORY",
    },
    "procurement": {
        "PROCUREMENT_POLICY",
        "SUPPLIER_RESILIENCE",
        "SUPPLIER_SLA",
        "FORMULARY_NEML",
        "DUAL_SOURCING",
        "GLOBAL_REGULATORY",
    },
    "demand_shortage": {
        "EPIDEMIC_SURGE",
        "DEMAND_SURVEILLANCE",
        "FORMULARY_NEML",
        "SAFETY_STOCK_POLICY",
        "THERAPEUTIC_EQUIVALENCE",
        "GLOBAL_REGULATORY",
    },
    "recall_containment": {
        "RECALL_GOVERNANCE",
        "REVERSE_LOGISTICS",
        "21_CFR_PART_11",
        "TRACEABILITY_GxP",
        "QUARANTINE_SOP",
        "GLOBAL_REGULATORY",
    },
    "sustainability": {
        "GREEN_LOGISTICS",
        "GLEC_ISO14083",
        "ROUTE_OPTIMIZATION",
        "PACKAGING_RECYCLING",
        "EMISSIONS_STANDARD",
        "GLOBAL_REGULATORY",
    },
    "coordinator": {"*"},  # Universal clearance
}

# Maximum allowed classification per capability
CAPABILITY_CLASSIFICATION_MAP: Dict[str, Set[str]] = {
    "cold_chain": {"PUBLIC", "INTERNAL_CLINICAL"},
    "procurement": {"PUBLIC", "INTERNAL_CLINICAL", "CONFIDENTIAL_COMMERCIAL"},
    "demand_shortage": {"PUBLIC", "INTERNAL_CLINICAL"},
    "recall_containment": {"PUBLIC", "INTERNAL_CLINICAL", "CONFIDENTIAL_COMMERCIAL", "RESTRICTED"},
    "sustainability": {"PUBLIC", "INTERNAL_CLINICAL"},
    "coordinator": {"PUBLIC", "INTERNAL_CLINICAL", "CONFIDENTIAL_COMMERCIAL", "RESTRICTED"},
}


def is_capability_authorized(
    agent_capability: Optional[str],
    metadata: DocumentMetadata,
) -> bool:
    """Verifies whether an agent capability is permitted to read the document.

    Rules:
    1. If agent_capability is None or 'coordinator', universal clearance is granted.
    2. If document explicitly specifies allowed_capabilities and not '*', agent must be listed.
    3. Document category and access classification must match the capability clearance matrix.
    """
    if not agent_capability or agent_capability == "coordinator":
        return True

    clean_capability = agent_capability.strip().lower()

    # Check explicit document allowed_capabilities list
    doc_allowed = [cap.strip().lower() for cap in metadata.allowed_capabilities]
    if "*" not in doc_allowed and clean_capability not in doc_allowed:
        logger.debug(
            "Capability '%s' rejected: not in document %s allowed_capabilities %s",
            clean_capability,
            metadata.document_id,
            doc_allowed,
        )
        return False

    # Check classification clearance
    allowed_classifications = CAPABILITY_CLASSIFICATION_MAP.get(clean_capability, {"PUBLIC"})
    if metadata.access_classification not in allowed_classifications:
        logger.debug(
            "Capability '%s' rejected: document %s classification '%s' exceeds clearance %s",
            clean_capability,
            metadata.document_id,
            metadata.access_classification,
            allowed_classifications,
        )
        return False

    # Check category scope
    permitted_categories = CAPABILITY_CATEGORY_MAP.get(clean_capability, set())
    if "*" in permitted_categories:
        return True

    # Check if any scope tag or document category intersects with permitted categories
    doc_scopes = set([s.upper() for s in metadata.product_or_category_scope])
    if "GLOBAL_REGULATORY" in permitted_categories and metadata.jurisdiction == "GLOBAL":
        return True

    if any(cat in permitted_categories for cat in doc_scopes):
        return True

    # If document has no specific category scope defined, default to authorized if classification allows
    if not metadata.product_or_category_scope:
        return True

    return False

