"""Tests for Logistics and Route Optimization Capability.

Covers:
1. Coordinate validation and (0,0) null-island rejection.
2. Point-to-point Haversine distance and duration calculations.
3. Multi-stop route sequencing and leg breakdown.
4. Route feasibility evaluation (valid vs infeasible coordinates).
5. Alternative route comparison and ranking.
6. Summary formatting with verified figures and provenance.
"""

from aserona_agents.tools.routing_tools import (
    calculate_haversine_distance,
    compare_candidate_routes,
    plan_multi_stop_route,
    validate_coordinates,
)


def test_coordinate_validation():
    # Valid coordinates (e.g. Colombo, Sri Lanka)
    valid, msg = validate_coordinates(6.9271, 79.8612)
    assert valid is True
    assert msg == "Valid"

    # Null island (0,0) rejected
    zero_valid, zero_msg = validate_coordinates(0.0, 0.0)
    assert zero_valid is False
    assert "(0,0)" in zero_msg

    # Out of latitude range
    lat_valid, lat_msg = validate_coordinates(95.0, 80.0)
    assert lat_valid is False
    assert "Latitude" in lat_msg


def test_haversine_point_to_point_calculation():
    # Colombo (6.9271, 79.8612) to Kandy (7.2906, 80.6337)
    # Straight line is ~95 km; with 1.25x road winding factor it's ~115-125 km
    dist_km, dur_min = calculate_haversine_distance(6.9271, 79.8612, 7.2906, 80.6337)

    assert 110.0 <= dist_km <= 130.0
    assert 140.0 <= dur_min <= 180.0


def test_multi_stop_route_planning_feasible():
    origin = {"name": "Colombo General", "latitude": 6.9271, "longitude": 79.8612, "facility_id": "fac-01"}
    destination = {"name": "Jaffna Teaching Hospital", "latitude": 9.6615, "longitude": 80.0255, "facility_id": "fac-04"}
    stops = [
        {"name": "Anuradhapura Hospital", "latitude": 8.3114, "longitude": 80.4037, "facility_id": "fac-03"},
        {"name": "Kandy Base Hospital", "latitude": 7.2906, "longitude": 80.6337, "facility_id": "fac-02"},
    ]

    plan = plan_multi_stop_route(origin, destination, stops=stops)

    assert plan.feasibility_status == "FEASIBLE"
    assert plan.total_distance_km > 300.0
    assert plan.total_duration_minutes > 400.0
    assert len(plan.stops) == 2
    assert len(plan.legs) == 3  # Origin -> Stop 1 -> Stop 2 -> Destination

    summary = plan.format_summary()
    assert "Colombo General" in summary
    assert "Jaffna Teaching Hospital" in summary
    assert "FEASIBLE" in summary
    assert "Route Legs" in summary


def test_multi_stop_route_planning_infeasible_coordinates():
    origin = {"name": "Bad Origin", "latitude": 0.0, "longitude": 0.0}
    destination = {"name": "Colombo General", "latitude": 6.9271, "longitude": 79.8612}

    plan = plan_multi_stop_route(origin, destination)

    assert plan.feasibility_status == "INFEASIBLE_COORDINATES"
    assert plan.total_distance_km == 0.0
    assert len(plan.diagnostic_notes) >= 1
    assert "null island" in plan.diagnostic_notes[0].lower() or "(0,0)" in plan.diagnostic_notes[0]


def test_compare_candidate_routes_ranking():
    origin = {"name": "Colombo Hub", "latitude": 6.9271, "longitude": 79.8612}
    candidates = [
        {"facility_id": "galle", "name": "Galle Base", "latitude": 6.0535, "longitude": 80.2210},      # ~120 km
        {"facility_id": "kandy", "name": "Kandy Base", "latitude": 7.2906, "longitude": 80.6337},      # ~118 km
        {"facility_id": "jaffna", "name": "Jaffna Teaching", "latitude": 9.6615, "longitude": 80.0255}, # ~350 km
    ]

    ranked = compare_candidate_routes(origin, candidates)

    assert len(ranked) == 3
    # Jaffna should be the furthest (rank 3)
    assert ranked[-1].candidate_id == "jaffna"
    assert ranked[-1].rank == 3
    # All ranks 1, 2, 3 assigned sequentially
    assert [r.rank for r in ranked] == [1, 2, 3]
    assert ranked[0].duration_minutes <= ranked[1].duration_minutes <= ranked[2].duration_minutes
