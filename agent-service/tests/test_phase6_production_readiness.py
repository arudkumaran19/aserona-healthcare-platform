"""Phase 06: Independent Production Readiness, Security Assurance, and Observability Tests."""

import pytest
from fastapi.testclient import TestClient

from aserona_agents.main import app
from aserona_agents.orchestration.ui_engine import (
    UIEngine,
    ALLOWED_UI_COMPONENTS,
)
from aserona_agents.orchestration.intent_classifier import (
    ALLOWED_INTENTS,
)


@pytest.fixture
def client():
    return TestClient(app)


def test_health_liveness_probe(client):
    """Verifies the HTTP /health endpoint returns a 200 OK status."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "aserona-agent-service"
    assert "version" in data


def test_health_readiness_probe(client):
    """Verifies the HTTP /health/ready endpoint reports component operational readiness."""
    response = client.get("/health/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ready"
    assert data["service"] == "aserona-agent-service"
    assert data["langgraph"] == "operational"


def test_correlation_id_middleware_preserves_header(client):
    """Verifies incoming X-Correlation-ID is echoed back in the response headers."""
    custom_trace = "trace-test-uuid-98765"
    response = client.get("/health", headers={"X-Correlation-ID": custom_trace})
    assert response.status_code == 200
    assert response.headers.get("X-Correlation-ID") == custom_trace
    assert "X-Response-Time-Ms" in response.headers


def test_correlation_id_middleware_generates_new_header_when_missing(client):
    """Verifies a fresh UUID correlation ID is generated when the request lacks one."""
    response = client.get("/health")
    assert response.status_code == 200
    cid = response.headers.get("X-Correlation-ID")
    assert cid is not None
    assert len(cid) > 10


def test_openui_security_allowlist_invariant():
    """Verifies only the 16 sanctioned OpenUI archetypes are registered."""
    assert len(ALLOWED_UI_COMPONENTS) == 16
    expected_archetypes = {
        "MedicineStockCard",
        "ExpiryBatchTable",
        "SafetyStockAnalysisPanel",
        "TransferLiveMap",
        "ContextualFollowUps",
        "MultiFacilityCatalogueView",
        "DualSignatureModal",
        "ExpiryRescueRecommendationCard",
        "ColdChainAlertCard",
        "MultiStopRoutePlanner",
        "ReceivingVerificationPanel",
        "ProactiveRiskCard",
        "OperationalAlertTimeline",
        "NextBestActionPanel",
        "SupplyShockScenarioBuilder",
        "NationalSupplyExchangeDashboard",
    }
    assert ALLOWED_UI_COMPONENTS == expected_archetypes


def test_non_clinical_boundary_intent_invariant():
    """Verifies that allowed intents are strictly operational supply chain and logistics only."""
    # Clinical diagnosis or prescription intents MUST NOT exist
    assert "ClinicalDiagnosis" not in ALLOWED_INTENTS
    assert "Prescription" not in ALLOWED_INTENTS
    assert "TherapeuticDecision" not in ALLOWED_INTENTS
    assert "DrugSubstitution" not in ALLOWED_INTENTS
    assert "PatientTreatment" not in ALLOWED_INTENTS

    # Every intent is within sanctioned supply chain / assistant categories
    sanctioned_roots = {
        "AsnReceivingVerification", "AuditTrailQuery", "AutonomousProcurement",
        "BatchRecallContainment", "CatalogueQuery", "Clarification", "ColdChainMonitoring", "CombinedResolution",
        "DemandForecast", "EpidemicForesight", "ExpiryAudit", "ExpiryRescue", "FormularyEquivalence",
        "GeneralInquiry", "Greeting", "InsufficientData", "InventoryAudit", "NationalSupplyExchange", "Neither",
        "NextBestAction", "OutOfDomain", "ProactiveRiskAnalysis", "ProcurementEvaluation",
        "RedistributionEvaluation", "RouteOptimization", "SafetyStockAnalysis",
        "ShortageAnalysis", "StockRedistribution", "SupplierRiskAssessment", "SupplyShockSimulation"
    }
    assert set(ALLOWED_INTENTS) == sanctioned_roots


def test_openui_arbitrary_component_rejection():
    """Verifies that arbitrary or unsanctioned component names are not in the allowlist."""
    arbitrary_component = "ArbitraryScriptRunner"
    assert arbitrary_component not in ALLOWED_UI_COMPONENTS

    # UIEngine safely generates a fallback when intent is unhandled/arbitrary
    result = UIEngine.generate_ui_response({"intent": "OutOfDomain"}, "Tell me a joke")
    assert result["openui_lang"] is None
    assert result["ui_component"] is None
    assert result["message"] == "Tell me a joke"
