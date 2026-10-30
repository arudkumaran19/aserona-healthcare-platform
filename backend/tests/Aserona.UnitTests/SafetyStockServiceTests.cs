using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Demand.DTOs;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Features.Demand.Services;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

public sealed class SafetyStockServiceTests
{
    private readonly AseronaDbContext _db;
    private readonly SafetyStockService _service;

    private readonly Guid _facilityId = Guid.NewGuid();
    private readonly Guid _medicineId = Guid.NewGuid();

    public SafetyStockServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"SafetyStockDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _service = new SafetyStockService(_db, NullLogger<SafetyStockService>.Instance);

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

        var medicine = new Medicine
        {
            Id = _medicineId,
            Code = "MED-PARAC",
            Name = "Paracetamol 500mg",
            IsActive = true
        };

        var rule = new ReorderRule
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            LeadTimeDays = 9,
            MinimumStock = 100,
            ReorderPoint = 300,
            SafetyStock = 150
        };

        _db.Facilities.Add(facility);
        _db.Medicines.Add(medicine);
        _db.ReorderRules.Add(rule);
        _db.SaveChanges();
    }

    [Fact]
    public void CalculateDemandStatistics_CalculatesMeanAndSampleStdDevAccurately()
    {
        // Series of 5 daily usages: 10, 12, 14, 16, 18
        // Mean = 14
        // Variance = (16 + 4 + 0 + 4 + 16) / 4 = 40 / 4 = 10
        // StdDev = sqrt(10) ≈ 3.162277
        var series = new List<decimal> { 10m, 12m, 14m, 16m, 18m };

        var (mean, stdDev) = SafetyStockService.CalculateDemandStatistics(series);

        Assert.Equal(14m, mean);
        Assert.True(Math.Abs(stdDev - 3.162277m) < 0.001m);
    }

    [Fact]
    public async Task AnalyzeSafetyStock_StrictlyExcludesQuarantinedAndReservedStockFromAvailable()
    {
        // Arrange
        // Total on hand: 1000
        // Reserved: 200
        // Quarantined: 300
        // Expected Available = 1000 - 200 - 300 = 500
        var balance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            QuantityOnHand = 1000,
            QuantityReserved = 200,
            QuantityQuarantined = 300
        };

        _db.InventoryBalances.Add(balance);

        // Also add a quarantined batch in MedicineBatches
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            BatchNumber = "Q-BATCH",
            QuantityOnHand = 300,
            IsQuarantined = true,
            ExpiryDateUtc = DateTime.UtcNow.AddMonths(6),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-2)
        };
        _db.MedicineBatches.Add(batch);

        // Consumption: 10 units each day for 10 days
        for (int i = 1; i <= 10; i++)
        {
            _db.ConsumptionRecords.Add(new ConsumptionRecord
            {
                Id = Guid.NewGuid(),
                FacilityId = _facilityId,
                MedicineId = _medicineId,
                QuantityUsed = 10,
                ConsumptionDate = DateTime.UtcNow.AddDays(-i)
            });
        }
        await _db.SaveChangesAsync();

        // Act
        var result = await _service.AnalyzeSafetyStockAsync(_facilityId, _medicineId);

        // Assert
        Assert.Equal(1000, result.CurrentOnHand);
        Assert.Equal(200, result.CurrentReserved);
        Assert.Equal(300, result.CurrentQuarantined);
        Assert.Equal(500, result.AvailableStock);
    }

    [Fact]
    public async Task AnalyzeSafetyStock_FlagsReplenishmentWhenStockBelowReorderPoint()
    {
        // Arrange
        // Available stock = 50, but daily consumption = 50
        // Over 9 days lead time, D_LT = 450, so ROP will be > 450.
        // Therefore ReplenishmentRequired must be true.
        var balance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            QuantityOnHand = 50,
            QuantityReserved = 0,
            QuantityQuarantined = 0
        };
        _db.InventoryBalances.Add(balance);

        for (int i = 1; i <= 5; i++)
        {
            _db.ConsumptionRecords.Add(new ConsumptionRecord
            {
                Id = Guid.NewGuid(),
                FacilityId = _facilityId,
                MedicineId = _medicineId,
                QuantityUsed = 50,
                ConsumptionDate = DateTime.UtcNow.AddDays(-i)
            });
        }
        await _db.SaveChangesAsync();

        // Act
        var result = await _service.AnalyzeSafetyStockAsync(_facilityId, _medicineId);

        // Assert
        Assert.True(result.ReplenishmentRequired);
        Assert.True(result.AvailableStock < result.RecommendedReorderPoint);
        Assert.Contains(result.RecommendedAction, new[] { "REORDER_SUPPLIER", "REDISTRIBUTE" });
    }
}

