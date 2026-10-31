using System;
using Aserona.Api.Domain.Entities;

namespace Aserona.Api.Features.Compliance.Audit;

/// <summary>
/// Tamper-evident cryptographic hash-chain record for append-only audit verification.
/// Mathematical model: H(n) = SHA-256(H(n-1) || CanonicalAuditRecord(n))
/// </summary>
public sealed class AuditHashEntry
{
    public const string GenesisHash = "GENESIS-0000000000000000000000000000000000000000000000000000000000000000";

    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>Associated SystemAuditLog record identifier.</summary>
    public Guid SystemAuditLogId { get; set; }

    /// <summary>Monotonically increasing sequence number (1, 2, 3...).</summary>
    public long SequenceNumber { get; set; }

    /// <summary>Timestamp of hash calculation.</summary>
    public DateTime TimestampUtc { get; set; } = DateTime.UtcNow;

    /// <summary>SHA-256 hash of previous block: H(n-1).</summary>
    public string PreviousRecordHash { get; set; } = GenesisHash;

    /// <summary>SHA-256 hash of this record: H(n).</summary>
    public string RecordHash { get; set; } = string.Empty;

    /// <summary>Deterministic canonical representation that was hashed.</summary>
    public string CanonicalPayload { get; set; } = string.Empty;

    /// <summary>Multi-tenant scoping identifier.</summary>
    public Guid? TenantId { get; set; }

    public SystemAuditLog SystemAuditLog { get; set; } = null!;
}

