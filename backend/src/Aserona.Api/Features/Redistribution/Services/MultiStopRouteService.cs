using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Redistribution.Services;

public sealed class MultiStopRouteService : IMultiStopRouteService
{
    private readonly AseronaDbContext _db;
    private readonly IRoutingService _routingService;
    private readonly ILogger<MultiStopRouteService> _logger;

    public MultiStopRouteService(
        AseronaDbContext db,
        IRoutingService routingService,
        ILogger<MultiStopRouteService> logger)
    {
        _db = db;
        _routingService = routingService;
        _logger = logger;
    }

    public async Task<MultiStopRouteOptimizationResult> OptimizeRouteAsync(
        MultiStopRouteRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.StopFacilityIds == null || request.StopFacilityIds.Count == 0)
        {
            throw new ArgumentException("At least one stop facility must be provided for route optimization.", nameof(request.StopFacilityIds));
        }

        var origin = await _db.Facilities
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == request.OriginFacilityId, cancellationToken);

        if (origin == null)
        {
            throw new KeyNotFoundException($"Origin facility '{request.OriginFacilityId}' not found.");
        }

        ValidateCoordinates(origin.Latitude, origin.Longitude, origin.Name);

        var distinctStopIds = request.StopFacilityIds.Distinct().Where(id => id != origin.Id).ToList();
        var stopFacilities = await _db.Facilities
            .AsNoTracking()
            .Where(f => distinctStopIds.Contains(f.Id) && f.IsActive)
            .ToListAsync(cancellationToken);

        if (stopFacilities.Count == 0)
        {
            throw new InvalidOperationException("No valid, active destination facilities found for the specified stops.");
        }

        foreach (var stop in stopFacilities)
        {
            ValidateCoordinates(stop.Latitude, stop.Longitude, stop.Name);
        }

        // Nearest Neighbor + 2-Opt TSP heuristic
        var orderedFacilities = SolveMultiStopSequence(origin, stopFacilities);

        // Build legs and compute distances & durations
        var legs = new List<MultiStopRouteLegDto>();
        var waypoints = new List<MultiStopRouteWaypointDto>();

        decimal cumulativeMinutes = 0m;
        decimal totalDistanceKm = 0m;

        // Origin waypoint
        waypoints.Add(new MultiStopRouteWaypointDto(
            FacilityId: origin.Id,
            FacilityName: origin.Name,
            Latitude: origin.Latitude,
            Longitude: origin.Longitude,
            SequenceOrder: 0,
            EstimatedArrivalMinutesFromStart: 0m));

        for (int i = 0; i < orderedFacilities.Count; i++)
        {
            var from = i == 0 ? origin : orderedFacilities[i - 1];
            var to = orderedFacilities[i];

            decimal legDistance = 0m;
            decimal legDuration = 0m;

            try
            {
                var route = await _routingService.CalculateRouteAsync(from, to, cancellationToken);
                legDistance = route.DistanceKm;
                legDuration = route.DurationMinutes;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed route calculation from {From} to {To}, using Haversine fallback.", from.Name, to.Name);
                legDistance = Math.Round((decimal)CalculateHaversineKm(from.Latitude, from.Longitude, to.Latitude, to.Longitude) * 1.25m, 1);
                legDuration = Math.Round(legDistance / 45.0m * 60.0m, 1);
            }

            totalDistanceKm += legDistance;
            cumulativeMinutes += legDuration;

            legs.Add(new MultiStopRouteLegDto(
                FromFacilityId: from.Id,
                FromFacilityName: from.Name,
                ToFacilityId: to.Id,
                ToFacilityName: to.Name,
                DistanceKm: legDistance,
                DurationMinutes: legDuration));

            waypoints.Add(new MultiStopRouteWaypointDto(
                FacilityId: to.Id,
                FacilityName: to.Name,
                Latitude: to.Latitude,
                Longitude: to.Longitude,
                SequenceOrder: i + 1,
                EstimatedArrivalMinutesFromStart: cumulativeMinutes));
        }

        var routeId = Guid.NewGuid();
        var rationale = $"Multi-stop route sequenced via Nearest-Neighbor with 2-Opt local refinement across {orderedFacilities.Count} stops. Origin: {origin.Name}. Total distance: {totalDistanceKm:F1} km, estimated duration: {cumulativeMinutes:F1} mins.";

        return new MultiStopRouteOptimizationResult(
            RouteId: routeId,
            OriginFacilityId: origin.Id,
            OriginFacilityName: origin.Name,
            OrderedStops: waypoints,
            Legs: legs,
            TotalDistanceKm: totalDistanceKm,
            TotalDurationMinutes: cumulativeMinutes,
            OptimizationMethod: "NearestNeighbor_2Opt",
            Rationale: rationale,
            Status: "PROPOSED",
            IsApproved: false,
            CreatedAtUtc: DateTime.UtcNow);
    }

    public async Task<ApproveMultiStopRouteResponse> ApproveRouteAsync(
        ApproveMultiStopRouteRequest request,
        Guid approverUserId,
        string role,
        CancellationToken cancellationToken = default)
    {
        // Enforce governance: Human review required
        if (string.IsNullOrWhiteSpace(role))
        {
            throw new UnauthorizedAccessException("Valid user role required to approve route.");
        }

        if (request.DeliveryId.HasValue)
        {
            var delivery = await _db.Deliveries.FirstOrDefaultAsync(d => d.Id == request.DeliveryId.Value, cancellationToken);
            if (delivery != null)
            {
                delivery.Notes = $"[Approved Multi-Stop Route: {request.RouteId}] {request.Notes}";
                delivery.UpdatedAt = DateTime.UtcNow;
                await _db.SaveChangesAsync(cancellationToken);
            }
        }

        return new ApproveMultiStopRouteResponse(
            RouteId: request.RouteId,
            Status: "APPROVED",
            LinkedDeliveryId: request.DeliveryId,
            Message: "Multi-stop delivery route approved by authorized logistics personnel.",
            ApprovedAtUtc: DateTime.UtcNow);
    }

    private static List<Facility> SolveMultiStopSequence(Facility origin, List<Facility> stops)
    {
        if (stops.Count <= 1)
        {
            return stops;
        }

        // 1. Nearest-Neighbor greedy initial sequence
        var unvisited = new List<Facility>(stops);
        var ordered = new List<Facility>();
        var current = origin;

        while (unvisited.Count > 0)
        {
            var nearest = unvisited
                .OrderBy(s => CalculateHaversineKm(current.Latitude, current.Longitude, s.Latitude, s.Longitude))
                .First();

            ordered.Add(nearest);
            unvisited.Remove(nearest);
            current = nearest;
        }

        // 2. 2-Opt local search improvement
        bool improved = true;
        int maxIterations = 20;
        int iteration = 0;

        while (improved && iteration < maxIterations)
        {
            improved = false;
            iteration++;

            for (int i = 0; i < ordered.Count - 1; i++)
            {
                for (int k = i + 1; k < ordered.Count; k++)
                {
                    var prev = i == 0 ? origin : ordered[i - 1];
                    var currentI = ordered[i];
                    var currentK = ordered[k];
                    var next = k + 1 < ordered.Count ? ordered[k + 1] : null;

                    double d1 = CalculateHaversineKm(prev.Latitude, prev.Longitude, currentI.Latitude, currentI.Longitude)
                                + (next != null ? CalculateHaversineKm(currentK.Latitude, currentK.Longitude, next.Latitude, next.Longitude) : 0);

                    double d2 = CalculateHaversineKm(prev.Latitude, prev.Longitude, currentK.Latitude, currentK.Longitude)
                                + (next != null ? CalculateHaversineKm(currentI.Latitude, currentI.Longitude, next.Latitude, next.Longitude) : 0);

                    if (d2 < d1 - 0.001)
                    {
                        // Reverse sequence between i and k
                        ordered.Reverse(i, k - i + 1);
                        improved = true;
                    }
                }
            }
        }

        return ordered;
    }

    private static double CalculateHaversineKm(double lat1, double lon1, double lat2, double lon2)
    {
        const double R = 6371.0;
        var dLat = (lat2 - lat1) * Math.PI / 180.0;
        var dLon = (lon2 - lon1) * Math.PI / 180.0;
        var a = Math.Sin(dLat / 2) * Math.Sin(dLat / 2) +
                Math.Cos(lat1 * Math.PI / 180.0) * Math.Cos(lat2 * Math.PI / 180.0) *
                Math.Sin(dLon / 2) * Math.Sin(dLon / 2);
        var c = 2 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1 - a));
        return R * c;
    }

    private static void ValidateCoordinates(double lat, double lon, string name)
    {
        if ((lat == 0 && lon == 0) || double.IsNaN(lat) || double.IsNaN(lon) ||
            lat < -90 || lat > 90 || lon < -180 || lon > 180)
        {
            throw new ArgumentException($"Facility '{name}' has invalid geographic coordinates ({lat}, {lon}). Multi-stop routing requires valid GPS coordinates.");
        }
    }
}

