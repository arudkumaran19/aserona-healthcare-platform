namespace Aserona.UnitTests;

using System;
using System.Text;
using System.Threading.Tasks;
using FluentAssertions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.Reporting.DTOs;
using Aserona.Api.Features.Reporting.Services;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Features.Inventory.Models;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using MedicineBatch = Aserona.Api.Features.Inventory.Models.MedicineBatch;
using InventoryBalance = Aserona.Api.Features.Inventory.Models.InventoryBalance;
using Microsoft.EntityFrameworkCore;
using Xunit;

public class ReportingServiceTests : IDisposable
{
    private static readonly Guid FacilityA = Guid.Parse("f1000000-0000-0000-0000-000000000001");
    private static readonly Guid FacilityB = Guid.Parse("f2000000-0000-0000-0000-000000000002");
    private static readonly Guid MedParacetamol = Guid.Parse("a1000000-0000-0000-0000-000000000001");
    private static readonly Guid MedAmoxicillin = Guid.Parse("a2000000-0000-0000-0000-000000000002");

    private readonly AseronaDbContext _db;
    private readonly ReportingService _service;

    public ReportingServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase($"aserona-reporting-{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _service = new ReportingService(_db);
    }

    public void Dispose() => _db.Dispose();

    private async Task SeedDataAsync()
    {
        _db.Facilities.AddRange(
            new Facility { Id = FacilityA, Name = "Colombo General Hospital", IsActive = true },
            new Facility { Id = FacilityB, Name = "Kandy Base Hospital", IsActive = true }
        );

        _db.Medicines.AddRange(
            new Medicine { Id = MedParacetamol, Name = "Paracetamol 500mg", MinimumStockLevel = 100, IsActive = true },
            new Medicine { Id = MedAmoxicillin, Name = "Amoxicillin 250mg", MinimumStockLevel = 50, IsActive = true }
        );

        _db.InventoryBalances.AddRange(
            new InventoryBalance
            {
                Id = Guid.NewGuid(),
                FacilityId = FacilityA,
                MedicineId = MedParacetamol,
                QuantityOnHand = 150,
                QuantityReserved = 20,
                UpdatedAtUtc = DateTime.UtcNow
            },
            new InventoryBalance
            {
                Id = Guid.NewGuid(),
                FacilityId = FacilityB,
                MedicineId = MedAmoxicillin,
                QuantityOnHand = 30, // Below minimum threshold (low stock)
                QuantityReserved = 5,
                UpdatedAtUtc = DateTime.UtcNow
            }
        );

        _db.ShortageAlerts.Add(new ShortageAlert
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityB,
            MedicineId = MedAmoxicillin,
            RiskLevel = "HIGH",
            Status = "OPEN",
            GeneratedAt = DateTime.UtcNow
        });

        _db.MedicineBatches.Add(new MedicineBatch
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityA,
            MedicineId = MedParacetamol,
            BatchNumber = "BATCH-001",
            QuantityOnHand = 50,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(30), // Expiring in 30 days
            ManufacturingDateUtc = DateTime.UtcNow.AddDays(-180)
        });

        _db.TransferRequests.Add(new TransferRequest
        {
            Id = Guid.NewGuid(),
            TransferNumber = "TR-001",
            SourceFacilityId = FacilityA,
            DestinationFacilityId = FacilityB,
            MedicineId = MedParacetamol,
            Quantity = 40,
            Status = TransferStatus.Draft,
            RequestedByUserId = Guid.NewGuid()
        });

        _db.PurchaseOrders.Add(new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityA,
            SupplierId = Guid.NewGuid(),
            Status = PurchaseOrderStatus.Draft,
            RequestedAt = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
    }

    [Fact]
    public async Task GetOperationalSummaryAsync_ReturnsAggregates_FromActualDatabaseRecords()
    {
        await SeedDataAsync();

        var report = await _service.GetOperationalSummaryAsync(null, null);

        report.Should().NotBeNull();
        report.TotalMedicinesTracked.Should().Be(2);
        report.TotalStockOnHand.Should().Be(180);
        report.TotalStockReserved.Should().Be(25);
        report.AvailableStock.Should().Be(155);
        report.CriticalShortagesCount.Should().Be(1);
        report.LowStockCount.Should().Be(1);
        report.ExpiringBatchesCount.Should().Be(1);
        report.ActiveTransferRequests.Should().Be(1);
        report.PendingProcurementOrders.Should().Be(1);
        report.DataFreshness.Should().Contain("Real-time");
    }

    [Fact]
    public async Task GetOperationalSummaryAsync_WithFacilityFilter_ScopesCorrectly()
    {
        await SeedDataAsync();

        var reportA = await _service.GetOperationalSummaryAsync(FacilityA, null);

        reportA.FacilityName.Should().Be("Colombo General Hospital");
        reportA.TotalMedicinesTracked.Should().Be(1);
        reportA.TotalStockOnHand.Should().Be(150);
        reportA.AvailableStock.Should().Be(130);
        reportA.CriticalShortagesCount.Should().Be(0); // Shortage was at Facility B
    }

    [Fact]
    public async Task ExportInventoryCsvAsync_Neutralizes_FormulaInjection()
    {
        _db.Facilities.Add(new Facility { Id = FacilityA, Name = "+FacilityFormula", IsActive = true });
        _db.Medicines.Add(new Medicine { Id = MedParacetamol, Name = "=SUM(A1:A10)", MinimumStockLevel = 10, IsActive = true });
        _db.InventoryBalances.Add(new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = FacilityA,
            MedicineId = MedParacetamol,
            QuantityOnHand = 100,
            QuantityReserved = 0
        });
        await _db.SaveChangesAsync();

        var bytes = await _service.ExportInventoryCsvAsync(new ReportFilter(FacilityA), null);
        var csv = Encoding.UTF8.GetString(bytes);

        // Assert formula prefixes are neutralized with leading single quotes
        csv.Should().Contain("'=SUM(A1:A10)");
        csv.Should().Contain("'+FacilityFormula");
    }

    [Fact]
    public async Task GetOperationalSummaryAsync_WithEmptyDatabase_ReturnsSafeZeroedSummary()
    {
        var report = await _service.GetOperationalSummaryAsync(null, null);

        report.TotalMedicinesTracked.Should().Be(0);
        report.TotalStockOnHand.Should().Be(0);
        report.AvailableStock.Should().Be(0);
        report.CriticalShortagesCount.Should().Be(0);
        report.ExpiringBatchesCount.Should().Be(0);
        report.Caveats.Should().NotBeEmpty();
    }
}
