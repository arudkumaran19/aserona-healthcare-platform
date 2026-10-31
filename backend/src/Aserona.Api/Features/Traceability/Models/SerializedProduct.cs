using System;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Traceability.Enums;

namespace Aserona.Api.Features.Traceability.Models;

/// <summary>
/// Individual serialized pharmaceutical trade item instance identified by SGTIN.
/// Conforms to GS1 and US DSCSA unit-level traceability specifications.
/// </summary>
public sealed class SerializedProduct
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TradeItemId { get; set; }
    public Guid MedicineBatchId { get; set; }
    public string SerialNumber { get; set; } = string.Empty;
    public string SgtinUrn { get; set; } = string.Empty; // e.g. urn:epc:id:sgtin:07046261.398572.SN-99120
    public SerializationLifecycleState LifecycleState { get; set; } = SerializationLifecycleState.Created;
    public Guid? CurrentFacilityId { get; set; }
    public Guid? CurrentLogisticsUnitId { get; set; }
    public DateTime CommissionedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime LastStateChangeUtc { get; set; } = DateTime.UtcNow;
    public string? DecommissionReason { get; set; }

    public TradeItem TradeItem { get; set; } = null!;
    public MedicineBatch MedicineBatch { get; set; } = null!;
    public Facility? CurrentFacility { get; set; }
    public LogisticsUnit? CurrentLogisticsUnit { get; set; }
}

