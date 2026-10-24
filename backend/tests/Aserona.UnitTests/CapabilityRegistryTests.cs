namespace Aserona.UnitTests;

using System;
using System.Collections.Generic;
using System.Linq;
using Aserona.Api.Common;
using Aserona.Api.Common.Capabilities;
using Aserona.Api.Domain.Enums;
using Xunit;

public class CapabilityRegistryTests
{
    private readonly CapabilityRegistry _registry = new();

    [Fact]
    public void Registry_ContainsThirteenAuditedCapabilities()
    {
        var capabilities = _registry.ListAll();
        Assert.Equal(13, capabilities.Count);

        var expectedIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "inventory.stock_query",
            "demand.shortage_analysis",
            "redistribution.planning",
            "procurement.policy_validation",
            "inventory.expiry_prevention",
            "procurement.supplier_risk",
            "logistics.route_optimization",
            "intelligence.forecast_calibration",
            "security.audit_monitoring",
            "delivery.tracking",
            "nlp.coordinator_query",
            "reporting.insights",
            "safety.boundary_handling"
        };

        foreach (var id in expectedIds)
        {
            Assert.True(_registry.Has(id), $"Expected capability '{id}' to be present.");
        }
    }

    [Fact]
    public void Registry_PreventsDuplicateRegistration()
    {
        var duplicate = new CapabilityDefinition(
            Id: "inventory.stock_query",
            Name: "Duplicate",
            Description: "Duplicate",
            Owner: "Owner",
            SupportedIntents: Array.Empty<string>(),
            RequiredFields: Array.Empty<string>(),
            RequiredPermissions: Array.Empty<string>(),
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: Array.Empty<string>());

        var ex = Assert.Throws<InvalidOperationException>(() => _registry.Register(duplicate));
        Assert.Contains("already registered", ex.Message);
    }

    [Fact]
    public void OperationalStatus_DistinguishesOperationalFromPartiallyImplemented()
    {
        Assert.True(_registry.IsOperational("inventory.stock_query"));
        Assert.True(_registry.IsOperational("demand.shortage_analysis"));
        Assert.True(_registry.IsOperational("redistribution.planning"));
        Assert.True(_registry.IsOperational("procurement.policy_validation"));
        Assert.True(_registry.IsOperational("intelligence.forecast_calibration"));

        // Operational capabilities promoted in Phase 4
        Assert.True(_registry.IsOperational("procurement.supplier_risk"));
        Assert.True(_registry.IsOperational("logistics.route_optimization"));

        // Operational capabilities promoted in Phase 5
        Assert.True(_registry.IsOperational("reporting.insights"));

        var operational = _registry.ListOperational();
        Assert.Equal(13, operational.Count);
    }

    [Fact]
    public void ValidateExecution_RejectsNonOperationalCapability()
    {
        var partialCap = new CapabilityDefinition(
            Id: "experimental.synthetic_preview",
            Name: "Experimental Synthetic Preview",
            Description: "Partially implemented test capability",
            Owner: "TestingService",
            SupportedIntents: Array.Empty<string>(),
            RequiredFields: Array.Empty<string>(),
            RequiredPermissions: new[] { "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: Array.Empty<string>(),
            Status: CapabilityStatus.PartiallyImplemented);
        _registry.Register(partialCap);

        var ex = Assert.Throws<InvalidOperationException>(() =>
            _registry.ValidateExecution("experimental.synthetic_preview"));

        Assert.Contains("cannot be executed because its status is 'PartiallyImplemented'", ex.Message);
    }

    [Fact]
    public void ValidateExecution_RejectsWriteOnReadOnlyCapability()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            _registry.ValidateExecution("inventory.stock_query", isWriteOperation: true));

        Assert.Contains("Read-only capability boundary breach", ex.Message);
    }

    [Fact]
    public void ValidateExecution_AllowsWriteOnStateChangingCapability()
    {
        var cap = _registry.ValidateExecution("redistribution.planning", isWriteOperation: true);
        Assert.Equal(CapabilityClassification.StateChanging, cap.Classification);
        Assert.True(cap.RequiresApproval);
    }

    [Fact]
    public void ValidateExecution_ThrowsKeyNotFoundForUnregisteredCapability()
    {
        var ex = Assert.Throws<KeyNotFoundException>(() =>
            _registry.ValidateExecution("unknown.capability"));

        Assert.Contains("not registered", ex.Message);
    }

    [Fact]
    public void ListByIntent_ReturnsOnlyOperationalCapabilitiesForIntent()
    {
        var caps = _registry.ListByIntent("ShortageResolution");
        var ids = caps.Select(c => c.Id).ToList();

        Assert.Contains("demand.shortage_analysis", ids);
        Assert.Contains("redistribution.planning", ids);
        Assert.Contains("procurement.policy_validation", ids);
    }

    [Fact]
    public void TaskResultStatus_EnumValues_SerializeCorrectly()
    {
        var status = TaskResultStatus.Success;
        Assert.Equal("Success", status.ToString());

        var partial = TaskResultStatus.PartialResult;
        Assert.Equal("PartialResult", partial.ToString());
    }

    [Fact]
    public void ErrorResponse_ContainsStandardizedCategoriesAndCodes()
    {
        var err = new ErrorResponse(
            message: "Capability not operational",
            errorCode: ErrorCode.CapabilityNotOperational,
            category: ErrorCode.UnsupportedCapability,
            isRetryable: false);

        Assert.Equal(ErrorCode.CapabilityNotOperational, err.ErrorCode);
        Assert.Equal(ErrorCode.UnsupportedCapability, err.Category);
        Assert.False(err.IsRetryable);
        Assert.Equal("Capability not operational", err.Message);
    }
}
