"""Logistics & Route Optimization Tool.

Provides deterministic route feasibility checks, multi-stop vehicle route sequencing,
origin/destination coordinate validation, and verified route comparison
for inter-facility clinical redistribution.
"""

from __future__ import annotations

import logging
import math
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID
from pydantic import BaseModel, Field

from aserona_agents.models.tool_models import DistanceCalculationResult

logger = logging.getLogger(__name__)

# Constants
EARTH_RADIUS_KM = 6371.0
ROAD_WINDING_FACTOR = 1.25  # Empirical road curvature ratio over straight line
AVERAGE_TRANSIT_SPEED_KMH = 45.0  # Safe average medical transport speed in km/h


class RouteWaypoint(BaseModel):
    """A verified waypoint or facility along a multi-stop redistribution route."""
    facility_id: Optional[str] = None
    name: str = "Waypoint"
    latitude: float
    longitude: float
    stop_order: int = 0


class RouteLeg(BaseModel):
    """A single segment between two route waypoints."""
    from_name: str
    to_name: str
    from_coords: Tuple[float, float]
    to_coords: Tuple[float, float]
    distance_km: float
    duration_minutes: float
    provider: str = "DeterministicHaversine"


class RoutePlanResponse(BaseModel):
    """Structured result of multi-stop route optimization."""
    route_id: str
    feasibility_status: str  # FEASIBLE, INFEASIBLE_COORDINATES, NO_ROUTE_FOUND
    total_distance_km: float
    total_duration_minutes: float
    origin: RouteWaypoint
    destination: RouteWaypoint
    stops: List[RouteWaypoint] = Field(default_factory=list)
    legs: List[RouteLeg] = Field(default_factory=list)
    constraints_checked: List[str] = Field(default_factory=list)
    data_provenance: str = "DeterministicHaversine"
    diagnostic_notes: List[str] = Field(default_factory=list)

    def format_summary(self) -> str:
        """Human-readable executive summary of the optimized route."""
        lines = [
            f"**Logistics Route Plan: {self.origin.name} → {self.destination.name}**",
            f"- **Feasibility**: {self.feasibility_status}",
            f"- **Total Transit Distance**: {self.total_distance_km:.1f} km",
            f"- **Estimated Duration**: {self.total_duration_minutes:.1f} minutes ({self.total_duration_minutes / 60.0:.1f} hours)",
            f"- **Routing Engine**: {self.data_provenance}",
        ]
        if self.stops:
            lines.append(f"- **Intermediate Stops**: {len(self.stops)} stop(s) ({', '.join(s.name for s in self.stops)})")
        if self.legs:
            lines.append("- **Route Legs**:")
            for leg in self.legs:
                lines.append(f"  • {leg.from_name} → {leg.to_name}: {leg.distance_km:.1f} km (~{leg.duration_minutes:.0f} mins)")
        if self.diagnostic_notes:
            lines.append(f"- **Notes & Constraints**: {'; '.join(self.diagnostic_notes)}")
        return "\n".join(lines)


class RouteComparisonResult(BaseModel):
    """Comparison entry for alternative redistribution candidate routes."""
    candidate_id: str
    candidate_name: str
    distance_km: float
    duration_minutes: float
    rank: int
    feasibility: str = "FEASIBLE"
    provider: str = "DeterministicHaversine"


def validate_coordinates(lat: float, lon: float) -> Tuple[bool, str]:
    """Validate geographical coordinates against physical limits and zero-guard."""
    if lat == 0.0 and lon == 0.0:
        return False, "Refused: (0,0) null island coordinates are invalid."
    if not (-90.0 <= lat <= 90.0):
        return False, f"Latitude {lat} is out of physical range [-90, 90]."
    if not (-180.0 <= lon <= 180.0):
        return False, f"Longitude {lon} is out of physical range [-180, 180]."
    return True, "Valid"


