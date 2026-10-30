using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

public sealed class AsnVerificationServiceTests
{
    private readonly AseronaDbContext _db;
    private readonly AsnVerificationService _service;

    private readonly Guid _facilityId = Guid.NewGuid();
    private readonly Guid _supplierId = Guid.NewGuid();
    private readonly Guid _medicineId = Guid.NewGuid();
    private readonly Guid _poId = Guid.NewGuid();
    private readonly Guid _deliveryId = Guid.NewGuid();

    public AsnVerificationServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"AsnVerificationDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        var inventoryService = new InventoryService(_db, null);
        _service = new AsnVerificationService(_db, inventoryService, NullLogger<AsnVerificationService>.Instance);

        SeedTestData();
    }

    private void SeedTestData()
    {
        var facility = new Facility
        {
            Id = _facilityId,
            Name = "Colombo General Hospital",
            Code = "CGH-01",
            Latitude = 6.9271,
            Longitude = 79.8612,
            IsActive = true
        };

        var supplier = new Supplier
        {
            Id = _supplierId,
            Name = "State Pharmaceuticals Manufacturing",
            Email = "supply@spmc.gov.lk",
            IsActive = true
        };

        var medicine = new Medicine
        {
            Id = _medicineId,
            Code = "MED-CEFTR",
            Name = "Ceftriaxone 1g Injection",
            IsActive = true
        };

        var po = new PurchaseOrder
        {
            Id = _poId,
            FacilityId = _facilityId,
            SupplierId = _supplierId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow.AddDays(-3)
        };

        var poItem = new PurchaseOrderItem
        {
            Id = Guid.NewGuid(),
            PurchaseOrderId = _poId,
            MedicineId = _medicineId,
            RequestedQuantity = 500,
            UnitPrice = 250m
        };
        po.Items.Add(poItem);

        var delivery = new Delivery
        {
            Id = _deliveryId,
            PurchaseOrderId = _poId,
            DestinationFacilityId = _facilityId,
            TrackingNumber = "ASN-TRACK-9999",
            Status = DeliveryStatus.Dispatched,
            DispatchedAt = DateTime.UtcNow.AddHours(-4)
        };

        _db.Facilities.Add(facility);
        _db.Suppliers.Add(supplier);
        _db.Medicines.Add(medicine);
        _db.PurchaseOrders.Add(po);
        _db.Deliveries.Add(delivery);
        _db.SaveChanges();
    }

    [Fact]
    public async Task VerifyAsnShipment_DoesNotMutateInventory_AndDetectsDiscrepancies()
    {
        // Arrange: Scanned shipment has only 300 units (expected 500)
        var scanned = new List<ScannedAsnItemDto>
        {
            new(
                MedicineId: _medicineId,
                MedicineCode: "MED-CEFTR",
                BatchNumber: "CEF-2026-X1",
                ExpiryDateUtc: DateTime.UtcNow.AddMonths(18),
                ManufacturingDateUtc: DateTime.UtcNow.AddMonths(-1),
                ScannedQuantity: 300)
        };

        // Act
        var result = await _service.VerifyAsnShipmentAsync("ASN-TRACK-9999", scanned);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("ASN-TRACK-9999", result.TrackingNumber);
        Assert.Single(result.Discrepancies);
        Assert.Equal(AsnDiscrepancyType.QuantityMismatch, result.Discrepancies[0].DiscrepancyType);

        // Invariant: Verify NO inventory balance exists or was changed!
        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId);
        Assert.Null(balance);
    }

    [Fact]
    public async Task ConfirmPhysicalReceiving_SupplierRole_ThrowsUnauthorizedAccessException()
    {
        // Arrange
        var request = new ConfirmAsnReceiptRequest(
            DeliveryId: _deliveryId,
            ReceivedItems: new List<ScannedAsnItemDto>
            {
                new(_medicineId, "MED-CEFTR", "BATCH-101", DateTime.UtcNow.AddMonths(18), DateTime.UtcNow.AddMonths(-1), 500)
            });

        // Act & Assert: Supplier role cannot confirm receiving on hospital inventory!
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            _service.ConfirmPhysicalReceivingAsync(request, Guid.NewGuid(), "SupplierOfficer"));
    }

    [Fact]
    public async Task ConfirmPhysicalReceiving_AuthorizedHospitalStaff_UpdatesInventoryAndCompletesLifecycle()
    {
        // Arrange
        var request = new ConfirmAsnReceiptRequest(
            DeliveryId: _deliveryId,
            ReceivedItems: new List<ScannedAsnItemDto>
            {
                new(_medicineId, "MED-CEFTR", "BATCH-101", DateTime.UtcNow.AddMonths(18), DateTime.UtcNow.AddMonths(-1), 500)
            },
            InspectionNotes: "Physical shipment received intact with cold seal unbroken.");

        // Act
        var response = await _service.ConfirmPhysicalReceivingAsync(request, Guid.NewGuid(), "OperationalStaff");

        // Assert
        Assert.Equal("DELIVERED", response.Status);
        Assert.Equal(500, response.TotalUnitsReceived);
        Assert.Equal(1, response.ReceivedBatchesCount);

        // Verify Inventory balance updated
        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId);
        Assert.NotNull(balance);
        Assert.Equal(500, balance.QuantityOnHand);
        Assert.Equal(500, balance.AvailableQuantity);

        // Verify Batch created
        var batch = await _db.MedicineBatches.FirstOrDefaultAsync(b => b.BatchNumber == "BATCH-101");
        Assert.NotNull(batch);
        Assert.Equal(500, batch.QuantityOnHand);

        // Verify Delivery and PO status
        var delivery = await _db.Deliveries.FindAsync(_deliveryId);
        Assert.NotNull(delivery);
        Assert.Equal(DeliveryStatus.Delivered, delivery.Status);
        Assert.NotNull(delivery.DeliveredAt);

        var po = await _db.PurchaseOrders.FindAsync(_poId);
        Assert.NotNull(po);
        Assert.Equal(PurchaseOrderStatus.Received, po.Status);
        Assert.NotNull(po.ReceivedAt);
    }
}
