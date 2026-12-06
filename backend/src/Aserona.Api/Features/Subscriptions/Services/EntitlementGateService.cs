using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Subscriptions.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Subscriptions.Services;

public sealed class EntitlementGateService : IEntitlementGateService
{
    private readonly AseronaDbContext _db;
    private readonly ILogger<EntitlementGateService> _logger;

    // Default static plan tier state in memory for runtime simulation and gating
    private static SubscriptionTier _currentTier = SubscriptionTier.Professional;
    private static SubscriptionStatus _currentStatus = SubscriptionStatus.Active;

    public static void SetRuntimeTier(SubscriptionTier tier) => _currentTier = tier;

    public static readonly Dictionary<SubscriptionTier, PlanEntitlementsDto> PlanEntitlements = new()
    {
        [SubscriptionTier.BasicFree] = new PlanEntitlementsDto(
            MaxFacilities: 1,
            MaxUsers: 3,
            MaxProducts: 250,
            MaxMonthlyAiQueries: 25,
            MaxColdChainSensors: 1,
            AuditRetentionDays: 30,
            HasInterFacilityRedistribution: false,
            HasDualApprovalWorkflow: false,
            HasEdiIntegration: false,
            HasDedicatedSupportSla: false
        ),
        [SubscriptionTier.Essential] = new PlanEntitlementsDto(
            MaxFacilities: 3,
            MaxUsers: 10,
            MaxProducts: 1500,
            MaxMonthlyAiQueries: 250,
            MaxColdChainSensors: 5,
            AuditRetentionDays: 365,
            HasInterFacilityRedistribution: true,
            HasDualApprovalWorkflow: false,
            HasEdiIntegration: false,
            HasDedicatedSupportSla: false
        ),
        [SubscriptionTier.Professional] = new PlanEntitlementsDto(
            MaxFacilities: 10,
            MaxUsers: 30,
            MaxProducts: 10000,
            MaxMonthlyAiQueries: 1500,
            MaxColdChainSensors: 25,
            AuditRetentionDays: 1095,
            HasInterFacilityRedistribution: true,
            HasDualApprovalWorkflow: true,
            HasEdiIntegration: false,
            HasDedicatedSupportSla: false
        ),
        [SubscriptionTier.Enterprise] = new PlanEntitlementsDto(
            MaxFacilities: int.MaxValue,
            MaxUsers: int.MaxValue,
            MaxProducts: int.MaxValue,
            MaxMonthlyAiQueries: int.MaxValue,
            MaxColdChainSensors: int.MaxValue,
            AuditRetentionDays: 2555,
            HasInterFacilityRedistribution: true,
            HasDualApprovalWorkflow: true,
            HasEdiIntegration: true,
            HasDedicatedSupportSla: true
        ),
    };

