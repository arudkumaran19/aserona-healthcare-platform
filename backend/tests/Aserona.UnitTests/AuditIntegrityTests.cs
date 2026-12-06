using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Compliance.Audit;
using Aserona.Api.Features.Compliance.DualApproval;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Aserona.UnitTests;

public sealed class AuditIntegrityTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task AuditIntegrity_BuildsAndVerifiesChain_Successfully()
    {
        using var db = CreateInMemoryDb();
        var service = new AuditIntegrityService(db);

        var log1 = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "BATCH_COMMISSIONED",
            ResourceType = "MedicineBatch",
            ResourceId = "BATCH-001",
            ActorId = "user-1",
            Outcome = "Success",
            Timestamp = DateTimeOffset.UtcNow.AddMinutes(-5)
        };
        var log2 = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "INVENTORY_RECEIPT",
            ResourceType = "FacilityInventory",
            ResourceId = "INV-001",
            ActorId = "user-2",
            Outcome = "Success",
            Timestamp = DateTimeOffset.UtcNow
        };

        db.SystemAuditLogs.AddRange(log1, log2);
        await db.SaveChangesAsync();

        var entry1 = await service.AppendHashAsync(log1);
        Assert.Equal(1, entry1.SequenceNumber);
        Assert.Equal(AuditHashEntry.GenesisHash, entry1.PreviousRecordHash);
        Assert.NotEmpty(entry1.RecordHash);

        var entry2 = await service.AppendHashAsync(log2);
        Assert.Equal(2, entry2.SequenceNumber);
        Assert.Equal(entry1.RecordHash, entry2.PreviousRecordHash);

        // Verify chain integrity
        var verification = await service.VerifyChainIntegrityAsync();
        Assert.True(verification.IsChainIntact);
        Assert.Equal(2, verification.TotalRecordsVerified);
        Assert.Null(verification.BrokenSequenceNumber);
    }

    [Fact]
    public async Task AuditIntegrity_DetectsTamperedPayload()
    {
        using var db = CreateInMemoryDb();
        var service = new AuditIntegrityService(db);

        var log = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "QUARANTINE_RELEASE",
            ResourceType = "MedicineBatch",
            ResourceId = "BATCH-99",
            Reason = "Initial approval",
            Timestamp = DateTimeOffset.UtcNow
        };
        db.SystemAuditLogs.Add(log);
        await db.SaveChangesAsync();

        await service.AppendHashAsync(log);

        // Tamper with underlying log record
        log.Reason = "Illegitimately modified reason";
        await db.SaveChangesAsync();

        // Verify chain detects tampering
        var verification = await service.VerifyChainIntegrityAsync();
        Assert.False(verification.IsChainIntact);
        Assert.Equal(1, verification.BrokenSequenceNumber);
        Assert.Contains("altered retroactively", verification.DetectedAnomaly);
    }

    [Fact]
    public void AuditIntegrity_MerkleTree_ComputesRootAndVerifiesProof()
    {
        var service = new AuditIntegrityService(null!);

        var leafHashes = new List<string>
        {
            AuditIntegrityService.ComputeSha256("leaf1"),
            AuditIntegrityService.ComputeSha256("leaf2"),
            AuditIntegrityService.ComputeSha256("leaf3"),
            AuditIntegrityService.ComputeSha256("leaf4")
        };

        string root = service.ComputeMerkleRoot(leafHashes);
        Assert.NotEmpty(root);
        Assert.Equal(64, root.Length);

        // Manual proof for leaf 0: sibling is leaf 1, parent sibling is hash(leaf2+leaf3)
        string h0 = leafHashes[0];
        string h1 = leafHashes[1];
        string h23 = AuditIntegrityService.ComputeSha256(leafHashes[2] + leafHashes[3]);
        var proof = new List<string> { h1, h23 };

        bool isValid = service.VerifyMerkleProof(h0, proof, 0, root);
        Assert.True(isValid);

        // Tampered leaf fails verification
        bool isInvalid = service.VerifyMerkleProof(AuditIntegrityService.ComputeSha256("tampered"), proof, 0, root);
        Assert.False(isInvalid);
    }

    [Fact]
    public async Task DualApproval_EnforcesSeparationOfDutiesAndProhibitsSelfApproval()
    {
        using var db = CreateInMemoryDb();
        var service = new DualApprovalService(db);

        string initiatorId = "dr-smith";
        var request = await service.CreateRequestAsync(
            "BATCH_QUARANTINE_RELEASE",
            "BATCH-VACCINE-01",
            "{\"batchId\":\"BATCH-VACCINE-01\"}",
            initiatorId,
            "smith@hospital.org",
            "MedicalOfficer");

        Assert.Equal(DualApprovalStatus.PendingFirstApproval, request.Status);

        // Violation: Initiator cannot approve
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ApproveRequestAsync(request.Id, initiatorId, "smith@hospital.org", "Admin", "Self-approval attempt"));

        // Stage 1 approval by first authorized approver
        string firstApprover = "quality-manager-john";
        var stage1 = await service.ApproveRequestAsync(request.Id, firstApprover, "john@hospital.org", "QualityManager", "First stage verified");
        Assert.Equal(DualApprovalStatus.PendingSecondApproval, stage1.Status);

        // Violation: First approver cannot also be second approver (separation of duties)
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ApproveRequestAsync(request.Id, firstApprover, "john@hospital.org", "QualityManager", "Second stage attempt by same person"));

        // Stage 2 approval by distinct authorized approver
        string secondApprover = "pharmacist-alice";
        var finalStage = await service.ApproveRequestAsync(request.Id, secondApprover, "alice@hospital.org", "ChiefPharmacist", "Final clinical safety sign-off");
        Assert.Equal(DualApprovalStatus.Approved, finalStage.Status);
        Assert.NotNull(finalStage.CompletedAtUtc);
    }

    [Fact]
    public async Task AuditIntegrityBackgroundService_ExecutesVerificationSuccessfully()
    {
        var services = new Microsoft.Extensions.DependencyInjection.ServiceCollection();
        var dbName = Guid.NewGuid().ToString();
        services.AddDbContext<AseronaDbContext>(options => options.UseInMemoryDatabase(dbName));
        services.AddScoped<IAuditIntegrityService, AuditIntegrityService>();
        services.AddLogging();

        using var provider = services.BuildServiceProvider();
        var scopeFactory = provider.GetRequiredService<Microsoft.Extensions.DependencyInjection.IServiceScopeFactory>();
        var logger = provider.GetRequiredService<Microsoft.Extensions.Logging.ILogger<AuditIntegrityBackgroundService>>();

        // Seed an audit log and valid hash entry
        using (var scope = scopeFactory.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AseronaDbContext>();
            var integrity = scope.ServiceProvider.GetRequiredService<IAuditIntegrityService>();
            var log = new SystemAuditLog
            {
                Id = Guid.NewGuid(),
                Action = "BATCH_INSPECTED",
                ResourceType = "MedicineBatch",
                ResourceId = "BATCH-TEST-1",
                Timestamp = DateTimeOffset.UtcNow
            };
            db.SystemAuditLogs.Add(log);
            await db.SaveChangesAsync();
            await integrity.AppendHashAsync(log);
        }

        var daemon = new AuditIntegrityBackgroundService(scopeFactory, logger, TimeSpan.FromMinutes(5));
        var verificationResult = await daemon.PerformIntegrityCheckAsync();

        Assert.True(verificationResult.IsChainIntact);
        Assert.Equal(1, verificationResult.TotalRecordsVerified);
        Assert.Null(verificationResult.BrokenSequenceNumber);
    }
}

