using System;

namespace Aserona.Api.Features.Demand.DTOs;

public sealed record SafetyStockAnalysisDto(
    Guid FacilityId,
    string FacilityName,
    Guid MedicineId,
    string MedicineCode,
    string MedicineName,
    int CurrentOnHand,
    int CurrentReserved,
    int CurrentQuarantined,
    int AvailableStock,
    decimal AverageDailyDemand,
    decimal DemandStdDev,
    int LeadTimeDays,
    decimal ServiceLevelFactor,
    decimal ServiceLevelPercentage,
    int SafetyStockUnits,
    int DemandDuringLeadTime,
    int RecommendedReorderPoint,
    int ExpectedIncomingUnits,
    decimal DaysOfStockRemaining,
    DateTime? ProjectedStockoutDateUtc,
    bool ReplenishmentRequired,
    string RecommendedAction, // "REORDER_SUPPLIER" | "REDISTRIBUTE" | "SUFFICIENT"
    string CalculationMethodology,
    decimal ConfidenceScore,
    DateTime GeneratedAtUtc);

public sealed record SafetyStockQueryParameters(
    decimal ServiceLevelZ = 1.65m, // Default 95% service level
    int ConsumptionWindowDays = 90);

