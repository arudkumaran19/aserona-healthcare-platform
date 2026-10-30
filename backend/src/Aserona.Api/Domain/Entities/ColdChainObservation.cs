using System;
using Aserona.Api.Features.Inventory.Models;

namespace Aserona.Api.Domain.Entities;

public enum ColdChainTelemetrySource
{
    LiveSensor,
    ManualLog,
    SimulatedDev
}

public sealed class ColdChainObservation
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FacilityId { get; set; }
    public Guid MedicineId { get; set; }
    public Guid? MedicineBatchId { get; set; }
    public string StorageZone { get; set; } = "ColdRoom-A";
    public decimal RecordedTemperature { get; set; }
    public decimal MinThreshold { get; set; } = 2.0m;
    public decimal MaxThreshold { get; set; } = 8.0m;
    public DateTime ObservationTimeUtc { get; set; } = DateTime.UtcNow;
    public string? SensorId { get; set; }
    public ColdChainTelemetrySource TelemetrySource { get; set; } = ColdChainTelemetrySource.SimulatedDev;
    public bool IsExcursion { get; set; }
    public decimal? ExcursionDurationMinutes { get; set; }
    public string? Notes { get; set; }

    public Facility Facility { get; set; } = null!;
    public Aserona.Api.Features.Inventory.Models.Medicine Medicine { get; set; } = null!;
    public MedicineBatch? MedicineBatch { get; set; }
}
