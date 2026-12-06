using System;

namespace Aserona.Api.Features.Interoperability.Edi.Models;

public enum EdiDirection
{
    Inbound = 0,
    Outbound = 1
}

public enum EdiStatus
{
    Received = 0,
    Validated = 1,
    Processed = 2,
    Rejected = 3,
    Acknowledged = 4
}

/// <summary>
/// Configured B2B EDI trading partner (e.g. McKesson, AmerisourceBergen, Cardinal Health).
/// </summary>
public sealed class EdiPartner
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string PartnerCode { get; set; } = string.Empty; // e.g. MCKESSON
    public string PartnerName { get; set; } = string.Empty;
    public string IsaSenderId { get; set; } = string.Empty; // 15-char ISA06
    public string IsaReceiverId { get; set; } = string.Empty; // 15-char ISA08
    public string? Gln { get; set; } // 13-digit GLN
    public bool IsActive { get; set; } = true;
    public Guid? TenantId { get; set; }
}

/// <summary>
/// Authoritative audit ledger of all exchanged ANSI X12 EDI transactions (850, 856, 810, 997).
/// </summary>
public sealed class EdiTransaction
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string InterchangeControlNumber { get; set; } = string.Empty; // ISA13
    public string GroupControlNumber { get; set; } = string.Empty; // GS06
    public string TransactionSetControlNumber { get; set; } = string.Empty; // ST02
    public string TransactionType { get; set; } = string.Empty; // 850, 856, 810, 997
    public EdiDirection Direction { get; set; } = EdiDirection.Inbound;
    public string PartnerCode { get; set; } = string.Empty;
    public EdiStatus Status { get; set; } = EdiStatus.Received;
    public string? ErrorMessage { get; set; }
    public string RawPayload { get; set; } = string.Empty;
    public string? AcknowledgementPayload { get; set; } // Generated X12 997
    public string? BusinessReferenceId { get; set; } // PO Number, ASN Shipment ID, or Invoice Number
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAtUtc { get; set; }
    public Guid? TenantId { get; set; }
}

public sealed record As2TransmissionResult(
    bool Success,
    string MessageId,
    string As2From,
    string As2To,
    string MicHash,
    string MdnDisposition,
    string? MdnRaw,
    string? ErrorMessage
);

