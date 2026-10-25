using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Common;
using Aserona.Api.Common.Audit;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Procurement.Services;

/// <summary>
/// Authoritative shared delivery service unifying logistics, route management,
/// live GPS telemetry, SignalR push events, and receipt confirmation for both
/// Procurement Orders and Redistribution Transfers.
/// </summary>
public sealed class DeliveryService : IDeliveryService
{
    private readonly AseronaDbContext _db;
    private readonly InventoryService _inventoryService;
    private readonly IRoutingService? _routingService;
    private readonly ITransferNotificationService? _notificationService;
    private readonly IAuditService? _auditService;
    private readonly ILogger<DeliveryService>? _logger;

    public DeliveryService(
        AseronaDbContext db,
        InventoryService inventoryService)
        : this(db, inventoryService, null, null, null, null)
    {
    }

    public DeliveryService(
        AseronaDbContext db,
        InventoryService inventoryService,
        IRoutingService? routingService = null,
        ITransferNotificationService? notificationService = null,
        IAuditService? auditService = null,
        ILogger<DeliveryService>? logger = null)
    {
        _db = db;
        _inventoryService = inventoryService;
        _routingService = routingService;
        _notificationService = notificationService;
        _auditService = auditService;
        _logger = logger;
    }

    public async Task<DeliveryResponse> CreateAsync(
        Guid purchaseOrderId,
        DeliveryRequest request,
        CancellationToken cancellationToken)
    {
        if (purchaseOrderId == Guid.Empty)
            throw new ProcurementException(
                "PURCHASE_ORDER_REQUIRED",
                "Purchase order is required.");

        var purchaseOrder = await _db.PurchaseOrders
            .FirstOrDefaultAsync(
                x => x.Id == purchaseOrderId,
                cancellationToken);

        if (purchaseOrder is null)
            throw new ProcurementException(
                "PURCHASE_ORDER_NOT_FOUND",
                "Purchase order was not found.");

        if (purchaseOrder.Status != PurchaseOrderStatus.Approved)
            throw new ProcurementException(
                "PURCHASE_ORDER_NOT_APPROVED",
                "A delivery can only be created for an approved purchase order.");

        var existingDelivery = await _db.Deliveries
            .AnyAsync(
                x => x.PurchaseOrderId == purchaseOrderId &&
                     x.Status != DeliveryStatus.Cancelled,
                cancellationToken);

        if (existingDelivery)
            throw new ProcurementException(
                "DELIVERY_ALREADY_EXISTS",
                "An active delivery already exists for this purchase order.");

        var destinationFacility = await _db.Facilities.FindAsync(new object[] { purchaseOrder.FacilityId }, cancellationToken);
        var supplier = await _db.Suppliers.FindAsync(new object[] { purchaseOrder.SupplierId }, cancellationToken);

        var now = DateTime.UtcNow;

        var delivery = new Delivery
        {
            Id = Guid.NewGuid(),
            SourceType = DeliverySourceType.Procurement,
            PurchaseOrderId = purchaseOrderId,
            DestinationFacilityId = purchaseOrder.FacilityId,
            Status = DeliveryStatus.Pending,
            ExpectedAt = request.ExpectedAt,
            TrackingNumber = Normalize(request.TrackingNumber) ?? $"TRK-PO-{now:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}",
            Notes = Normalize(request.Notes),
            CreatedAt = now,
            UpdatedAt = now
        };

        // If routing service and destination facility coordinates exist, compute initial delivery route
        if (_routingService != null && destinationFacility != null && destinationFacility.Latitude != 0 && destinationFacility.Longitude != 0)
        {
            try
            {
                // Default origin coordinates if supplier has coordinates, else offset by ~15km
                var originLat = destinationFacility.Latitude + 0.12;
                var originLon = destinationFacility.Longitude + 0.10;

                var route = await _routingService.CalculateRouteCoordinatesAsync(
                    originLat, originLon,
                    destinationFacility.Latitude, destinationFacility.Longitude,
                    supplier?.Name ?? "Supplier Depot",
                    destinationFacility.Name,
                    null,
                    destinationFacility.Id,
                    cancellationToken);

                if (route != null)
                {
                    delivery.EstimatedDistanceKm = route.DistanceKm;
                    delivery.EstimatedDurationMinutes = route.DurationMinutes;
                    delivery.RoutingProvider = route.Provider;
                    delivery.RoutePolyline = route.PolylineGeometry;
                }
            }
            catch (Exception ex)
            {
                _logger?.LogWarning(ex, "Failed to compute initial route for procurement delivery for PO {PurchaseOrderId}", purchaseOrderId);
            }
        }

        _db.Deliveries.Add(delivery);
        await _db.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "DELIVERY_CREATED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                details: new
                {
                    sourceType = "Procurement",
                    purchaseOrderId,
                    trackingNumber = delivery.TrackingNumber,
                    expectedAt = delivery.ExpectedAt
                },
                cancellationToken: cancellationToken);
        }

        var response = Map(delivery, destinationFacility?.Name, supplier?.Name);

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryStatusChangedAsync(response, cancellationToken);
        }

        return response;
    }

    public async Task<DeliveryResponse> CreateForTransferAsync(
        Guid transferRequestId,
        string? notes = null,
        CancellationToken cancellationToken = default)
    {
        if (transferRequestId == Guid.Empty)
            throw new ProcurementException(
                "TRANSFER_REQUEST_REQUIRED",
                "Transfer request ID is required.");

        var transfer = await _db.TransferRequests
            .Include(t => t.SourceFacility)
            .Include(t => t.DestinationFacility)
            .FirstOrDefaultAsync(t => t.Id == transferRequestId, cancellationToken);

        if (transfer == null)
            throw new ProcurementException(
                "TRANSFER_NOT_FOUND",
                $"Transfer request '{transferRequestId}' was not found.");

        // Idempotency: Return existing active delivery if already created for this transfer
        var existingDelivery = await _db.Deliveries
            .Include(d => d.OriginFacility)
            .Include(d => d.DestinationFacility)
            .FirstOrDefaultAsync(
                d => d.TransferRequestId == transferRequestId &&
                     d.Status != DeliveryStatus.Cancelled,
                cancellationToken);

        if (existingDelivery != null)
        {
            return Map(existingDelivery, existingDelivery.DestinationFacility?.Name, existingDelivery.OriginFacility?.Name);
        }

        var now = DateTime.UtcNow;

        var delivery = new Delivery
        {
            Id = Guid.NewGuid(),
            SourceType = DeliverySourceType.Redistribution,
            TransferRequestId = transferRequestId,
            OriginFacilityId = transfer.SourceFacilityId,
            DestinationFacilityId = transfer.DestinationFacilityId,
            Status = transfer.Status == TransferStatus.Dispatched ? DeliveryStatus.Dispatched : DeliveryStatus.Pending,
            TrackingNumber = $"TRK-TR-{transfer.TransferNumber}",
            Notes = Normalize(notes) ?? transfer.Notes,
            EstimatedDistanceKm = transfer.EstimatedDistanceKm,
            EstimatedDurationMinutes = transfer.EstimatedDurationMinutes,
            RoutingProvider = transfer.RoutingProvider,
            LastLatitude = transfer.LastLatitude,
            LastLongitude = transfer.LastLongitude,
            LastLocationAt = transfer.LastLocationAt,
            DispatchedAt = transfer.DispatchedAt,
            CreatedAt = now,
            UpdatedAt = now
        };

        // If transfer has source and destination facilities, calculate route geometry if missing
        if (_routingService != null && transfer.SourceFacility != null && transfer.DestinationFacility != null)
        {
            try
            {
                var route = await _routingService.CalculateRouteAsync(transfer.SourceFacility, transfer.DestinationFacility, cancellationToken);
                if (route != null)
                {
                    delivery.EstimatedDistanceKm = route.DistanceKm;
                    delivery.EstimatedDurationMinutes = route.DurationMinutes;
                    delivery.RoutingProvider = route.Provider;
                    delivery.RoutePolyline = route.PolylineGeometry;
                }
            }
            catch (Exception ex)
            {
                _logger?.LogWarning(ex, "Failed to compute route for transfer delivery for Transfer {TransferRequestId}", transferRequestId);
            }
        }

        _db.Deliveries.Add(delivery);
        await _db.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "DELIVERY_CREATED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                details: new
                {
                    sourceType = "Redistribution",
                    transferRequestId,
                    trackingNumber = delivery.TrackingNumber,
                    distanceKm = delivery.EstimatedDistanceKm
                },
                cancellationToken: cancellationToken);
        }

        var response = Map(delivery, transfer.DestinationFacility?.Name, transfer.SourceFacility?.Name);

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryStatusChangedAsync(response, cancellationToken);
        }

        return response;
    }

    public async Task<DeliveryResponse?> GetByPurchaseOrderAsync(
        Guid purchaseOrderId,
        CancellationToken cancellationToken)
    {
        var delivery = await _db.Deliveries
            .AsNoTracking()
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .Where(x => x.PurchaseOrderId == purchaseOrderId)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        return delivery == null ? null : Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);
    }

    public async Task<DeliveryResponse?> GetByTransferRequestAsync(
        Guid transferRequestId,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _db.Deliveries
            .AsNoTracking()
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .Where(x => x.TransferRequestId == transferRequestId)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        return delivery == null ? null : Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);
    }

    public async Task<DeliveryResponse?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _db.Deliveries
            .AsNoTracking()
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        return delivery == null ? null : Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);
    }

    public async Task<PagedResponse<DeliveryResponse>> GetDeliveriesAsync(
        int page = 1,
        int pageSize = 20,
        DeliverySourceType? sourceType = null,
        DeliveryStatus? status = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize > 0 ? pageSize : Constants.DefaultPageSize, 1, Constants.MaxPageSize);

        var query = _db.Deliveries
            .AsNoTracking()
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .AsQueryable();

        if (sourceType.HasValue)
        {
            query = query.Where(x => x.SourceType == sourceType.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(x => x.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(x =>
                (x.TrackingNumber != null && x.TrackingNumber.ToLower().Contains(term)) ||
                (x.Notes != null && x.Notes.ToLower().Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(x => x.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var dtos = items.Select(x => Map(x, x.DestinationFacility?.Name, x.OriginFacility?.Name)).ToList();

        return new PagedResponse<DeliveryResponse>(dtos, total, page, pageSize);
    }

    public async Task<DeliveryResponse> UpdateStatusAsync(
        Guid id,
        DeliveryStatus status,
        DeliveryRequest? request,
        CancellationToken cancellationToken)
    {
        var delivery = await _db.Deliveries
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .Include(x => x.PurchaseOrder)
                .ThenInclude(x => x!.Items)
            .FirstOrDefaultAsync(
                x => x.Id == id,
                cancellationToken);

        if (delivery is null)
            throw new ProcurementException(
                "DELIVERY_NOT_FOUND",
                "Delivery was not found.");

        if (delivery.Status == DeliveryStatus.Delivered)
            throw new ProcurementException(
                "DELIVERY_ALREADY_COMPLETED",
                "A completed delivery cannot change status.");

        if (delivery.Status == DeliveryStatus.Cancelled)
            throw new ProcurementException(
                "DELIVERY_CANCELLED",
                "A cancelled delivery cannot change status.");

        var previousStatus = delivery.Status;

        if (status == DeliveryStatus.Delivered)
        {
            var now = DateTime.UtcNow;
            delivery.DeliveredAt = now;

            if (delivery.SourceType == DeliverySourceType.Procurement && delivery.PurchaseOrder != null)
            {
                if (request?.Items is null || request.Items.Count == 0)
                    throw new ProcurementException(
                        "DELIVERY_ITEMS_REQUIRED",
                        "Received inventory details are required when marking a delivery as delivered.");

                await ReceiveDeliveryStockAsync(
                    delivery.PurchaseOrder,
                    request.Items,
                    cancellationToken);

                delivery.PurchaseOrder.ReceivedAt = now;
                delivery.PurchaseOrder.Status = PurchaseOrderStatus.Received;
            }
        }
        else if (status == DeliveryStatus.Dispatched)
        {
            delivery.DispatchedAt ??= DateTime.UtcNow;
        }

        delivery.Status = status;
        delivery.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "DELIVERY_STATUS_CHANGED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                beforeState: previousStatus.ToString(),
                afterState: status.ToString(),
                details: new { deliveryId = delivery.Id, status = status.ToString() },
                cancellationToken: cancellationToken);
        }

        var response = Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryStatusChangedAsync(response, cancellationToken);
        }

        return response;
    }

    public async Task<DeliveryResponse> UpdateLocationAsync(
        Guid id,
        double latitude,
        double longitude,
        double? speed = null,
        double? heading = null,
        CancellationToken cancellationToken = default)
    {
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
            throw new ProcurementException("INVALID_COORDINATES", "Coordinates are out of range [-90..90, -180..180].");

        var delivery = await _db.Deliveries
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (delivery == null)
            throw new ProcurementException("DELIVERY_NOT_FOUND", "Delivery was not found.");

        if (delivery.Status == DeliveryStatus.Delivered || delivery.Status == DeliveryStatus.Cancelled)
            throw new ProcurementException("INVALID_DELIVERY_STATE", $"Cannot update GPS coordinates for {delivery.Status} delivery.");

        var now = DateTime.UtcNow;
        delivery.LastLatitude = latitude;
        delivery.LastLongitude = longitude;
        delivery.LastLocationAt = now;
        delivery.UpdatedAt = now;

        // Auto-advance to InTransit if still Pending or Dispatched
        if (delivery.Status == DeliveryStatus.Pending || delivery.Status == DeliveryStatus.Dispatched)
        {
            delivery.Status = DeliveryStatus.InTransit;
        }

        // Synchronize redistribution transfer if attached
        if (delivery.TransferRequestId.HasValue)
        {
            var transfer = await _db.TransferRequests.FirstOrDefaultAsync(t => t.Id == delivery.TransferRequestId.Value, cancellationToken);
            if (transfer != null)
            {
                transfer.LastLatitude = latitude;
                transfer.LastLongitude = longitude;
                transfer.LastLocationAt = now;
                transfer.UpdatedAt = now;
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        var telemetryUpdate = new TransferLocationUpdateDto
        {
            TransferId = delivery.TransferRequestId ?? delivery.Id,
            Latitude = latitude,
            Longitude = longitude,
            Speed = speed,
            Heading = heading,
            Timestamp = now
        };

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryLocationUpdatedAsync(telemetryUpdate, cancellationToken);

            if (delivery.TransferRequestId.HasValue)
            {
                await _notificationService.BroadcastLocationUpdatedAsync(telemetryUpdate, cancellationToken);
            }
        }

        return Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);
    }

    public async Task<RouteResponse> GetRouteAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _db.Deliveries
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (delivery == null)
            throw new ProcurementException("DELIVERY_NOT_FOUND", "Delivery was not found.");

        // If route is already saved on delivery record
        if (delivery.EstimatedDistanceKm.HasValue && !string.IsNullOrEmpty(delivery.RoutePolyline))
        {
            return new RouteResponse
            {
                SourceFacilityId = delivery.OriginFacilityId ?? Guid.Empty,
                SourceFacilityName = delivery.OriginFacility?.Name ?? "Origin",
                SourceLatitude = delivery.OriginFacility?.Latitude ?? 0,
                SourceLongitude = delivery.OriginFacility?.Longitude ?? 0,
                DestinationFacilityId = delivery.DestinationFacilityId ?? Guid.Empty,
                DestinationFacilityName = delivery.DestinationFacility?.Name ?? "Destination",
                DestinationLatitude = delivery.DestinationFacility?.Latitude ?? 0,
                DestinationLongitude = delivery.DestinationFacility?.Longitude ?? 0,
                DistanceKm = delivery.EstimatedDistanceKm.Value,
                DurationMinutes = delivery.EstimatedDurationMinutes ?? 0,
                Provider = delivery.RoutingProvider ?? "StoredRoute",
                IsFallback = false,
                PolylineGeometry = delivery.RoutePolyline
            };
        }

        // Otherwise compute using RoutingService
        if (_routingService != null && delivery.OriginFacility != null && delivery.DestinationFacility != null)
        {
            var route = await _routingService.CalculateRouteAsync(delivery.OriginFacility, delivery.DestinationFacility, cancellationToken);
            delivery.EstimatedDistanceKm = route.DistanceKm;
            delivery.EstimatedDurationMinutes = route.DurationMinutes;
            delivery.RoutingProvider = route.Provider;
            delivery.RoutePolyline = route.PolylineGeometry;
            await _db.SaveChangesAsync(cancellationToken);
            return route;
        }

        return new RouteResponse
        {
            DistanceKm = delivery.EstimatedDistanceKm ?? 0,
            DurationMinutes = delivery.EstimatedDurationMinutes ?? 0,
            Provider = "Fallback",
            IsFallback = true
        };
    }

    public async Task<DeliveryResponse> DispatchDeliveryAsync(
        Guid id,
        string? notes = null,
        string? carrierName = null,
        string? trackingNumber = null,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _db.Deliveries
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (delivery == null)
            throw new ProcurementException("DELIVERY_NOT_FOUND", "Delivery was not found.");

        if (delivery.Status == DeliveryStatus.Delivered || delivery.Status == DeliveryStatus.Cancelled)
            throw new ProcurementException("INVALID_DELIVERY_STATE", $"Cannot dispatch a {delivery.Status} delivery.");

        var now = DateTime.UtcNow;
        delivery.Status = DeliveryStatus.Dispatched;
        delivery.DispatchedAt = now;
        delivery.UpdatedAt = now;

        if (!string.IsNullOrWhiteSpace(trackingNumber))
            delivery.TrackingNumber = trackingNumber.Trim();

        if (!string.IsNullOrWhiteSpace(notes))
            delivery.Notes = notes.Trim();

        if (delivery.TransferRequestId.HasValue)
        {
            var transfer = await _db.TransferRequests.FirstOrDefaultAsync(t => t.Id == delivery.TransferRequestId.Value, cancellationToken);
            if (transfer != null && transfer.Status != TransferStatus.Dispatched && transfer.Status != TransferStatus.InTransit)
            {
                transfer.Status = TransferStatus.Dispatched;
                transfer.DispatchedAt = now;
                transfer.UpdatedAt = now;
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "DELIVERY_DISPATCHED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                details: new { carrier = carrierName, trackingNumber = delivery.TrackingNumber },
                cancellationToken: cancellationToken);
        }

        var response = Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryStatusChangedAsync(response, cancellationToken);
        }

        return response;
    }

    public async Task<DeliveryResponse> CancelDeliveryAsync(
        Guid id,
        string? reason = null,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _db.Deliveries
            .Include(x => x.OriginFacility)
            .Include(x => x.DestinationFacility)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (delivery == null)
            throw new ProcurementException("DELIVERY_NOT_FOUND", "Delivery was not found.");

        if (delivery.Status == DeliveryStatus.Delivered)
            throw new ProcurementException("INVALID_DELIVERY_STATE", "Cannot cancel an already completed delivery.");

        delivery.Status = DeliveryStatus.Cancelled;
        delivery.UpdatedAt = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(reason))
            delivery.Notes = string.IsNullOrWhiteSpace(delivery.Notes) ? $"Cancelled: {reason}" : $"{delivery.Notes} (Cancelled: {reason})";

        await _db.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "DELIVERY_CANCELLED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                reason: reason,
                cancellationToken: cancellationToken);
        }

        var response = Map(delivery, delivery.DestinationFacility?.Name, delivery.OriginFacility?.Name);

        if (_notificationService != null)
        {
            await _notificationService.BroadcastDeliveryStatusChangedAsync(response, cancellationToken);
        }

        return response;
    }

    private async Task ReceiveDeliveryStockAsync(
        PurchaseOrder purchaseOrder,
        IReadOnlyList<DeliveryItemRequest> receivedItems,
        CancellationToken cancellationToken)
    {
        if (receivedItems.Count != purchaseOrder.Items.Count)
            throw new ProcurementException(
                "DELIVERY_ITEM_MISMATCH",
                "Received delivery items must match the purchase order items.");

        foreach (var purchaseOrderItem in purchaseOrder.Items)
        {
            var receivedItem = receivedItems
                .SingleOrDefault(x => x.MedicineId == purchaseOrderItem.MedicineId);

            if (receivedItem is null)
                throw new ProcurementException(
                    "DELIVERY_ITEM_MISSING",
                    $"Received details are missing for medicine '{purchaseOrderItem.MedicineId}'.");

            if (receivedItem.Quantity != purchaseOrderItem.RequestedQuantity)
                throw new ProcurementException(
                    "DELIVERY_QUANTITY_MISMATCH",
                    $"Received quantity for medicine '{purchaseOrderItem.MedicineId}' must match the purchase order quantity.");

            var receiveRequest = new ReceiveStockRequest(
                purchaseOrderItem.MedicineId,
                purchaseOrder.FacilityId,
                receivedItem.BatchNumber,
                receivedItem.Quantity,
                receivedItem.ExpiryDateUtc,
                receivedItem.ManufacturingDateUtc);

            await _inventoryService.ReceiveAsync(
                receiveRequest,
                cancellationToken);
        }
    }

    private static string? Normalize(string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
    }

    private static DeliveryResponse Map(Delivery delivery, string? destFacilityName = null, string? originFacilityName = null)
    {
        return new DeliveryResponse(
            delivery.Id,
            delivery.PurchaseOrderId,
            delivery.Status.ToString(),
            delivery.ExpectedAt,
            delivery.DeliveredAt,
            delivery.TrackingNumber,
            delivery.Notes,
            delivery.CreatedAt,
            delivery.UpdatedAt)
        {
            SourceType = delivery.SourceType.ToString(),
            TransferRequestId = delivery.TransferRequestId,
            OriginFacilityId = delivery.OriginFacilityId,
            OriginFacilityName = originFacilityName,
            DestinationFacilityId = delivery.DestinationFacilityId,
            DestinationFacilityName = destFacilityName,
            EstimatedDistanceKm = delivery.EstimatedDistanceKm,
            EstimatedDurationMinutes = delivery.EstimatedDurationMinutes,
            RoutingProvider = delivery.RoutingProvider,
            RoutePolyline = delivery.RoutePolyline,
            LastLatitude = delivery.LastLatitude,
            LastLongitude = delivery.LastLongitude,
            LastLocationAt = delivery.LastLocationAt,
            AssignedCourierId = delivery.AssignedCourierId,
            DispatchedAt = delivery.DispatchedAt
        };
    }
}
