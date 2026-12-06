using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.Subscriptions.Models;

public enum SubscriptionTier
{
    BasicFree = 0,
    Essential = 1,
    Professional = 2,
    Enterprise = 3
}

public enum SubscriptionStatus
{
    Active = 0,
    Trial = 1,
    PastDue = 2,
    Suspended = 3,
    Cancelled = 4
}

public sealed record PlanEntitlementsDto(
    int MaxFacilities,
    int MaxUsers,
    int MaxProducts,
    int MaxMonthlyAiQueries,
    int MaxColdChainSensors,
    int AuditRetentionDays,
    bool HasInterFacilityRedistribution,
    bool HasDualApprovalWorkflow,
    bool HasEdiIntegration,
    bool HasDedicatedSupportSla
);

public sealed record OrganizationUsageDto(
    int CurrentFacilitiesCount,
    int CurrentUsersCount,
    int CurrentProductsCount,
    int CurrentAiQueriesCount,
    int CurrentSensorsCount
);

public sealed record CurrentSubscriptionDto(
    Guid OrganizationId,
    string OrganizationName,
    SubscriptionTier Tier,
    string TierDisplayName,
    SubscriptionStatus Status,
    DateTime CreatedAtUtc,
    DateTime? RenewalDateUtc,
    OrganizationUsageDto Usage,
    PlanEntitlementsDto Entitlements
);

public sealed record PlanComparisonItemDto(
    SubscriptionTier Tier,
    string Name,
    decimal PriceMonthly,
    decimal PriceAnnual,
    string Description,
    PlanEntitlementsDto Entitlements,
    IReadOnlyList<string> HighlightFeatures
);

public sealed record UpgradeSubscriptionRequestDto(
    SubscriptionTier TargetTier,
    string BillingCycle, // "monthly" or "annual"
    string? Notes
);

public sealed record ValueDriverSavingsDto(
    string DriverName,
    decimal EstimatedAnnualSavingsUsd,
    string BasisDescription,
    string MetricIndicator
);

public sealed record EnterpriseRoiReportDto(
    decimal TotalAnnualSavingsUsd,
    decimal AnnualSoftwareCostUsd,
    decimal NetAnnualBenefitUsd,
    decimal ReturnOnInvestmentMultiple,
    int PaybackPeriodDays,
    IReadOnlyList<ValueDriverSavingsDto> ValueDrivers,
    int TotalTransfersCompleted,
    int ExcursionsMitigatedCount,
    decimal WasteReductionPercentage
);

