namespace Aserona.Api.Common.Capabilities;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CapabilityStatus
{
    Operational,
    PartiallyImplemented,
    Disabled,
    Planned
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CapabilityClassification
{
    ReadOnly,
    StateChanging
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum CapabilityRiskTier
{
    LowReadOnly,
    ModerateAnalytical,
    HighTransferProposal,
    CriticalProcurementCommitment
}

public sealed record CapabilityDefinition(
    string Id,
    string Name,
    string Description,
    string Owner,
    IReadOnlyList<string> SupportedIntents,
    IReadOnlyList<string> RequiredFields,
    IReadOnlyList<string> RequiredPermissions,
    CapabilityClassification Classification,
    CapabilityRiskTier RiskTier,
    IReadOnlyList<string> Dependencies,
    double TimeoutSeconds = 30.0,
    int MaxRetries = 2,
    bool RequiresApproval = false,
    CapabilityStatus Status = CapabilityStatus.Operational,
    string Version = "1.0.0")
{
    public bool IsOperational => Status == CapabilityStatus.Operational;
    public bool IsStateChanging => Classification == CapabilityClassification.StateChanging;
}

public interface ICapabilityRegistry
{
    CapabilityDefinition Get(string capabilityId);
    bool Has(string capabilityId);
    bool IsOperational(string capabilityId);
    IReadOnlyList<CapabilityDefinition> ListAll();
    IReadOnlyList<CapabilityDefinition> ListOperational();
    IReadOnlyList<CapabilityDefinition> ListByIntent(string intent);
    CapabilityDefinition ValidateExecution(string capabilityId, bool isWriteOperation = false);
}
