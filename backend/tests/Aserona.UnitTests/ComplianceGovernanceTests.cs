using System;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Aserona.Api.Features.Compliance.Governance.DTOs;
using Aserona.Api.Features.Compliance.Governance.Services;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.UnitTests;

public sealed class ComplianceGovernanceTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task GetEffectivePolicy_ReturnsJurisdictionDefaults_WhenNoCustomPolicyExists()
    {
        using var db = CreateInMemoryDb();
        var service = new CompliancePolicyService(db);

        var usPolicy = await service.GetEffectivePolicyAsync("US_FDA", null);
        Assert.Equal("US_FDA", usPolicy.JurisdictionCode);
        Assert.True(usPolicy.RequiresUnitLevelSerialization);
        Assert.True(usPolicy.RequiresEpcisCapture);
        Assert.True(usPolicy.RequiresEdiExchange);
        Assert.Equal(6, usPolicy.AuditRetentionYears);

        var whoPolicy = await service.GetEffectivePolicyAsync("WHO_GLOBAL", null);
        Assert.Equal("WHO_GLOBAL", whoPolicy.JurisdictionCode);
        Assert.False(whoPolicy.RequiresUnitLevelSerialization);
        Assert.Equal(7, whoPolicy.AuditRetentionYears);
    }

    [Fact]
    public async Task CreateOrUpdatePolicy_SavesTenantCustomPolicy_AndRetrievesIt()
    {
        using var db = CreateInMemoryDb();
        var service = new CompliancePolicyService(db);
        var tenantId = Guid.NewGuid();

        var request = new CreatePolicyRequest(
            ProfileName: "Custom Hospital Policy",
            JurisdictionCode: "CUSTOM_US",
            RequiresUnitLevelSerialization: true,
            RequiresDualApprovalForQuarantineRelease: true,
            RequiresDualApprovalForHighValueTransfer: true,
            HighValueThreshold: 2500m,
            AuditRetentionYears: 10,
            RequiresEpcisCapture: true,
            RequiresEdiExchange: false,
            RequiresHashChainedAudit: true,
            IsDefault: true
        );

        var created = await service.CreateOrUpdatePolicyAsync(request, tenantId);
        Assert.Equal("Custom Hospital Policy", created.ProfileName);
        Assert.Equal(2500m, created.HighValueThreshold);

        var retrieved = await service.GetEffectivePolicyAsync("CUSTOM_US", tenantId);
        Assert.Equal("Custom Hospital Policy", retrieved.ProfileName);
        Assert.Equal(tenantId, retrieved.TenantId);
        Assert.Equal(2500m, retrieved.HighValueThreshold);
    }

    [Fact]
    public async Task EvaluateOperation_IdentifiesViolations_WhenControlsMissing()
    {
        using var db = CreateInMemoryDb();
        var service = new CompliancePolicyService(db);

        // US DSCSA requires unit serialization, EPCIS event, dual approval for quarantine, etc.
        var request = new ComplianceEvaluationRequest(
            OperationType: "QUARANTINE_RELEASE",
            SerializedItemCount: 0,
            EstimatedTotalValue: 15000m,
            JurisdictionCode: "US_FDA",
            TenantId: null,
            HasPhysicalScanVerification: false,
            HasDualApproval: false,
            HasEpcisEvent: false,
            HasEdiAsn: false
        );

        var result = await service.EvaluateOperationAsync(request);

        Assert.False(result.IsAllowed);
        Assert.Contains(result.Violations, v => v.Contains("unit-level serialized"));
        Assert.Contains(result.Violations, v => v.Contains("dual authorized"));
        Assert.Contains(result.Violations, v => v.Contains("EPCIS"));
        Assert.NotEmpty(result.Disclaimer);
    }

    [Fact]
    public async Task EvaluateOperation_Passes_WhenAllRequiredControlsSatisfied()
    {
        using var db = CreateInMemoryDb();
        var service = new CompliancePolicyService(db);

        var request = new ComplianceEvaluationRequest(
            OperationType: "QUARANTINE_RELEASE",
            SerializedItemCount: 50,
            EstimatedTotalValue: 15000m,
            JurisdictionCode: "US_FDA",
            TenantId: null,
            HasPhysicalScanVerification: true,
            HasDualApproval: true,
            HasEpcisEvent: true,
            HasEdiAsn: true
        );

        var result = await service.EvaluateOperationAsync(request);

        Assert.True(result.IsAllowed);
        Assert.Empty(result.Violations);
        Assert.NotEmpty(result.RequiredControls);
    }

    [Fact]
    public async Task GetReadinessAssessments_ReturnFullCapabilities_WithLegalDisclaimer()
    {
        using var db = CreateInMemoryDb();
        var service = new CompliancePolicyService(db);

        var dscsa = await service.GetDscsaReadinessAssessmentAsync(null);
        Assert.Equal("US Drug Supply Chain Security Act (DSCSA)", dscsa.FrameworkName);
        Assert.True(dscsa.TechnicalReadinessPercentage >= 100m);
        Assert.Equal(5, dscsa.CapabilitiesAssessedCount);
        Assert.Contains("does not constitute a legal declaration", dscsa.Disclaimer);

        var part11 = await service.GetPart11ReadinessAssessmentAsync(null);
        Assert.Equal("FDA 21 CFR Part 11 (Electronic Records & Electronic Signatures)", part11.FrameworkName);
        Assert.Equal(5, part11.CapabilitiesAssessedCount);
        Assert.Contains("does not constitute a legal declaration", part11.Disclaimer);
    }
}

