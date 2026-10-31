using System;

namespace Aserona.Api.Features.Compliance.DualApproval;

public enum DualApprovalStatus
{
    PendingFirstApproval = 0,
    PendingSecondApproval = 1,
    Approved = 2,
    Rejected = 3
}

/// <summary>
/// Configurable dual-authorization policy governing critical pharmaceutical operations.
/// </summary>
public sealed class DualApprovalPolicy
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OperationType { get; set; } = string.Empty; // HIGH_VALUE_REDISTRIBUTION, BATCH_QUARANTINE_RELEASE, EXCEPTIONAL_ADJUSTMENT
    public string RequiredRole1 { get; set; } = "HospitalAdmin";
    public string RequiredRole2 { get; set; } = "InventoryManager";
    public decimal? ThresholdAmount { get; set; }
    public bool IsEnabled { get; set; } = true;
    public Guid? TenantId { get; set; }
}

/// <summary>
/// Dual-authorization request tracking two distinct authorized individuals (separation of duties).
/// Invariant: Initiator cannot approve; Approver 1 != Approver 2.
/// </summary>
public sealed class DualApprovalRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string OperationType { get; set; } = string.Empty;
    public string TargetResourceId { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = string.Empty;

    public string InitiatorId { get; set; } = string.Empty;
    public string InitiatorEmail { get; set; } = string.Empty;
    public string InitiatorRole { get; set; } = string.Empty;

    public string? FirstApproverId { get; set; }
    public string? FirstApproverEmail { get; set; }
    public DateTime? FirstApprovedAtUtc { get; set; }
    public string? FirstApprovalReason { get; set; }

    public string? SecondApproverId { get; set; }
    public string? SecondApproverEmail { get; set; }
    public DateTime? SecondApprovedAtUtc { get; set; }
    public string? SecondApprovalReason { get; set; }

    public DualApprovalStatus Status { get; set; } = DualApprovalStatus.PendingFirstApproval;
    public string? RejectionReason { get; set; }
    public string? RejectedByActorId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    public Guid? TenantId { get; set; }
}

