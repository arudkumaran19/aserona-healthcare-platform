using System;

namespace Aserona.Api.Features.Compliance.Governance.Models;

/// <summary>
/// Configurable compliance profile governing regulatory rules per jurisdiction and tenant.
/// Avoids hardcoding US DSCSA or EU FMD requirements globally.
/// </summary>
public sealed class CompliancePolicy
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string ProfileName { get; set; } = "Default Global";
    public string JurisdictionCode { get; set; } = "WHO_GLOBAL"; // US_FDA, EU_EMA, WHO_GLOBAL, CUSTOM

    public bool RequiresUnitLevelSerialization { get; set; } = false;
    public bool RequiresDualApprovalForQuarantineRelease { get; set; } = true;
    public bool RequiresDualApprovalForHighValueTransfer { get; set; } = true;
    public decimal HighValueThreshold { get; set; } = 10000m;

    public int AuditRetentionYears { get; set; } = 7; // e.g. 6 for DSCSA, 7 standard, 10 EU
    public bool RequiresEpcisCapture { get; set; } = false;
    public bool RequiresEdiExchange { get; set; } = false;
    public bool RequiresHashChainedAudit { get; set; } = true;

    public bool IsDefault { get; set; } = false;
    public DateTime EffectiveFromUtc { get; set; } = DateTime.UtcNow;
    public DateTime? EffectiveToUtc { get; set; }
    public Guid? TenantId { get; set; }
}

