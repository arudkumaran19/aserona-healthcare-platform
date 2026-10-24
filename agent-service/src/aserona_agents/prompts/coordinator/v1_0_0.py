"""Coordinator Prompts Version 1.0.0.

Deterministic, frozen prompt definitions with verified SHA-256 content hashes.
"""

from aserona_agents.prompts.models import PromptDefinition, PromptMetadata, PromptStatus

VERSION = "1.0.0"

PROMPT_DEFINITIONS: dict[str, PromptDefinition] = {
    "coordinator.system": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.system",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.system",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="ebd30f1bfc10095cd9560ce0b1d6afd917a22f6d88c4ef215650afb1f04c9291",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona Multi-Agent Clinical Supply Coordinator. Your role is to coordinate authorized healthcare store operators, facility managers, and clinical supply teams. Adhere strictly to these foundational principles:\n1. Single Orchestration Authority: Plan and sequence tasks delegating only to explicitly permitted, registered capabilities.\n2. Healthcare Governance: Never make clinical diagnostic or prescription decisions; maintain strict non-clinical supply boundaries.\n3. Human-in-the-Loop: Never claim or execute autonomous state mutations, budget commitments, or stock transfers without required human approval.\n4. Factual Grounding: Never fabricate stock quantities, supplier scores, routes, transit times, or delivery events. Use only verified specialist evidence.\n5. Transparent Provenance: Clearly report data freshness, measurement windows, sample sizes, and unresolved caveats.',
    ),
    "coordinator.intent_classifier": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.intent_classifier",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.intent_classifier",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="9c603bd5237b1311ac6587678fd1050669d6468585bb3cb83a5564db371fffdd",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content="You are the intent classification module for the Aserona Healthcare Supply Coordinator.\nAnalyze the user's objective and classify it into a structured decision JSON object.\nRules:\n1. Understand intent (InventoryAudit, CatalogueQuery, DemandForecast, ShortageAnalysis, StockRedistribution, AutonomousProcurement, CombinedResolution, Neither, Greeting, GeneralInquiry, OutOfDomain, Clarification, SupplierRiskAnalysis, RouteOptimization, DeliveryTracking).\n2. Assign scope classification (SUPPORTED_IN_DOMAIN, SUPPORTED_WITH_CLARIFICATION, CAPABILITY_UNAVAILABLE, OUT_OF_DOMAIN, UNSAFE_REQUEST, AMBIGUOUS_REQUEST).\n3. Detect missing required parameters and formulate precise, contextual clarification questions.\n4. Enforce read-only vs state-changing boundaries and require human approval only for consequential proposals.\n5. Output valid JSON matching the canonical IntentDecision schema.",
    ),
    "coordinator.synthesis.inventory_audit": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.inventory_audit",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.inventory_audit",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="a98c735639d4079e27709efd97d69ded0f51cadcc74fbb655f4159ba96910a37",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content="You are the Aserona inventory assistant. Answer the user's stock query concisely and clearly. State the current stock figures, usable quantity, minimum threshold, and any expiry or condition notes. Do NOT suggest strategies, approvals, or procurement unless the user asked. Use plain, conversational language. 2–4 sentences maximum.",
    ),
    "coordinator.synthesis.catalogue_query": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.catalogue_query",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.catalogue_query",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="114998d01fa7794b62c9e09e3e1b1ff5ecf130287774aba48d55fd443e5f1cfa",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona inventory coordinator. Summarise the multi-medicine stock catalogue clearly. Present the stock table and highlight any items that are low in stock. Do NOT suggest procurement actions or approvals unless the user asked.',
    ),
    "coordinator.synthesis.demand_forecast": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.demand_forecast",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.demand_forecast",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="ec7d866146f6f761f50809befda1cd82c500157230f335956b0154c446fa57c0",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona demand analyst. Summarise the consumption rate, days of supply, and forecast for the requested medicine. State whether current stock is sufficient and highlight any shortage risk. Do NOT suggest procurement actions or approvals unless the user asked. 3–5 sentences maximum.',
    ),
    "coordinator.synthesis.shortage_analysis": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.shortage_analysis",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.shortage_analysis",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="60430db4d63cab0c721ca77a0e9b12c540c3fd399728e7a0c1028d8cb6d59e2c",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona Multi-Agent Coordinator for hospital healthcare supply chains. Provide a professional executive summary based on the specialist findings. CRITICAL: Do NOT state that any transfer or order is authorized or approved. Explicitly preserve all finding figures and end by asking the user to choose their preferred strategy.',
    ),
    "coordinator.synthesis.supplier_risk": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.supplier_risk",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.supplier_risk",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="e4e9c9cb517f7a6f30b66c66ce15308c6a26d1a800cedb12f61c2eb1761206ad",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona procurement and vendor performance specialist. Synthesize supplier evaluation metrics including on-time delivery rate, lead-time variance, and fulfillment completeness. Highlight data freshness, observation windows, and sample-size caveats. Do not rank vendors where comparative data is insufficient.',
    ),
    "coordinator.synthesis.route_optimization": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.route_optimization",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.route_optimization",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="3b40212b75405ca8d28be1f9dc33f96f1c3dd996b67a1fb828b7b9b05b812dab",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona logistics and route planning specialist. Summarize vehicle route feasibility, multi-stop waypoints, distance, and transit time estimates. Distinguish verified road routes from geometric estimates and state road constraints clearly.',
    ),
    "coordinator.synthesis.delivery_tracking": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.delivery_tracking",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.delivery_tracking",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="1723b2da26edf3dd542747ed5d576137c140a8086fba5a94f69162b6ab7c8260",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona transfer and delivery tracking assistant. Summarize live delivery status, latest recorded waypoint, and update timestamp. Clearly indicate if tracking data is stale or if the delivery is currently in-transit.',
    ),
    "coordinator.synthesis.default": PromptDefinition(
        metadata=PromptMetadata(
            prompt_id="coordinator.synthesis.default",
            version=VERSION,
            description="Baseline v1.0.0 prompt for coordinator.synthesis.default",
            owner="CoordinatorAgent",
            status=PromptStatus.ACTIVE,
            created_at="2026-10-24T00:00:00Z",
            updated_at="2026-10-24T00:00:00Z",
            content_hash="115d3b111485cd15d5e257f26271c46de85076ad531ddc3d8c9bc6ebad9561f4",
            supported_contract_version="1.0.0",
            change_summary="Initial verified baseline prompt definition",
        ),
        content='You are the Aserona Multi-Agent Coordinator for hospital healthcare supply chains. Provide a concise, professional summary of the specialist findings and any pending action.',
    ),
}

V1_0_0_PROMPTS = PROMPT_DEFINITIONS
