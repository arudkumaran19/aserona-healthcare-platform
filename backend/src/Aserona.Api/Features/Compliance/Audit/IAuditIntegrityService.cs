using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;

namespace Aserona.Api.Features.Compliance.Audit;

public record AuditChainVerificationResult(
    bool IsChainIntact,
    long TotalRecordsVerified,
    long? BrokenSequenceNumber,
    string? ExpectedHash,
    string? ActualHash,
    string? DetectedAnomaly,
    DateTime VerifiedAtUtc,
    string? LatestRootHash
);

public interface IAuditIntegrityService
{
    Task<AuditHashEntry> AppendHashAsync(SystemAuditLog log, CancellationToken ct = default);

    Task<AuditChainVerificationResult> VerifyChainIntegrityAsync(
        Guid? tenantId = null,
        CancellationToken ct = default);

    string ComputeMerkleRoot(IReadOnlyList<string> leafHashes);

    bool VerifyMerkleProof(
        string leafHash,
        IReadOnlyList<string> proof,
        int leafIndex,
        string expectedRoot);
}

