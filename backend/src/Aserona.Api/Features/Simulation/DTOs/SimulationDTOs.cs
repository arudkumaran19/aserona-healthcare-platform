namespace Aserona.Api.Features.Simulation.DTOs;

using System;
using System.Collections.Generic;

public record CreateSupplyShockScenarioRequest(
    string Name,
    string Description,
    string DisruptionType,
    Guid? TargetSupplierId,
    Guid? TargetFacilityId,
    Guid? TargetMedicineId,
    int DurationDays,
    double DisruptionMagnitudePercent
);

public record SupplyShockScenarioDto(
    Guid Id,
    string Name,
    string Description,
    string DisruptionType,
    Guid? TargetSupplierId,
    Guid? TargetFacilityId,
    Guid? TargetMedicineId,
    int DurationDays,
    double DisruptionMagnitudePercent,
    string CreatedByUserId,
    DateTime CreatedAtUtc
);

public record RunSimulationRequest(
    Guid? ScenarioId,
    string? ScenarioName,
    string DisruptionType,
    Guid? TargetFacilityId,
    Guid? TargetMedicineId,
    Guid? TargetSupplierId,
    int DurationDays = 14,
    double DisruptionMagnitudePercent = 50.0,
    double DemandSpikePercent = 0.0
);

public record SimulationDayDataPointDto(
    int DayIndex,
    string Date,
    decimal BaselineStock,
    decimal ShockStock,
    decimal MitigatedStock
);

public record SimulationRunResultDto(
    Guid RunId,
    string ScenarioName,
    string DisruptionType,
    double BaselineRunwayDays,
    double ShockRunwayDays,
    double DaysLost,
    bool StockoutOccurred,
    int? EstimatedStockoutDay,
    decimal ProjectedShortfallUnits,
    int FacilitiesAffectedCount,
    List<SimulationDayDataPointDto> DailyProjections,
    string RecommendedMitigation,
    double MitigationEffectivenessScore,
    string SimulatedNotice,
    DateTime RunAtUtc
);

