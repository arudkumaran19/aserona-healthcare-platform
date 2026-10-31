using System;
using System.Collections.Generic;
using Aserona.Api.Domain.Entities;

namespace Aserona.Api.Features.Traceability.Models;

/// <summary>
/// GS1 Serial Shipping Container Code (SSCC-18) logistics unit (pallet, case, tote).
/// Supports parent-child packaging aggregation hierarchies.
/// </summary>
public sealed class LogisticsUnit
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Sscc { get; set; } = string.Empty; // 18-digit SSCC
    public string ContainerType { get; set; } = "Pallet"; // Pallet, Case, Tote, Shipper
    public string Status { get; set; } = "Active"; // Active, InTransit, Received, Disaggregated, Decommissioned
    public Guid? CurrentFacilityId { get; set; }
    public Guid? ParentLogisticsUnitId { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? DisaggregatedAtUtc { get; set; }

    public Facility? CurrentFacility { get; set; }
    public LogisticsUnit? ParentLogisticsUnit { get; set; }
    public ICollection<LogisticsUnit> ChildUnits { get; set; } = new List<LogisticsUnit>();
    public ICollection<SerializedProduct> SerializedProducts { get; set; } = new List<SerializedProduct>();
}

