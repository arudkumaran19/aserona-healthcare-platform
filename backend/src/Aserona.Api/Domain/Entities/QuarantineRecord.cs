using System;
using Aserona.Api.Features.Inventory.Models;

namespace Aserona.Api.Domain.Entities;

public enum QuarantineStatus
{
    Quarantined,
    UnderInvestigation,
    Released,
    Disposed
}

public sealed class QuarantineRecord
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid FacilityId { get; set; }
    public Guid MedicineBatchId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public QuarantineStatus Status { get; set; } = QuarantineStatus.Quarantined;
    public DateTime InitiatedAtUtc { get; set; } = DateTime.UtcNow;
    public Guid? InitiatedByUserId { get; set; }
    public string? ResolutionNotes { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
    public Guid? ResolvedByUserId { get; set; }
    public string? DispositionAction { get; set; } // "RELEASED" or "DISPOSED"

    public Facility Facility { get; set; } = null!;
    public MedicineBatch MedicineBatch { get; set; } = null!;
}

