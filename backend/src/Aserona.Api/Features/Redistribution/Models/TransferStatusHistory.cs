using System;
using System.ComponentModel.DataAnnotations.Schema;
using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Features.Redistribution.Models;

public class TransferStatusHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid TransferRequestId { get; set; }
    public TransferRequest? TransferRequest { get; set; }

    public TransferStatus? FromStatus { get; set; }
    public TransferStatus ToStatus { get; set; }

    public Guid ChangedByUserId { get; set; }
    public string? ChangedByEmail { get; set; }

    public DateTime ChangedAtUtc { get; set; } = DateTime.UtcNow;

    // Backward compatibility alias for code expecting ChangedAt
    [NotMapped]
    public DateTime ChangedAt
    {
        get => ChangedAtUtc;
        set => ChangedAtUtc = value;
    }

    public string? Reason { get; set; }

    [NotMapped]
    public string? MetadataJson { get; set; } // GPS, tracking info, checkpoint data
}
