using System;

namespace Aserona.Api.Features.Procurement.DTOs;

/// <summary>
/// Authoritative unified delivery response for both Procurement and Redistribution workflows.
/// Preserves full backward compatibility with the original (Id, PurchaseOrderId, Status...) signature.
/// </summary>
public sealed record DeliveryResponse(
    Guid Id,
    Guid? PurchaseOrderId,
    string Status,
    DateTime? ExpectedAt,
    DateTime? DeliveredAt,
    string? TrackingNumber,
    string? Notes,
    DateTime CreatedAt,
    DateTime UpdatedAt)
{
    public Guid? TransferRequestId { get; init; }
    public string SourceType { get; init; } = "Procurement";
    public Guid? OriginFacilityId { get; init; }
    public string? OriginFacilityName { get; init; }
    public Guid? DestinationFacilityId { get; init; }
    public string? DestinationFacilityName { get; init; }
    public decimal? EstimatedDistanceKm { get; init; }
    public decimal? EstimatedDurationMinutes { get; init; }
    public string? RoutingProvider { get; init; }
    public string? RoutePolyline { get; init; }
    public double? LastLatitude { get; init; }
    public double? LastLongitude { get; init; }
    public DateTime? LastLocationAt { get; init; }
    public Guid? AssignedCourierId { get; init; }
    public DateTime? DispatchedAt { get; init; }
}
