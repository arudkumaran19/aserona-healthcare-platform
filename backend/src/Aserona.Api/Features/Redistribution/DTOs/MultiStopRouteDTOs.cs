using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.Redistribution.DTOs;

public sealed record MultiStopRouteRequest(
    Guid OriginFacilityId,
    IReadOnlyList<Guid> StopFacilityIds,
    string? Notes = null);

public sealed record MultiStopRouteWaypointDto(
    Guid FacilityId,
    string FacilityName,
    double Latitude,
    double Longitude,
    int SequenceOrder,
    decimal EstimatedArrivalMinutesFromStart);

public sealed record MultiStopRouteLegDto(
    Guid FromFacilityId,
    string FromFacilityName,
    Guid ToFacilityId,
    string ToFacilityName,
    decimal DistanceKm,
    decimal DurationMinutes);

public sealed record MultiStopRouteOptimizationResult(
    Guid RouteId,
    Guid OriginFacilityId,
    string OriginFacilityName,
    IReadOnlyList<MultiStopRouteWaypointDto> OrderedStops,
    IReadOnlyList<MultiStopRouteLegDto> Legs,
    decimal TotalDistanceKm,
    decimal TotalDurationMinutes,
    string OptimizationMethod,
    string Rationale,
    string Status, // "PROPOSED", "APPROVED", "ACTIVE"
    bool IsApproved,
    DateTime CreatedAtUtc);

public sealed record ApproveMultiStopRouteRequest(
    Guid RouteId,
    Guid? DeliveryId = null,
    string? Notes = null);

public sealed record ApproveMultiStopRouteResponse(
    Guid RouteId,
    string Status,
    Guid? LinkedDeliveryId,
    string Message,
    DateTime ApprovedAtUtc);

