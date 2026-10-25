using System;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Redistribution.Models;

namespace Aserona.Api.Features.Procurement.Models;

/// <summary>
/// Authoritative unified delivery entity shared across Procurement and Redistribution.
/// Maintains unified route calculations, real-time GPS telemetry, and lifecycle state.
/// </summary>
public sealed class Delivery
{
    public Guid Id { get; set; } = Guid.NewGuid();

    // Source Association
    public DeliverySourceType SourceType { get; set; } = DeliverySourceType.Procurement;

    public Guid? PurchaseOrderId { get; set; }
    public PurchaseOrder? PurchaseOrder { get; set; }

    public Guid? TransferRequestId { get; set; }
    public TransferRequest? TransferRequest { get; set; }

    public DeliveryStatus Status { get; set; } = DeliveryStatus.Pending;

    // Origin and Destination
    public Guid? OriginFacilityId { get; set; }
    public Facility? OriginFacility { get; set; }

    public Guid? DestinationFacilityId { get; set; }
    public Facility? DestinationFacility { get; set; }

    // Unified Route and Real-Time Tracking
    public decimal? EstimatedDistanceKm { get; set; }
    public decimal? EstimatedDurationMinutes { get; set; }
    public string? RoutingProvider { get; set; }
    public string? RoutePolyline { get; set; }

    public double? LastLatitude { get; set; }
    public double? LastLongitude { get; set; }
    public DateTime? LastLocationAt { get; set; }

    public Guid? AssignedCourierId { get; set; }
    public string? TrackingNumber { get; set; }
    public string? Notes { get; set; }

    public DateTime? DispatchedAt { get; set; }
    public DateTime? ExpectedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
