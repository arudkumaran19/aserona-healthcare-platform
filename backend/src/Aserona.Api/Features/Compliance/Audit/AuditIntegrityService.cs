using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Compliance.Audit;

public sealed class AuditIntegrityService(AseronaDbContext db) : IAuditIntegrityService
{
    public static string ComputeSha256(string input)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(input);
        byte[] hash = SHA256.HashData(bytes);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    public static string Canonicalize(long sequence, SystemAuditLog log)
    {
        return $"{sequence}|{log.Timestamp:O}|{log.ActorId ?? ""}|{log.Action ?? ""}|{log.ResourceType ?? ""}|{log.ResourceId ?? ""}|{log.Outcome ?? ""}|{log.CorrelationId ?? ""}|{log.Reason ?? ""}";
    }

    public async Task<AuditHashEntry> AppendHashAsync(SystemAuditLog log, CancellationToken ct = default)
    {
        // Fetch last hash in the chain for tenant
        var lastEntry = await db.AuditHashEntries
            .OrderByDescending(e => e.SequenceNumber)
            .FirstOrDefaultAsync(ct);

        long sequence = (lastEntry?.SequenceNumber ?? 0) + 1;
        string previousHash = lastEntry?.RecordHash ?? AuditHashEntry.GenesisHash;

        string canonical = Canonicalize(sequence, log);
        string recordHash = ComputeSha256($"{previousHash}|{canonical}");

        var entry = new AuditHashEntry
        {
            Id = Guid.NewGuid(),
            SystemAuditLogId = log.Id,
            SequenceNumber = sequence,
            TimestampUtc = DateTime.UtcNow,
            PreviousRecordHash = previousHash,
            RecordHash = recordHash,
            CanonicalPayload = canonical,
            TenantId = null
        };

        db.AuditHashEntries.Add(entry);
        await db.SaveChangesAsync(ct);
        return entry;
    }

    public async Task<AuditChainVerificationResult> VerifyChainIntegrityAsync(
        Guid? tenantId = null,
        CancellationToken ct = default)
    {
        var entries = await db.AuditHashEntries
            .Include(e => e.SystemAuditLog)
            .OrderBy(e => e.SequenceNumber)
            .ToListAsync(ct);

        if (entries.Count == 0)
        {
            return new AuditChainVerificationResult(
                IsChainIntact: true,
                TotalRecordsVerified: 0,
                BrokenSequenceNumber: null,
                ExpectedHash: null,
                ActualHash: null,
                DetectedAnomaly: null,
                VerifiedAtUtc: DateTime.UtcNow,
                LatestRootHash: AuditHashEntry.GenesisHash
            );
        }

        string expectedPreviousHash = AuditHashEntry.GenesisHash;

        for (int i = 0; i < entries.Count; i++)
        {
            var entry = entries[i];
            long expectedSequence = i + 1;

            if (entry.SequenceNumber != expectedSequence)
            {
                return new AuditChainVerificationResult(
                    IsChainIntact: false,
                    TotalRecordsVerified: i,
                    BrokenSequenceNumber: entry.SequenceNumber,
                    ExpectedHash: null,
                    ActualHash: null,
                    DetectedAnomaly: $"Sequence gap or tampering detected: Expected sequence {expectedSequence}, found {entry.SequenceNumber}.",
                    VerifiedAtUtc: DateTime.UtcNow,
                    LatestRootHash: expectedPreviousHash
                );
            }

            if (entry.PreviousRecordHash != expectedPreviousHash)
            {
                return new AuditChainVerificationResult(
                    IsChainIntact: false,
                    TotalRecordsVerified: i,
                    BrokenSequenceNumber: entry.SequenceNumber,
                    ExpectedHash: expectedPreviousHash,
                    ActualHash: entry.PreviousRecordHash,
                    DetectedAnomaly: $"Hash chain broken at sequence {entry.SequenceNumber}: Previous hash pointer does not match preceding record hash.",
                    VerifiedAtUtc: DateTime.UtcNow,
                    LatestRootHash: expectedPreviousHash
                );
            }

            // Verify payload integrity against actual log if joined
            if (entry.SystemAuditLog != null)
            {
                string recomputedCanonical = Canonicalize(entry.SequenceNumber, entry.SystemAuditLog);
                if (recomputedCanonical != entry.CanonicalPayload)
                {
                    return new AuditChainVerificationResult(
                        IsChainIntact: false,
                        TotalRecordsVerified: i,
                        BrokenSequenceNumber: entry.SequenceNumber,
                        ExpectedHash: entry.CanonicalPayload,
                        ActualHash: recomputedCanonical,
                        DetectedAnomaly: $"Audit log payload altered retroactively at sequence {entry.SequenceNumber}.",
                        VerifiedAtUtc: DateTime.UtcNow,
                        LatestRootHash: expectedPreviousHash
                    );
                }
            }

            // Recompute record hash
            string calculatedHash = ComputeSha256($"{entry.PreviousRecordHash}|{entry.CanonicalPayload}");
            if (calculatedHash != entry.RecordHash)
            {
                return new AuditChainVerificationResult(
                    IsChainIntact: false,
                    TotalRecordsVerified: i,
                    BrokenSequenceNumber: entry.SequenceNumber,
                    ExpectedHash: calculatedHash,
                    ActualHash: entry.RecordHash,
                    DetectedAnomaly: $"Tamper-evident digest failure at sequence {entry.SequenceNumber}: Computed hash does not match stored hash.",
                    VerifiedAtUtc: DateTime.UtcNow,
                    LatestRootHash: expectedPreviousHash
                );
            }

            expectedPreviousHash = entry.RecordHash;
        }

        return new AuditChainVerificationResult(
            IsChainIntact: true,
            TotalRecordsVerified: entries.Count,
            BrokenSequenceNumber: null,
            ExpectedHash: null,
            ActualHash: null,
            DetectedAnomaly: null,
            VerifiedAtUtc: DateTime.UtcNow,
            LatestRootHash: expectedPreviousHash
        );
    }

    public string ComputeMerkleRoot(IReadOnlyList<string> leafHashes)
    {
        if (leafHashes == null || leafHashes.Count == 0)
        {
            return AuditHashEntry.GenesisHash;
        }

        var currentLayer = leafHashes.Select(h => h.ToLowerInvariant()).ToList();

        while (currentLayer.Count > 1)
        {
            var nextLayer = new List<string>();
            for (int i = 0; i < currentLayer.Count; i += 2)
            {
                string left = currentLayer[i];
                string right = (i + 1 < currentLayer.Count) ? currentLayer[i + 1] : left; // Duplicate odd leaf per RFC 6962
                nextLayer.Add(ComputeSha256(left + right));
            }
            currentLayer = nextLayer;
        }

        return currentLayer[0];
    }

    public bool VerifyMerkleProof(
        string leafHash,
        IReadOnlyList<string> proof,
        int leafIndex,
        string expectedRoot)
    {
        if (string.IsNullOrWhiteSpace(leafHash) || string.IsNullOrWhiteSpace(expectedRoot)) return false;

        string current = leafHash.ToLowerInvariant();
        int index = leafIndex;

        foreach (var sibling in proof)
        {
            if (index % 2 == 0)
            {
                current = ComputeSha256(current + sibling.ToLowerInvariant());
            }
            else
            {
                current = ComputeSha256(sibling.ToLowerInvariant() + current);
            }
            index /= 2;
        }

        return string.Equals(current, expectedRoot.ToLowerInvariant(), StringComparison.OrdinalIgnoreCase);
    }
}

