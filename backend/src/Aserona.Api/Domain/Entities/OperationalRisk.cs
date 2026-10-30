namespace Aserona.Api.Domain.Entities;

using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

/// <summary>
/// Operational risk detected by autonomous proactive monitoring sweeps across facilities.
/// </summary>
[Table("OperationalRisks")]
public class OperationalRisk
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid? FacilityId { get; set; }

    [Required]
    [MaxLength(50)]
    public string RiskCategory { get; set; } = "InventoryRisk"; // InventoryRisk, ExpiryRisk, ProcurementRisk, ColdChainRisk, DeliveryRisk, FacilityRisk

    [Required]
    [MaxLength(30)]
    public string Severity { get; set; } = "Moderate"; // Critical, High, Moderate, Low, Informational

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Detected"; // Detected, Evaluated, RecommendationGenerated, AwaitingReview, Accepted, Rejected, InProgress, Resolved, Dismissed

    [Required]
    [MaxLength(250)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(2000)]
    public string Evidence { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string DetectionMethod { get; set; } = "AutonomousSweep";

    public double ConfidenceScore { get; set; } = 0.95;

    [MaxLength(500)]
    public string? RecommendedAction { get; set; }

    [MaxLength(100)]
    public string? RelatedEntityId { get; set; }

    [MaxLength(50)]
    public string? RelatedEntityType { get; set; }

    [Required]
    [MaxLength(150)]
    public string DeduplicationFingerprint { get; set; } = string.Empty;

    public DateTime DetectedAtUtc { get; set; } = DateTime.UtcNow;

    public DateTime? ResolvedAtUtc { get; set; }

    [MaxLength(500)]
    public string? ResolutionNotes { get; set; }
}

/// <summary>
/// Proactive, actionable recommendation generated from an operational risk finding.
/// </summary>
[Table("ProactiveRecommendations")]
public class ProactiveRecommendation
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid RiskId { get; set; }

    public Guid? FacilityId { get; set; }

    [Required]
    [MaxLength(50)]
    public string RecommendedActionType { get; set; } = "RedistributeStock"; // RedistributeStock, ReviewPurchaseOrder, InvestigateColdChain, ReviewSupplierDelay, RecalculateSafetyStock, AlternativeSupplier

    [Required]
    [MaxLength(1000)]
    public string Explanation { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string SupportingDataJson { get; set; } = "{}";

    [MaxLength(500)]
    public string PotentialImpact { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string RequiredRole { get; set; } = "FacilityManager";

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "AwaitingReview"; // AwaitingReview, Accepted, Rejected, Executed

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

