using System;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

public sealed class ColdChainServiceTests
{
    private readonly AseronaDbContext _db;
    private readonly ColdChainService _service;

    private readonly Guid _facilityId = Guid.NewGuid();
    private readonly Guid _medicineId = Guid.NewGuid();
    private readonly Guid _batchId = Guid.NewGuid();

    public ColdChainServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"ColdChainDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _service = new ColdChainService(_db, NullLogger<ColdChainService>.Instance);

        SeedTestData();
    }

    private void SeedTestData()
    {
        var facility = new Facility
        {
            Id = _facilityId,
            Name = "Colombo National Hospital",
            Code = "CNH-01",
            Latitude = 6.9271,
            Longitude = 79.8612,
            IsActive = true
        };

        var medicine = new Medicine
        {
            Id = _medicineId,
            Code = "MED-INSULIN",
            Name = "Insulin Glargine 100 IU/mL",
            RequiresRefrigeration = true,
            IsActive = true
        };

        var batch = new MedicineBatch
        {
            Id = _batchId,
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            BatchNumber = "INS-2026-001",
            QuantityOnHand = 400,
            IsQuarantined = false,
            ExpiryDateUtc = DateTime.UtcNow.AddMonths(12),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-1)
        };

        var balance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            QuantityOnHand = 400,
            QuantityReserved = 0,
            QuantityQuarantined = 0
        };

        _db.Facilities.Add(facility);
        _db.Medicines.Add(medicine);
        _db.MedicineBatches.Add(batch);
        _db.InventoryBalances.Add(balance);
        _db.SaveChanges();
    }

    [Fact]
    public async Task RecordObservation_WithinRange_IsNotExcursionAndDoesNotQuarantine()
    {
        // Arrange: 4.5°C within 2.0°C to 8.0°C
        var request = new RecordColdChainObservationRequest(
            FacilityId: _facilityId,
            MedicineId: _medicineId,
            MedicineBatchId: _batchId,
            StorageZone: "VaccineFridge-01",
            RecordedTemperature: 4.5m,
            MinThreshold: 2.0m,
            MaxThreshold: 8.0m,
            SensorId: "SENS-001",
            TelemetrySource: ColdChainTelemetrySource.LiveSensor);

        // Act
        var result = await _service.RecordObservationAsync(request, Guid.NewGuid());

        // Assert
        Assert.False(result.IsExcursion);
        var batch = await _db.MedicineBatches.FindAsync(_batchId);
        Assert.NotNull(batch);
        Assert.False(batch.IsQuarantined);
    }

    [Fact]
    public async Task RecordObservation_Excursion_FlagsExcursionAndTriggersAutomaticQuarantine()
    {
        // Arrange: 11.5°C exceeds 8.0°C max threshold
        var request = new RecordColdChainObservationRequest(
            FacilityId: _facilityId,
            MedicineId: _medicineId,
            MedicineBatchId: _batchId,
            StorageZone: "VaccineFridge-01",
            RecordedTemperature: 11.5m,
            MinThreshold: 2.0m,
            MaxThreshold: 8.0m,
            SensorId: "SENS-001",
            TelemetrySource: ColdChainTelemetrySource.LiveSensor);

        // Act
        var result = await _service.RecordObservationAsync(request, Guid.NewGuid());

        // Assert
        Assert.True(result.IsExcursion);

        // Verify batch state
        var batch = await _db.MedicineBatches.FindAsync(_batchId);
        Assert.NotNull(batch);
        Assert.True(batch.IsQuarantined);
        Assert.Contains("11.5", batch.QuarantineReason);

        // Verify inventory balance: Quarantined quantity is updated and AvailableQuantity drops
        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId);
        Assert.NotNull(balance);
        Assert.Equal(400, balance.QuantityQuarantined);
        Assert.Equal(0, balance.AvailableQuantity); // 400 - 0 - 400 = 0

        // Verify quarantine record
        var quarantines = await _service.GetActiveQuarantinesAsync(_facilityId);
        Assert.Single(quarantines);
        Assert.Equal("Quarantined", quarantines[0].Status);
    }

    [Fact]
    public async Task ResolveQuarantine_NonManagerRole_ThrowsUnauthorizedAccessException()
    {
        // Arrange: quarantine a batch
        var quarantine = await _service.QuarantineBatchAsync(new QuarantineBatchRequest(
            BatchId: _batchId,
            Reason: "Manual safety inspection"), Guid.NewGuid());

        // Act & Assert: OperationalStaff cannot resolve quarantine
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            _service.ResolveQuarantineAsync(
                quarantine.Id,
                new ResolveQuarantineRequest("RELEASED", "All tests passed"),
                Guid.NewGuid(),
                "OperationalStaff"));
    }

    [Fact]
    public async Task ResolveQuarantine_AuthorizedManager_ReleasesBatchAndRestoresAvailableInventory()
    {
        // Arrange
        var quarantine = await _service.QuarantineBatchAsync(new QuarantineBatchRequest(
            BatchId: _batchId,
            Reason: "Temperature deviation inspection"), Guid.NewGuid());

        // Act: FacilityManager releases batch after review
        var resolved = await _service.ResolveQuarantineAsync(
            quarantine.Id,
            new ResolveQuarantineRequest("RELEASED", "Lab analysis confirms stability preserved."),
            Guid.NewGuid(),
            "FacilityManager");

        // Assert
        Assert.Equal("Released", resolved.Status);
        Assert.Equal("RELEASED", resolved.DispositionAction);

        var batch = await _db.MedicineBatches.FindAsync(_batchId);
        Assert.NotNull(batch);
        Assert.False(batch.IsQuarantined);

        var balance = await _db.InventoryBalances.FirstOrDefaultAsync(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId);
        Assert.NotNull(balance);
        Assert.Equal(0, balance.QuantityQuarantined);
        Assert.Equal(400, balance.AvailableQuantity); // Back to 400 available!
    }

    [Fact]
    public async Task GetPredictiveDriftAlerts_RapidTemperatureRise_TriggersEarlyWarningBeforeBreach()
    {
        // Arrange: 2 readings in Cold Room A: 10 mins ago at 4.5°C, now at 6.8°C (rising at +13.8°C/hr towards 8.0°C limit)
        var now = DateTime.UtcNow;
        _db.ColdChainObservations.AddRange(
            new ColdChainObservation
            {
                FacilityId = _facilityId,
                MedicineId = _medicineId,
                StorageZone = "Cold Room A - Biologics",
                RecordedTemperature = 4.5m,
                MinThreshold = 2.0m,
                MaxThreshold = 8.0m,
                ObservationTimeUtc = now.AddMinutes(-10),
                SensorId = "SNS-ROOM-A-01",
                IsExcursion = false
            },
            new ColdChainObservation
            {
                FacilityId = _facilityId,
                MedicineId = _medicineId,
                StorageZone = "Cold Room A - Biologics",
                RecordedTemperature = 6.8m,
                MinThreshold = 2.0m,
                MaxThreshold = 8.0m,
                ObservationTimeUtc = now,
                SensorId = "SNS-ROOM-A-01",
                IsExcursion = false
            }
        );
        await _db.SaveChangesAsync();

        // Act
        var alerts = await _service.GetPredictiveDriftAlertsAsync(_facilityId);

        // Assert
        Assert.NotEmpty(alerts);
        var alert = Assert.Single(alerts);
        Assert.Equal("Cold Room A - Biologics", alert.StorageZone);
        Assert.Equal(6.8m, alert.CurrentTemperature);
        Assert.True(alert.DriftRateDegreesPerHour > 5.0m);
        Assert.True(alert.EstimatedMinutesUntilBreach > 0 && alert.EstimatedMinutesUntilBreach <= 15);
        Assert.Equal("CriticalEarlyWarning", alert.Severity);
    }
}

