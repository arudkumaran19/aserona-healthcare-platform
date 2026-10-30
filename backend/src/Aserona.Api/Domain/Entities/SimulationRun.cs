namespace Aserona.Api.Domain.Entities;

using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

/// <summary>
/// Definition of a prospective supply disruption scenario for stress-testing and simulation.
/// </summary>
[Table("SupplyShockScenarios")]
public class SupplyShockScenario
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Description { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string DisruptionType { get; set; } = "SupplierDisruption"; // SupplierDisruption, LogisticsDisruption, DemandShock, InventoryQuarantine, CombinedDisruption

    public Guid? TargetSupplierId { get; set; }

    public Guid? TargetFacilityId { get; set; }

    public Guid? TargetMedicineId { get; set; }

    public int DurationDays { get; set; } = 14;

    public double DisruptionMagnitudePercent { get; set; } = 50.0; // e.g. 50% capacity drop, or 100% outage

    [MaxLength(100)]
    public string CreatedByUserId { get; set; } = "SYSTEM";

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Executed scenario run storing baseline, shock, and mitigation projections.
/// NEVER mutates live operational tables; marked explicitly as simulation data.
/// </summary>
[Table("SimulationRuns")]
public class SimulationRun
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ScenarioId { get; set; }

    public DateTime RunAtUtc { get; set; } = DateTime.UtcNow;

    [MaxLength(3000)]
    public string InputParametersJson { get; set; } = "{}";

    [MaxLength(3000)]
    public string BaselineSummaryJson { get; set; } = "{}";

    [MaxLength(3000)]
    public string ShockSummaryJson { get; set; } = "{}";

    [MaxLength(3000)]
    public string MitigationSummaryJson { get; set; } = "{}";

    public bool StockoutOccurred { get; set; }

    public decimal EstimatedShortfallUnits { get; set; }

    public int? EstimatedStockoutDay { get; set; }

    public int FacilitiesAffectedCount { get; set; }

    [MaxLength(500)]
    public string RecommendedMitigation { get; set; } = string.Empty;

    public bool IsSimulatedData { get; set; } = true;
}

