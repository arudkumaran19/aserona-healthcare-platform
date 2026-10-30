using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Exchange.DTOs;
using Aserona.Api.Features.Exchange.Services;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Notifications.Services;
using Aserona.Api.Features.Proactive.DTOs;
using Aserona.Api.Features.Proactive.Services;
using Aserona.Api.Features.Simulation.DTOs;
using Aserona.Api.Features.Simulation.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

internal sealed class FakeNotificationService : INotificationService
{
    public List<AppNotification> CreatedNotifications { get; } = new();

    public Task<AppNotification?> CreateNotificationAsync(
        string title,
        string message,
        string severity,
        string? linkUrl = null,
        Guid? shortageAlertId = null,
        Guid? facilityId = null,
        string? role = null,
        string? userId = null,
        CancellationToken cancellationToken = default)
    {
        var n = new AppNotification
        {
            Title = title,
            Message = message,
            Severity = severity,
            LinkUrl = linkUrl,
            ShortageAlertId = shortageAlertId,
            FacilityId = facilityId,
            Role = role,
            UserId = userId
        };
        CreatedNotifications.Add(n);
        return Task.FromResult<AppNotification?>(n);
    }

    public Task NotifyShortageAlertAsync(
        Guid shortageAlertId,
        Guid facilityId,
        Guid medicineId,
        string? facilityName,
        string? medicineName,
        decimal currentStock,
        int? daysRemaining,
        string riskLevel,
        bool isNew,
        CancellationToken cancellationToken = default)
    {
        return Task.CompletedTask;
    }

    public Task<List<AppNotification>> GetNotificationsAsync(
        string? userId,
        string? role,
        Guid? facilityId,
        bool unreadOnly = false,
        int limit = 50,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(CreatedNotifications);
    }

    public Task<int> GetUnreadCountAsync(
        string? userId,
        string? role,
        Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(CreatedNotifications.Count(n => !n.IsRead));
    }

    public Task<bool> MarkAsReadAsync(
        Guid notificationId,
        string? userId = null,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(true);
    }

    public Task<int> MarkAllAsReadAsync(
        string? userId,
        string? role,
        Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(CreatedNotifications.Count);
    }
}

public sealed class Phase5ServicesTests
{
    private readonly AseronaDbContext _db;
    private readonly FakeNotificationService _fakeNotifications;

    private readonly Guid _facilityId = Guid.NewGuid();
    private readonly Guid _medicineId = Guid.NewGuid();

    public Phase5ServicesTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"Phase5TestDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _fakeNotifications = new FakeNotificationService();