def calculate_haversine_distance(
    lat1: float, lon1: float, lat2: float, lon2: float
) -> Tuple[float, float]:
    """
    Calculates road distance and duration using golden Haversine formula:
    - Earth radius: 6371.0 km
    - Road winding factor: 1.25x
    - Average transit speed: 45.0 km/h
    """
    valid1, _ = validate_coordinates(lat1, lon1)
    valid2, _ = validate_coordinates(lat2, lon2)
    if not valid1 or not valid2:
        return 9999.0, 9999.0

    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    r_lat1 = math.radians(lat1)
    r_lat2 = math.radians(lat2)

    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(r_lat1) * math.cos(r_lat2) * math.sin(d_lon / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    crow_flies_km = EARTH_RADIUS_KM * c

    road_distance_km = round(crow_flies_km * ROAD_WINDING_FACTOR, 2)
    duration_minutes = round((road_distance_km / AVERAGE_TRANSIT_SPEED_KMH) * 60.0, 1)

    return road_distance_km, duration_minutes


def compute_route_distance(
    source_facility_id: UUID,
    destination_facility_id: UUID,
    src_lat: float,
    src_lon: float,
    dst_lat: float,
    dst_lon: float,
) -> DistanceCalculationResult:
    """Computes transit distance and duration between two facilities."""
    dist_km, dur_min = calculate_haversine_distance(src_lat, src_lon, dst_lat, dst_lon)
    return DistanceCalculationResult(
        source_facility_id=source_facility_id,
        destination_facility_id=destination_facility_id,
        distance_km=dist_km,
        duration_minutes=dur_min,
        provider="DeterministicHaversine",
        route_points=[[src_lon, src_lat], [dst_lon, dst_lat]],
    )


def plan_multi_stop_route(
    origin: Dict[str, Any],
    destination: Dict[str, Any],
    stops: Optional[List[Dict[str, Any]]] = None,
    backend_client: Any = None,
) -> RoutePlanResponse:
    """Plans and sequences a multi-stop vehicle route from origin to destination via intermediate stops.

    Parameters:
    - origin: {"name": str, "latitude": float, "longitude": float, "facility_id": Optional[str]}
    - destination: {"name": str, "latitude": float, "longitude": float, "facility_id": Optional[str]}
    - stops: List of intermediate waypoints to sequence optimally.
    """
    route_id = f"route-{abs(hash(str(origin) + str(destination))) % 1000000:06d}"
    notes: List[str] = []

    # 1. Validate Origin Coordinates
    o_lat = float(origin.get("latitude", 0.0))
    o_lon = float(origin.get("longitude", 0.0))
    o_valid, o_msg = validate_coordinates(o_lat, o_lon)

    # 2. Validate Destination Coordinates
    d_lat = float(destination.get("latitude", 0.0))
    d_lon = float(destination.get("longitude", 0.0))
    d_valid, d_msg = validate_coordinates(d_lat, d_lon)

    origin_wp = RouteWaypoint(
        facility_id=origin.get("facility_id"),
        name=origin.get("name", "Origin Facility"),
        latitude=o_lat,
        longitude=o_lon,
        stop_order=0,
    )

    dest_wp = RouteWaypoint(
        facility_id=destination.get("facility_id"),
        name=destination.get("name", "Destination Facility"),
        latitude=d_lat,
        longitude=d_lon,
        stop_order=1 + (len(stops) if stops else 0),
    )

    if not o_valid or not d_valid:
        error_reasons = []
        if not o_valid:
            error_reasons.append(f"Origin '{origin_wp.name}': {o_msg}")
        if not d_valid:
            error_reasons.append(f"Destination '{dest_wp.name}': {d_msg}")
        return RoutePlanResponse(
            route_id=route_id,
            feasibility_status="INFEASIBLE_COORDINATES",
            total_distance_km=0.0,
            total_duration_minutes=0.0,
            origin=origin_wp,
            destination=dest_wp,
            stops=[],
            legs=[],
            constraints_checked=["coordinate_validity_failed"],
            data_provenance="CoordinatesGuard",
            diagnostic_notes=error_reasons,
        )

    # 3. Process & Sequence Intermediate Stops (Nearest-Neighbor Heuristic)
    valid_stops: List[RouteWaypoint] = []
    if stops:
        for idx, s in enumerate(stops):
            s_lat = float(s.get("latitude", 0.0))
            s_lon = float(s.get("longitude", 0.0))
            s_valid, s_msg = validate_coordinates(s_lat, s_lon)
            if s_valid:
                valid_stops.append(
                    RouteWaypoint(
                        facility_id=s.get("facility_id"),
                        name=s.get("name", f"Stop {idx + 1}"),
                        latitude=s_lat,
                        longitude=s_lon,
                        stop_order=idx + 1,
                    )
                )
            else:
                notes.append(f"Skipped invalid waypoint '{s.get('name', 'Unknown')}': {s_msg}")

    # Nearest-neighbor ordering from origin through stops
    ordered_waypoints = [origin_wp]
    unvisited = list(valid_stops)
    current = origin_wp

    while unvisited:
        # Find closest unvisited stop to current
        closest_stop = min(
            unvisited,
            key=lambda st: calculate_haversine_distance(current.latitude, current.longitude, st.latitude, st.longitude)[0]
        )
        unvisited.remove(closest_stop)
        closest_stop.stop_order = len(ordered_waypoints)
        ordered_waypoints.append(closest_stop)
        current = closest_stop

    dest_wp.stop_order = len(ordered_waypoints)
    ordered_waypoints.append(dest_wp)

    # 4. Compute Route Legs and Total Metrics
    legs: List[RouteLeg] = []
    total_dist = 0.0
    total_dur = 0.0
    provider_used = "DeterministicHaversine"

    for i in range(len(ordered_waypoints) - 1):
        wp_from = ordered_waypoints[i]
        wp_to = ordered_waypoints[i + 1]

        leg_dist = 0.0
        leg_dur = 0.0
        leg_provider = "DeterministicHaversine"

        # Attempt to query backend routing client if available
        if backend_client and hasattr(backend_client, "get_route_sync") and wp_from.facility_id and wp_to.facility_id:
            try:
                res = backend_client.get_route_sync(wp_from.facility_id, wp_to.facility_id)
                if res and res.get("distanceKm") is not None:
                    leg_dist = float(res["distanceKm"])
                    leg_dur = float(res.get("durationMinutes", (leg_dist / AVERAGE_TRANSIT_SPEED_KMH) * 60.0))
                    leg_provider = res.get("provider", "OpenRouteService")
                    provider_used = leg_provider
            except Exception as e:
                logger.debug("Backend route leg query failed, falling back to Haversine: %s", e)

        if leg_dist == 0.0:
            leg_dist, leg_dur = calculate_haversine_distance(
                wp_from.latitude, wp_from.longitude, wp_to.latitude, wp_to.longitude
            )

        legs.append(
            RouteLeg(
                from_name=wp_from.name,
                to_name=wp_to.name,
                from_coords=(wp_from.latitude, wp_from.longitude),
                to_coords=(wp_to.latitude, wp_to.longitude),
                distance_km=leg_dist,
                duration_minutes=leg_dur,
                provider=leg_provider,
            )
        )
        total_dist += leg_dist
        total_dur += leg_dur

    return RoutePlanResponse(
        route_id=route_id,
        feasibility_status="FEASIBLE",
        total_distance_km=round(total_dist, 2),
        total_duration_minutes=round(total_dur, 1),
        origin=origin_wp,
        destination=dest_wp,
        stops=ordered_waypoints[1:-1],
        legs=legs,
        constraints_checked=["coordinates_valid", "road_curvature_factor_applied", "transit_speed_bounded"],
        data_provenance=provider_used,
        diagnostic_notes=notes,
    )


def compare_candidate_routes(
    origin: Dict[str, Any],
    candidate_destinations: List[Dict[str, Any]],
    backend_client: Any = None,
) -> List[RouteComparisonResult]:
    """Compares and ranks alternative candidate redistribution facilities by transit distance and time."""
    results: List[RouteComparisonResult] = []
    o_lat = float(origin.get("latitude", 0.0))
    o_lon = float(origin.get("longitude", 0.0))

    for cand in candidate_destinations:
        cand_id = str(cand.get("facility_id", cand.get("id", "")))
        cand_name = str(cand.get("name", "Unknown Facility"))
        c_lat = float(cand.get("latitude", 0.0))
        c_lon = float(cand.get("longitude", 0.0))

        valid, _ = validate_coordinates(c_lat, c_lon)
        if not valid:
            continue

        dist_km, dur_min = calculate_haversine_distance(o_lat, o_lon, c_lat, c_lon)
        results.append(
            RouteComparisonResult(
                candidate_id=cand_id,
                candidate_name=cand_name,
                distance_km=dist_km,
                duration_minutes=dur_min,
                rank=0,
                feasibility="FEASIBLE",
                provider="DeterministicHaversine",
            )
        )

    # Sort by duration and assign ranks
    results.sort(key=lambda x: (x.duration_minutes, x.distance_km))
    for idx, r in enumerate(results):
        r.rank = idx + 1

    return results
