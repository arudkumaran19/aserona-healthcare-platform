using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Compliance.DualApproval;

public sealed class DualApprovalService(AseronaDbContext db) : IDualApprovalService
{
    public async Task<DualApprovalRequest> CreateRequestAsync(
        string operationType,
        string targetResourceId,
        string payloadJson,
        string initiatorId,
        string initiatorEmail,
        string initiatorRole,
        Guid? tenantId = null,
        CancellationToken ct = default)
    {
        var request = new DualApprovalRequest
        {
            Id = Guid.NewGuid(),
            OperationType = operationType.Trim(),
            TargetResourceId = targetResourceId.Trim(),
            PayloadJson = payloadJson,
            InitiatorId = initiatorId.Trim(),
            InitiatorEmail = initiatorEmail.Trim(),
            InitiatorRole = initiatorRole.Trim(),
            Status = DualApprovalStatus.PendingFirstApproval,
            CreatedAtUtc = DateTime.UtcNow,
            TenantId = tenantId
        };

        db.DualApprovalRequests.Add(request);
        await db.SaveChangesAsync(ct);
        return request;
    }

    public async Task<DualApprovalRequest> ApproveRequestAsync(
        Guid requestId,
        string approverId,
        string approverEmail,
        string approverRole,
        string reason,
        CancellationToken ct = default)
    {
        var request = await db.DualApprovalRequests.FindAsync([requestId], ct)
            ?? throw new InvalidOperationException($"Dual approval request '{requestId}' was not found.");

        if (request.Status == DualApprovalStatus.Approved)
        {
            throw new InvalidOperationException("Request has already been fully approved.");
        }

        if (request.Status == DualApprovalStatus.Rejected)
        {
            throw new InvalidOperationException("Request has been rejected and cannot be approved.");
        }

        // Rule 1: Self-approval forbidden (initiator cannot approve)
        if (string.Equals(request.InitiatorId, approverId.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Self-approval violation: The operation initiator cannot approve their own request.");
        }

        if (request.Status == DualApprovalStatus.PendingFirstApproval)
        {
            request.FirstApproverId = approverId.Trim();
            request.FirstApproverEmail = approverEmail.Trim();
            request.FirstApprovedAtUtc = DateTime.UtcNow;
            request.FirstApprovalReason = reason.Trim();
            request.Status = DualApprovalStatus.PendingSecondApproval;
        }
        else if (request.Status == DualApprovalStatus.PendingSecondApproval)
        {
            // Rule 2: Separation of duties (Approver 1 != Approver 2)
            if (string.Equals(request.FirstApproverId, approverId.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("Separation of duties violation: The second approver must be distinct from the first approver.");
            }

            request.SecondApproverId = approverId.Trim();
            request.SecondApproverEmail = approverEmail.Trim();
            request.SecondApprovedAtUtc = DateTime.UtcNow;
            request.SecondApprovalReason = reason.Trim();
            request.Status = DualApprovalStatus.Approved;
            request.CompletedAtUtc = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        return request;
    }

    public async Task<DualApprovalRequest> RejectRequestAsync(
        Guid requestId,
        string rejectorId,
        string rejectorEmail,
        string reason,
        CancellationToken ct = default)
    {
        var request = await db.DualApprovalRequests.FindAsync([requestId], ct)
            ?? throw new InvalidOperationException($"Dual approval request '{requestId}' was not found.");

        request.Status = DualApprovalStatus.Rejected;
        request.RejectedByActorId = rejectorId.Trim();
        request.RejectionReason = reason.Trim();
        request.CompletedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return request;
    }

    public async Task<List<DualApprovalRequest>> GetPendingRequestsAsync(
        Guid? tenantId = null,
        CancellationToken ct = default)
    {
        var q = db.DualApprovalRequests.AsNoTracking().AsQueryable();
        if (tenantId.HasValue)
        {
            q = q.Where(r => r.TenantId == null || r.TenantId == tenantId.Value);
        }

        return await q
            .Where(r => r.Status == DualApprovalStatus.PendingFirstApproval || r.Status == DualApprovalStatus.PendingSecondApproval)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(ct);
    }
}

