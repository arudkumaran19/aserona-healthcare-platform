using System;
using System.Collections.Generic;
using Aserona.Api.Domain.Entities;

namespace Aserona.Api.Features.Inventory.DTOs;

public sealed record RecordColdChainObservationRequest(
    Guid FacilityId,
    Guid MedicineId,
    Guid? MedicineBatchId,
    string StorageZone,
    decimal RecordedTemperature,
    decimal MinThreshold = 2.0m,
    decimal MaxThreshold = 8.0m,
    string? SensorId = null,
    ColdChainTelemetrySource TelemetrySource = ColdChainTelemetrySource.SimulatedDev,
    string? Notes = null);

public sealed record ColdChainObservationDto(
    Guid Id,
    Guid FacilityId,
    string FacilityName,
    Guid MedicineId,
    string MedicineCode,
    string MedicineName,
    Guid? MedicineBatchId,
    string? BatchNumber,
    string StorageZone,
    decimal RecordedTemperature,
    decimal MinThreshold,
    decimal MaxThreshold,
    DateTime ObservationTimeUtc,
    string? SensorId,
    string TelemetrySource,
    bool IsExcursion,
    decimal? ExcursionDurationMinutes,
    string? Notes);

public sealed record QuarantineBatchRequest(
    Guid BatchId,
    string Reason,
    string? StorageZone = null);

public sealed record ResolveQuarantineRequest(
    string DispositionAction, // "RELEASED" or "DISPOSED"
    string ResolutionNotes);

public sealed record QuarantineRecordDto(
    Guid Id,
    Guid FacilityId,
    string FacilityName,
    Guid MedicineBatchId,
    string BatchNumber,
    Guid MedicineId,
    string MedicineName,
    int QuarantinedQuantity,
    string Reason,
    string Status,
    DateTime InitiatedAtUtc,
    Guid? InitiatedByUserId,
    string? ResolutionNotes,
    DateTime? ResolvedAtUtc,
    Guid? ResolvedByUserId,
    string? DispositionAction);

public sealed record PredictiveThermalDriftAlertDto(
    string StorageZone,
    Guid FacilityId,
    string FacilityName,
    string? SensorId,
    decimal CurrentTemperature,
    decimal MinThreshold,
    decimal MaxThreshold,
    decimal DriftRateDegreesPerHour,
    int EstimatedMinutesUntilBreach,
    string Severity, // "Warning" | "CriticalEarlyWarning"
    string RecommendedAction,
    DateTime DetectedAtUtc);


