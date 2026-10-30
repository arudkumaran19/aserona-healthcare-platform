namespace Aserona.Api.Features.Proactive.DTOs;

using System;
using System.Collections.Generic;

public record OperationalRiskDto(
    Guid Id,
    Guid? FacilityId,
    string FacilityName,
    string RiskCategory,
    string Severity,
    string Status,
    string Title,
    string Evidence,
    string DetectionMethod,
    double ConfidenceScore,
    string? RecommendedAction,
    string? RelatedEntityId,
    string? RelatedEntityType,
    DateTime DetectedAtUtc,
    DateTime? ResolvedAtUtc,
    string? ResolutionNotes,
    List<ProactiveRecommendationDto> Recommendations
);

public record ProactiveRecommendationDto(
    Guid Id,
    Guid RiskId,
    Guid? FacilityId,
    string RecommendedActionType,
    string Explanation,
    string SupportingDataJson,
    string PotentialImpact,
    string RequiredRole,
    string Status,
    DateTime CreatedAtUtc
);

public record UpdateRiskStatusRequest(
    string Status,
    string? ResolutionNotes = null
);

public record SweepSummaryDto(
    int TotalRisksEvaluated,
    int NewRisksDetected,
    int ActiveRisksCount,
    int CriticalCount,
    int HighCount,
    int RecommendationsGenerated,
    DateTime SweepCompletedAtUtc
);

public record NextBestActionDto(
    string ActionId,
    string Title,
    string Category,
    string Urgency,
    string ActionType,
    string Description,
    string RequiredRole,
    string TargetUrl,
    Guid? RelatedEntityId,
    double PriorityScore
);

