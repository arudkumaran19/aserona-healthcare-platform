using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Subscriptions.Models;

namespace Aserona.Api.Features.Subscriptions.Services;

public sealed record EntitlementCheckResult(
    bool IsAllowed,
    string? RestrictionReason = null,
    SubscriptionTier? RequiredTier = null
);

/// <summary>
/// Dynamic commercial subscription entitlement gate (STRAT-COMM-01).
/// Enforces tiered feature and capacity limits (Facilities, Inter-Facility Redistribution, Dual Approval, AS2 EDI).
/// </summary>
public interface IEntitlementGateService
{
    Task<CurrentSubscriptionDto> GetCurrentSubscriptionAsync(CancellationToken ct = default);
    Task<EntitlementCheckResult> CanAddFacilityAsync(CancellationToken ct = default);
    Task<EntitlementCheckResult> CanInitiateRedistributionAsync(CancellationToken ct = default);
    Task<EntitlementCheckResult> CanUseDualApprovalAsync(CancellationToken ct = default);
    Task<EntitlementCheckResult> CanUseEdiAsync(CancellationToken ct = default);
    Task<EntitlementCheckResult> CanAddSensorAsync(CancellationToken ct = default);
}

