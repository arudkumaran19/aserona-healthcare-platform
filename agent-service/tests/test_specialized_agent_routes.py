"""Tests for Specialized Sub-Agent HTTP Endpoints."""

import pytest
from fastapi.testclient import TestClient

from aserona_agents.config import get_settings
from aserona_agents.main import app
from aserona_agents.safety.rbac import create_signed_jwt

INTERNAL_TOKEN = get_settings().internal_service_token
client = TestClient(app)


def _jwt(role: str) -> str:
    return create_signed_jwt({
        "sub": "test-user-id",
        "role": role,
        "http://schemas.microsoft.com/ws/2008/06/identity/claims/role": role,
    })


def _headers(role: str = "StoreOfficer", internal: bool = True) -> dict[str, str]:
    h = {}
    if internal and INTERNAL_TOKEN:
        h["X-Internal-Token"] = INTERNAL_TOKEN
    if role:
        h["X-User-Token"] = _jwt(role)
    return h


def test_cold_chain_endpoint_evaluates_readings():
    payload = {
        "batch_number": "BAT-VAX-001",
        "facility_id": "fac-cold-01",
        "readings_celsius": [4.0, 4.5, 5.0, 4.2],
        "medicine_name": "Measles Vaccine",
        "sample_interval_minutes": 5,
    }
    response = client.post("/api/agents/cold-chain/evaluate", json=payload, headers=_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["batch_number"] == "BAT-VAX-001"
    assert data["action"] == "ACCEPT"
    assert data["total_telemetry_points"] == 4
    assert "non_clinical_disclaimer" in data


def test_recall_containment_endpoint_quarantines_inventory():
    payload = {
        "recall_id": "REC-FDA-99",
        "target_lot_number": "LOT-HAZARD-99",
        "target_gtin": "00300012345671",
        "recall_class": "CLASS_I",
        "exposed_facilities_data": [
            {
                "facility_id": "fac-01",
                "facility_name": "Provincial Depot",
                "units_on_hand": 120,
                "storage_location": "Aisle 3",
                "is_frozen": True,
            }
        ],
        "central_depot": {
            "facility_id": "depot-central",
            "facility_name": "Central Quarantine Depot",
        },
    }
    response = client.post("/api/agents/recall/containment", json=payload, headers=_headers("FacilityManager"))
    assert response.status_code == 200
    data = response.json()
    assert data["recall_id"] == "REC-FDA-99"
    assert data["total_units_quarantined"] == 120
    assert data["affected_facility_count"] == 1
    assert data["reverse_manifest_id"] is not None
    assert len(data["reverse_legs"]) == 1


def test_formulary_equivalents_endpoint_returns_conversions():
    payload = {
        "medicine_id": "MED-AMX-500",
        "needed_quantity": 50,
        "source_strength_mg": 500.0,
        "target_strength_mg": 250.0,
    }
    response = client.post("/api/agents/formulary/equivalents", json=payload, headers=_headers("StoreOfficer"))
    assert response.status_code == 200
    data = response.json()
    assert data["origin_medicine_id"] == "MED-AMX-500"
    assert data["candidates_count"] >= 1
    assert data["conversion_calculation"]["target_quantity_needed"] == 100


def test_epidemic_forecast_endpoint_generates_prepositioning():
    payload = {
        "disease_profile": "VECTOR_BORNE_DENGUE",
        "baseline_daily_consumption": 20.0,
        "current_stock": 100,
        "r0": 2.5,
        "outbreak_day": 4,
    }
    response = client.post("/api/agents/epidemic/forecast", json=payload, headers=_headers("FacilityManager"))
    assert response.status_code == 200
    data = response.json()
    assert data["disease_profile"] == "VECTOR_BORNE_DENGUE"
    assert data["effective_r0"] == 2.5
    assert data["days_to_stockout"] < 10.0
    assert len(data["recommendations"]) >= 1


def test_supplier_risk_endpoint_computes_dual_sourcing():
    payload = {
        "supplier_id": "sup-default",
        "planned_order_quantity": 500,
        "backup_supplier_id": "sup-backup-02",
    }
    response = client.post("/api/agents/supplier-risk/evaluate", json=payload, headers=_headers("SupplierOfficer"))
    assert response.status_code == 200
    data = response.json()
    assert data["supplier_id"] == "sup-default"
    assert "risk_tier" in data
    assert "on_time_delivery_rate" in data
    assert data["dual_sourcing_recommendation"] is not None


def test_specialized_endpoint_unauthorized_rejection():
    payload = {
        "batch_number": "BAT-UNAUTH",
        "facility_id": "fac-01",
        "readings_celsius": [4.0],
    }
    # No headers provided
    response = client.post("/api/agents/cold-chain/evaluate", json=payload)
    assert response.status_code in (401, 403)

