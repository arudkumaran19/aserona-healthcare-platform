using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Redistribution.DTOs;

namespace Aserona.Api.Features.Procurement.Services;

/// <summary>
/// Authoritative shared delivery interface for both Procurement and Redistribution logistics.
/// Coordinates delivery creation, route retrieval, GPS location telemetry, SignalR push events, and stock reconciliation.
/// </summary>
public interface IDeliveryService
{
    // Procurement delivery operations
    Task<DeliveryResponse> CreateAsync(
        Guid purchaseOrderId,
        DeliveryRequest request,
        CancellationToken cancellationToken);

    Task<DeliveryResponse?> GetByPurchaseOrderAsync(
        Guid purchaseOrderId,
        CancellationToken cancellationToken);

    // Redistribution delivery operations
    Task<DeliveryResponse> CreateForTransferAsync(
        Guid transferRequestId,
        string? notes = null,
        CancellationToken cancellationToken = default);

    Task<DeliveryResponse?> GetByTransferRequestAsync(
        Guid transferRequestId,
        CancellationToken cancellationToken = default);

    // Shared delivery operations & live telemetry
    Task<DeliveryResponse?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default);

    Task<PagedResponse<DeliveryResponse>> GetDeliveriesAsync(
        int page = 1,
        int pageSize = 20,
        DeliverySourceType? sourceType = null,
        DeliveryStatus? status = null,
        string? search = null,
        CancellationToken cancellationToken = default);

    Task<DeliveryResponse> UpdateStatusAsync(
        Guid id,
        DeliveryStatus status,
        DeliveryRequest? request,
        CancellationToken cancellationToken);

    Task<DeliveryResponse> UpdateLocationAsync(
        Guid id,
        double latitude,
        double longitude,
        double? speed = null,
        double? heading = null,
        CancellationToken cancellationToken = default);

    Task<RouteResponse> GetRouteAsync(
        Guid id,
        CancellationToken cancellationToken = default);

    Task<DeliveryResponse> DispatchDeliveryAsync(
        Guid id,
        string? notes = null,
        string? carrierName = null,
        string? trackingNumber = null,
        CancellationToken cancellationToken = default);

    Task<DeliveryResponse> CancelDeliveryAsync(
        Guid id,
        string? reason = null,
        CancellationToken cancellationToken = default);
}
