using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.Inventory.DTOs;

public enum ExpiryRiskCategory
{
    Normal,
    Moderate,
    High,
    Critical
}

public sealed record ExpiryRescueRecommendationDto(
    Guid RecommendationId,
    Guid MedicineId,
    string MedicineCode,
    string MedicineName,
    Guid BatchId,
    string BatchNumber,
    DateTime ExpiryDateUtc,
    int DaysUntilExpiry,
    ExpiryRiskCategory RiskCategory,
    Guid SourceFacilityId,
    string SourceFacilityName,
    Guid DestinationFacilityId,
    string DestinationFacilityName,
    int RecommendedQuantity,
    int SourceAvailableStock,
    int DestinationCurrentStock,
    decimal EstimatedTransitHours,
    decimal RemainingShelfLifeDaysAfterDelivery,
    int EstimatedWastageUnitsAvoided,
    string Rationale,
    decimal ConfidenceScore,
    DateTime GeneratedAtUtc,
    string Status = "PENDING_REVIEW");

public sealed record ExpiryRescueQueryParameters(
    Guid? FacilityId = null,
    Guid? MedicineId = null,
    int CriticalThresholdDays = 30,
    int HighThresholdDays = 60,
    int ModerateThresholdDays = 90,
    int MinRemainingShelfLifeDays = 14);

public sealed record ProposeExpiryRescueTransferRequest(
    Guid RecommendationId,
    Guid SourceFacilityId,
    Guid DestinationFacilityId,
    Guid MedicineId,
    Guid BatchId,
    int Quantity,
    string? Notes = null);

public sealed record ExpiryRescueTransferResponse(
    Guid TransferRequestId,
    string Status,
    string Message,
    DateTime CreatedAtUtc);