        SeedTestData();
    }

    private void SeedTestData()
    {
        var fac = new Facility
        {
            Id = _facilityId,
            Name = "Colombo General Hospital",
            FacilityType = "TeachingHospital",
            Latitude = 6.9271,
            Longitude = 79.8612
        };
        _db.Facilities.Add(fac);

        var med = new Medicine
        {
            Id = _medicineId,
            Code = "AMX-500",
            Name = "Amoxicillin 500 mg",
            Category = "Antibiotics",
            UnitOfMeasure = "Capsules"
        };
        _db.Medicines.Add(med);

        // Low stock inventory balance
        var balance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            QuantityOnHand = 20,
            QuantityReserved = 5,
            QuantityQuarantined = 0,
            Facility = fac,
            Medicine = med
        };
        _db.InventoryBalances.Add(balance);

        // Near-expiry batch (20 days to expiry)
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            BatchNumber = "BATCH-501",
            FacilityId = _facilityId,
            MedicineId = _medicineId,
            QuantityOnHand = 200,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(20),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-6),
            Facility = fac,
            Medicine = med
        };
        _db.MedicineBatches.Add(batch);

        _db.SaveChanges();
    }

    [Fact]
    public async Task ProactiveSweepService_DetectsLowStockAndExpiryRisks_WithDeduplication()
    {
        var sweepService = new ProactiveSweepService(
            _db,
            _fakeNotifications,
            NullLogger<ProactiveSweepService>.Instance);

        // 1. Initial sweep should identify both risks and create recommendations
        var summary = await sweepService.RunAutonomousSweepAsync();

        Assert.True(summary.TotalRisksEvaluated >= 2);
        Assert.True(summary.NewRisksDetected >= 2);
        Assert.True(summary.RecommendationsGenerated >= 2);

        var activeRisks = await sweepService.GetActiveRisksAsync();
        Assert.Contains(activeRisks, r => r.RiskCategory == "InventoryRisk");
        Assert.Contains(activeRisks, r => r.RiskCategory == "ExpiryRisk");

        // 2. Second sweep immediately following should deduplicate (0 new risks)
        var secondSummary = await sweepService.RunAutonomousSweepAsync();
        Assert.Equal(0, secondSummary.NewRisksDetected);
    }

    [Fact]
    public async Task ProactiveSweepService_UpdatesRiskLifecycle_Correctly()
    {
        var sweepService = new ProactiveSweepService(
            _db,
            _fakeNotifications,
            NullLogger<ProactiveSweepService>.Instance);

        await sweepService.RunAutonomousSweepAsync();
        var risks = await sweepService.GetActiveRisksAsync();
        var targetRisk = risks.First();

        var updated = await sweepService.UpdateRiskStatusAsync(
            targetRisk.Id,
            "Resolved",
            "Emergency transfer received; stock restored above safety threshold.");

        Assert.True(updated);

        var refreshed = await sweepService.GetRiskByIdAsync(targetRisk.Id);
        Assert.NotNull(refreshed);
        Assert.Equal("Resolved", refreshed.Status);
        Assert.NotNull(refreshed.ResolvedAtUtc);
        Assert.Equal("Emergency transfer received; stock restored above safety threshold.", refreshed.ResolutionNotes);
    }

    [Fact]
    public async Task SupplyShockSimulator_RunsNonMutatingSimulation_CalculatesRunwayAndShortfall()
    {
        var simService = new SupplyShockSimulatorService(
            _db,
            NullLogger<SupplyShockSimulatorService>.Instance);

        var initialOnHandBefore = await _db.InventoryBalances
            .Where(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId)
            .Select(b => b.QuantityOnHand)
            .FirstAsync();

        var request = new RunSimulationRequest(
            ScenarioId: null,
            ScenarioName: "Test Two-Week Supplier Delay",
            DisruptionType: "SupplierDisruption",
            TargetFacilityId: _facilityId,
            TargetMedicineId: _medicineId,
            TargetSupplierId: null,
            DurationDays: 14,
            DisruptionMagnitudePercent: 75.0,
            DemandSpikePercent: 20.0
        );

        var result = await simService.RunSimulationAsync(request, "TEST_USER");

        Assert.NotNull(result);
        Assert.Equal("SIMULATION ONLY - NOT LIVE OPERATIONAL DATA", result.SimulatedNotice);
        Assert.True(result.BaselineRunwayDays > 0);
        Assert.NotEmpty(result.DailyProjections);
        Assert.NotEmpty(result.RecommendedMitigation);

        // Critical invariant check: Live database inventory was NEVER mutated during simulation
        var initialOnHandAfter = await _db.InventoryBalances
            .Where(b => b.FacilityId == _facilityId && b.MedicineId == _medicineId)
            .Select(b => b.QuantityOnHand)
            .FirstAsync();

        Assert.Equal(initialOnHandBefore, initialOnHandAfter);
    }

    [Fact]
    public async Task NationalSupplyExchange_PublishesSurplusAndConfiguresPolicies()
    {
        var exchangeService = new NationalSupplyExchangeService(
            _db,
            NullLogger<NationalSupplyExchangeService>.Instance);

        // 1. Overview
        var overview = await exchangeService.GetExchangeOverviewAsync();
        Assert.True(overview.TotalParticipatingFacilities >= 1);

        // 2. Publish Surplus Offer
        var offerRequest = new CreateSurplusOfferRequest(
            FacilityId: _facilityId,
            MedicineId: _medicineId,
            AvailableQuantity: 150m,
            ExpiryDate: DateTime.UtcNow.AddMonths(4),
            BatchNumber: "BATCH-901"
        );

        var published = await exchangeService.PublishSurplusOfferAsync(offerRequest);
        Assert.NotNull(published);
        Assert.Equal("Available", published.Status);
        Assert.Equal(150m, published.AvailableQuantity);

        var activeOffers = await exchangeService.GetSurplusOffersAsync();
        Assert.Contains(activeOffers, o => o.BatchNumber == "BATCH-901");

        // 3. Configure Sharing Policy
        var policyRequest = new UpdateSharingPolicyRequest(
            SharingLevel: "ApprovedPartner",
            DataCategory: "SurplusRedistribution",
            IsActive: true,
            FacilityId: _facilityId
        );

        var policy = await exchangeService.SetSharingPolicyAsync("TENANT-COLOMBO", policyRequest);
        Assert.NotNull(policy);
        Assert.Equal("ApprovedPartner", policy.SharingLevel);
        Assert.True(policy.IsActive);
    }
}

