using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Aserona.Api.Common.Audit;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Procurement;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Hubs;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Tests;

public sealed class Phase8SharedDeliveryTests
{
    private sealed class MockRoutingService : IRoutingService
    {
        public Task<RouteResponse> CalculateRouteAsync(Facility source, Facility destination, CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                SourceFacilityId = source.Id,
                SourceFacilityName = source.Name,
                DestinationFacilityId = destination.Id,
                DestinationFacilityName = destination.Name,
                DistanceKm = 42.5m,
                DurationMinutes = 55m,
                Provider = "OpenRouteService",
                IsFallback = false,
                PolylineGeometry = "_p~iF~ps|U_ulLnnqC_mqNvxq`@"
            });
        }

        public Task<RouteResponse> CalculateRouteCoordinatesAsync(
            double sourceLat, double sourceLon, double destLat, double destLon,
            string sourceName = "", string destName = "", Guid? sourceId = null, Guid? destId = null,
            CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                SourceFacilityId = sourceId ?? Guid.Empty,
                SourceFacilityName = sourceName,
                DestinationFacilityId = destId ?? Guid.Empty,
                DestinationFacilityName = destName,
                DistanceKm = 18.2m,
                DurationMinutes = 25m,
                Provider = "OpenRouteService",
                IsFallback = false,
                PolylineGeometry = "k~m`E`y`mU_ulLnnqC"
            });
        }
    }

    private sealed class MockNotificationService : ITransferNotificationService
    {
        public List<DeliveryResponse> StatusBroadcasts { get; } = new();
        public List<TransferLocationUpdateDto> LocationBroadcasts { get; } = new();

        public Task BroadcastStatusChangedAsync(TransferResponse transfer, CancellationToken ct = default) => Task.CompletedTask;
        public Task BroadcastLocationUpdatedAsync(TransferLocationUpdateDto location, CancellationToken ct = default) => Task.CompletedTask;
        public Task BroadcastNotificationCreatedAsync(TransferNotificationResponse notification, CancellationToken ct = default) => Task.CompletedTask;
        public Task BroadcastTaskAssignedAsync(string officerId, TransferResponse transfer, CancellationToken ct = default) => Task.CompletedTask;

        public Task BroadcastDeliveryStatusChangedAsync(DeliveryResponse delivery, CancellationToken ct = default)
        {
            StatusBroadcasts.Add(delivery);
            return Task.CompletedTask;
        }

        public Task BroadcastDeliveryLocationUpdatedAsync(TransferLocationUpdateDto location, CancellationToken ct = default)
        {
            LocationBroadcasts.Add(location);
            return Task.CompletedTask;
        }
    }

    private sealed class MockAuditService : IAuditService
    {
        public List<(string Action, string ResourceType, string? ResourceId)> AuditEvents { get; } = new();

        public Task LogAsync(
            string action, string resourceType, string? resourceId = null, string outcome = "SUCCESS",
            object? details = null, string? beforeState = null, string? afterState = null, string? reason = null,
            string? actorEmail = null, string? actorRole = null, string? correlationId = null,
            CancellationToken cancellationToken = default)
        {
            AuditEvents.Add((action, resourceType, resourceId));
            return Task.CompletedTask;
        }

        public Task<Common.PagedResponse<SystemAuditLog>> QueryLogsAsync(AuditLogQuery query, CancellationToken cancellationToken = default)
            => Task.FromResult(new Common.PagedResponse<SystemAuditLog>(new List<SystemAuditLog>(), 0, 1, 10));
        public Task<SystemAuditLog?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) => Task.FromResult<SystemAuditLog?>(null);
        public Task<AuditStatsResponse> GetStatsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(new AuditStatsResponse(0, 0, 0, 0, 0, DateTimeOffset.UtcNow));
        public Task<byte[]> ExportCsvAsync(AuditLogQuery query, CancellationToken cancellationToken = default) => Task.FromResult(Array.Empty<byte>());
    }

    private static (
        AseronaDbContext Db,
        DeliveryService DeliveryService,
        MockRoutingService RoutingService,
        MockNotificationService NotificationService,
        MockAuditService AuditService,
        Guid SupplierId,
        Guid Facility1Id,
        Guid Facility2Id,
        Guid MedicineId,
        Guid PurchaseOrderId,
        Guid TransferRequestId)
        CreateTestHarness()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        var db = new AseronaDbContext(options);

        var supplierId = Guid.NewGuid();
        var f1Id = Guid.NewGuid();
        var f2Id = Guid.NewGuid();
        var medId = Guid.NewGuid();
        var poId = Guid.NewGuid();
        var trId = Guid.NewGuid();

        db.Suppliers.Add(new Supplier
        {
            Id = supplierId,
            Name = "National Pharma Suppliers Ltd",
            ContactPerson = "John Doe",
            Email = "john@pharma.com",
            Phone = "0771234567",
            Address = "10 Industrial Zone, Colombo",
            LeadTimeDays = 3,
            IsActive = true
        });

        db.Facilities.AddRange(
            new Facility { Id = f1Id, Code = "COL-GEN", Name = "Colombo General Hospital", Latitude = 6.9271, Longitude = 79.8612, IsActive = true },
            new Facility { Id = f2Id, Code = "KAN-TCH", Name = "Kandy Teaching Hospital", Latitude = 7.2906, Longitude = 80.6337, IsActive = true }
        );

        db.Medicines.Add(new Aserona.Api.Features.Inventory.Models.Medicine
        {
            Id = medId,
            Code = "AMOX-500",
            Name = "Amoxicillin 500mg",
            Unit = "capsule",
            MinimumStockLevel = 100,
            IsActive = true
        });

        db.PurchaseOrders.Add(new PurchaseOrder
        {
            Id = poId,
            SupplierId = supplierId,
            FacilityId = f1Id,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow.AddDays(-2),
            ApprovedAt = DateTime.UtcNow.AddDays(-1),
            Items = new List<PurchaseOrderItem>
            {
                new() { Id = Guid.NewGuid(), PurchaseOrderId = poId, MedicineId = medId, RequestedQuantity = 500, UnitPrice = 12.5m }
            }
        });

        db.TransferRequests.Add(new TransferRequest
        {
            Id = trId,
            TransferNumber = "TR-202610-001",
            SourceFacilityId = f1Id,
            DestinationFacilityId = f2Id,
            Status = TransferStatus.Approved,
            Priority = TransferPriority.High,
            MedicineId = medId,
            Quantity = 200,
            EstimatedDistanceKm = 115.5m,
            EstimatedDurationMinutes = 180m,
            RoutingProvider = "OpenRouteService",
            CreatedAt = DateTime.UtcNow.AddHours(-3),
            UpdatedAt = DateTime.UtcNow.AddHours(-1),
            Items = new List<TransferItem>
            {
                new() { Id = Guid.NewGuid(), TransferRequestId = trId, MedicineId = medId, MedicineName = "Amoxicillin 500mg", RequestedQuantity = 200, AllocatedQuantity = 200, UnitOfMeasure = "capsule" }
            }
        });

        db.SaveChanges();

        var inventoryService = new InventoryService(db);
        var routingService = new MockRoutingService();
        var notificationService = new MockNotificationService();
        var auditService = new MockAuditService();

        var deliveryService = new DeliveryService(
            db,
            inventoryService,
            routingService,
            notificationService,
            auditService);

        return (db, deliveryService, routingService, notificationService, auditService, supplierId, f1Id, f2Id, medId, poId, trId);
    }

    [Fact]
    public async Task CreateAsync_Procurement_CreatesAuthoritativeDelivery_WithRouteAndAudit()
    {
        var (db, deliveryService, _, notificationService, auditService, _, f1Id, _, _, poId, _) = CreateTestHarness();

        var request = new DeliveryRequest(
            ExpectedAt: DateTime.UtcNow.AddDays(3),
            TrackingNumber: "TRK-PO-TEST-001",
            Notes: "Emergency antibiotic delivery",
            Items: null);

        var response = await deliveryService.CreateAsync(poId, request, default);

        Assert.Equal(poId, response.PurchaseOrderId);
        Assert.Equal("Procurement", response.SourceType);
        Assert.Equal("Pending", response.Status);
        Assert.Equal("TRK-PO-TEST-001", response.TrackingNumber);
        Assert.Equal(f1Id, response.DestinationFacilityId);
        Assert.NotNull(response.RoutePolyline);
        Assert.True(response.EstimatedDistanceKm > 0);

        // Verify persisted in PostgreSQL/DbContext
        var saved = await db.Deliveries.SingleAsync(d => d.PurchaseOrderId == poId);
        Assert.Equal(DeliverySourceType.Procurement, saved.SourceType);
        Assert.Equal(poId, saved.PurchaseOrderId);
        Assert.Null(saved.TransferRequestId);

        // Verify audit log generated
        Assert.Contains(auditService.AuditEvents, e => e.Action == "DELIVERY_CREATED" && e.ResourceType == "Delivery");

        // Verify real-time SignalR push triggered
        Assert.Contains(notificationService.StatusBroadcasts, b => b.Id == response.Id);
    }

    [Fact]
    public async Task CreateForTransferAsync_Redistribution_CreatesAuthoritativeDelivery_WithDistinctSourceType()
    {
        var (db, deliveryService, _, notificationService, auditService, _, f1Id, f2Id, _, _, trId) = CreateTestHarness();

        var response = await deliveryService.CreateForTransferAsync(trId, "Inter-hospital emergency transfer", default);

        Assert.Equal(trId, response.TransferRequestId);
        Assert.Null(response.PurchaseOrderId);
        Assert.Equal("Redistribution", response.SourceType);
        Assert.Equal("Pending", response.Status);
        Assert.Equal("TRK-TR-TR-202610-001", response.TrackingNumber);
        Assert.Equal(f1Id, response.OriginFacilityId);
        Assert.Equal(f2Id, response.DestinationFacilityId);
        Assert.Equal(42.5m, response.EstimatedDistanceKm);

        // Verify persisted
        var saved = await db.Deliveries.SingleAsync(d => d.TransferRequestId == trId);
        Assert.Equal(DeliverySourceType.Redistribution, saved.SourceType);
        Assert.Equal(trId, saved.TransferRequestId);
        Assert.Null(saved.PurchaseOrderId);

        // Verify audit and real-time broadcast
        Assert.Contains(auditService.AuditEvents, e => e.Action == "DELIVERY_CREATED");
        Assert.Contains(notificationService.StatusBroadcasts, b => b.Id == response.Id);
    }

    [Fact]
    public async Task CreateForTransferAsync_IsIdempotent_ReturnsExistingActiveDelivery_WithoutDuplication()
    {
        var (db, deliveryService, _, _, _, _, _, _, _, _, trId) = CreateTestHarness();

        var first = await deliveryService.CreateForTransferAsync(trId, "First call", default);
        var second = await deliveryService.CreateForTransferAsync(trId, "Repeated call", default);

        Assert.Equal(first.Id, second.Id);
        Assert.Equal(first.TrackingNumber, second.TrackingNumber);

        // Database must only have exactly 1 delivery record
        Assert.Equal(1, await db.Deliveries.CountAsync(d => d.TransferRequestId == trId));
    }

    [Fact]
    public async Task UpdateLocationAsync_UpdatesGPS_AndSynchronizesTransferRequest_AndBroadcasts()
    {
        var (db, deliveryService, _, notificationService, _, _, _, _, _, _, trId) = CreateTestHarness();

        var delivery = await deliveryService.CreateForTransferAsync(trId, "Transfer delivery", default);

        var lat = 7.0500;
        var lon = 80.1200;
        var speed = 48.5;
        var heading = 65.0;

        var updated = await deliveryService.UpdateLocationAsync(delivery.Id, lat, lon, speed, heading, default);

        Assert.Equal(lat, updated.LastLatitude);
        Assert.Equal(lon, updated.LastLongitude);
        Assert.Equal("InTransit", updated.Status);

        // Verify DB delivery updated
        var savedDelivery = await db.Deliveries.FindAsync(delivery.Id);
        Assert.NotNull(savedDelivery);
        Assert.Equal(lat, savedDelivery.LastLatitude);
        Assert.Equal(lon, savedDelivery.LastLongitude);
        Assert.Equal(DeliveryStatus.InTransit, savedDelivery.Status);

        // Verify TransferRequest synchronized
        var transfer = await db.TransferRequests.FindAsync(trId);
        Assert.NotNull(transfer);
        Assert.Equal(lat, transfer.LastLatitude);
        Assert.Equal(lon, transfer.LastLongitude);

        // Verify GPS telemetry broadcast
        Assert.Contains(notificationService.LocationBroadcasts, b => b.Latitude == lat && b.Longitude == lon);
    }

    [Fact]
    public async Task DispatchDeliveryAsync_AdvancesStatusToDispatched_AndSyncsDispatchedAt()
    {
        var (db, deliveryService, _, notificationService, auditService, _, _, _, _, _, trId) = CreateTestHarness();

        var delivery = await deliveryService.CreateForTransferAsync(trId, "Ready to dispatch", default);

        var dispatched = await deliveryService.DispatchDeliveryAsync(
            delivery.Id,
            notes: "Driver on the road",
            carrierName: "Aserona Fleet Colombo #4",
            trackingNumber: "TRK-EXP-0099",
            default);

        Assert.Equal("Dispatched", dispatched.Status);
        Assert.NotNull(dispatched.DispatchedAt);
        Assert.Equal("TRK-EXP-0099", dispatched.TrackingNumber);

        // Verify audit log
        Assert.Contains(auditService.AuditEvents, e => e.Action == "DELIVERY_DISPATCHED");
        Assert.Contains(notificationService.StatusBroadcasts, b => b.Status == "Dispatched");
    }

    [Fact]
    public async Task GetDeliveriesAsync_FiltersCorrectly_BySourceTypeAndStatus()
    {
        var (_, deliveryService, _, _, _, _, _, _, _, poId, trId) = CreateTestHarness();

        await deliveryService.CreateAsync(poId, new DeliveryRequest(null, "PO-DEL-1", null, null), default);
        await deliveryService.CreateForTransferAsync(trId, "TR-DEL-1", default);

        // All deliveries
        var all = await deliveryService.GetDeliveriesAsync(1, 10, default);
        Assert.Equal(2, all.TotalCount);

        // Filter by Procurement
        var procOnly = await deliveryService.GetDeliveriesAsync(1, 10, sourceType: DeliverySourceType.Procurement, cancellationToken: default);
        Assert.Equal(1, procOnly.TotalCount);
        Assert.Equal("Procurement", procOnly.Items[0].SourceType);

        // Filter by Redistribution
        var redisOnly = await deliveryService.GetDeliveriesAsync(1, 10, sourceType: DeliverySourceType.Redistribution, cancellationToken: default);
        Assert.Equal(1, redisOnly.TotalCount);
        Assert.Equal("Redistribution", redisOnly.Items[0].SourceType);
    }

    [Fact]
    public async Task CancelDeliveryAsync_CancelsDelivery_AndPreventsSubsequentMutations()
    {
        var (_, deliveryService, _, _, auditService, _, _, _, _, _, trId) = CreateTestHarness();

        var delivery = await deliveryService.CreateForTransferAsync(trId, "To be cancelled", default);

        var cancelled = await deliveryService.CancelDeliveryAsync(delivery.Id, "Vehicle breakdown, order reassigned", default);
        Assert.Equal("Cancelled", cancelled.Status);

        Assert.Contains(auditService.AuditEvents, e => e.Action == "DELIVERY_CANCELLED");

        // Attempting to send GPS to cancelled delivery must be rejected
        await Assert.ThrowsAsync<ProcurementException>(() =>
            deliveryService.UpdateLocationAsync(delivery.Id, 6.9, 79.9, null, null, default));
    }
}