    public EntitlementGateService(AseronaDbContext db, ILogger<EntitlementGateService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<CurrentSubscriptionDto> GetCurrentSubscriptionAsync(CancellationToken ct = default)
    {
        var facilityCount = await _db.Facilities.CountAsync(x => x.IsActive, ct);
        var userCount = await _db.Users.CountAsync(ct);
        var productCount = await _db.Medicines.CountAsync(x => x.IsActive, ct);
        var sensorCount = await _db.ColdChainObservations.Select(x => x.SensorId).Distinct().CountAsync(ct);

        var usage = new OrganizationUsageDto(
            CurrentFacilitiesCount: facilityCount,
            CurrentUsersCount: userCount,
            CurrentProductsCount: productCount,
            CurrentAiQueriesCount: 14,
            CurrentSensorsCount: Math.Max(1, sensorCount)
        );

        var entitlements = PlanEntitlements[_currentTier];
        var tierDisplayName = _currentTier switch
        {
            SubscriptionTier.BasicFree => "Basic Free Tier",
            SubscriptionTier.Essential => "Essential Tier",
            SubscriptionTier.Professional => "Professional Network",
            SubscriptionTier.Enterprise => "Enterprise Trust",
            _ => "Standard"
        };

        return new CurrentSubscriptionDto(
            OrganizationId: Guid.Parse("11111111-2222-3333-4444-555555555555"),
            OrganizationName: "National Healthcare Network Alliance",
            Tier: _currentTier,
            TierDisplayName: tierDisplayName,
            Status: _currentStatus,
            CreatedAtUtc: DateTime.UtcNow.AddMonths(-3),
            RenewalDateUtc: _currentTier == SubscriptionTier.BasicFree ? null : DateTime.UtcNow.AddMonths(1),
            Usage: usage,
            Entitlements: entitlements
        );
    }

    public async Task<EntitlementCheckResult> CanAddFacilityAsync(CancellationToken ct = default)
    {
        var activeCount = await _db.Facilities.CountAsync(x => x.IsActive, ct);
        var entitlements = PlanEntitlements[_currentTier];

        if (activeCount >= entitlements.MaxFacilities)
        {
            var nextTier = _currentTier < SubscriptionTier.Enterprise ? _currentTier + 1 : SubscriptionTier.Enterprise;
            return new EntitlementCheckResult(
                IsAllowed: false,
                RestrictionReason: $"Your organization has reached the limit of {entitlements.MaxFacilities} active facility for the {_currentTier} plan. Upgrade to {nextTier} to add more clinical facilities.",
                RequiredTier: nextTier
            );
        }

        return new EntitlementCheckResult(IsAllowed: true);
    }

    public Task<EntitlementCheckResult> CanInitiateRedistributionAsync(CancellationToken ct = default)
    {
        var entitlements = PlanEntitlements[_currentTier];
        if (!entitlements.HasInterFacilityRedistribution)
        {
            return Task.FromResult(new EntitlementCheckResult(
                IsAllowed: false,
                RestrictionReason: "Automated inter-facility stock redistribution is available starting on the Essential Tier. Upgrade your plan to coordinate transfers across clinical facilities.",
                RequiredTier: SubscriptionTier.Essential
            ));
        }

        return Task.FromResult(new EntitlementCheckResult(IsAllowed: true));
    }

    public Task<EntitlementCheckResult> CanUseDualApprovalAsync(CancellationToken ct = default)
    {
        var entitlements = PlanEntitlements[_currentTier];
        if (!entitlements.HasDualApprovalWorkflow)
        {
            return Task.FromResult(new EntitlementCheckResult(
                IsAllowed: false,
                RestrictionReason: "21 CFR Part 11 compliant dual-signature approval workflows require the Professional Network plan.",
                RequiredTier: SubscriptionTier.Professional
            ));
        }

        return Task.FromResult(new EntitlementCheckResult(IsAllowed: true));
    }

    public Task<EntitlementCheckResult> CanUseEdiAsync(CancellationToken ct = default)
    {
        var entitlements = PlanEntitlements[_currentTier];
        if (!entitlements.HasEdiIntegration)
        {
            return Task.FromResult(new EntitlementCheckResult(
                IsAllowed: false,
                RestrictionReason: "B2B ANSI X12 AS2 and EDI integration requires the Enterprise Trust plan.",
                RequiredTier: SubscriptionTier.Enterprise
            ));
        }

        return Task.FromResult(new EntitlementCheckResult(IsAllowed: true));
    }

    public async Task<EntitlementCheckResult> CanAddSensorAsync(CancellationToken ct = default)
    {
        var sensorCount = await _db.ColdChainObservations.Select(x => x.SensorId).Distinct().CountAsync(ct);
        var entitlements = PlanEntitlements[_currentTier];

        if (sensorCount >= entitlements.MaxColdChainSensors)
        {
            var nextTier = _currentTier < SubscriptionTier.Enterprise ? _currentTier + 1 : SubscriptionTier.Enterprise;
            return new EntitlementCheckResult(
                IsAllowed: false,
                RestrictionReason: $"Your active cold-chain sensor count ({sensorCount}) has reached the plan limit ({entitlements.MaxColdChainSensors}). Upgrade to {nextTier} to connect additional telemetry loggers.",
                RequiredTier: nextTier
            );
        }

        return new EntitlementCheckResult(IsAllowed: true);
    }
}

