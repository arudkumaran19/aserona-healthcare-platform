using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace Aserona.Api.Features.Compliance.DualApproval;

public interface IDualApprovalService
{
    Task<DualApprovalRequest> CreateRequestAsync(
        string operationType,
        string targetResourceId,
        string payloadJson,
        string initiatorId,
        string initiatorEmail,
        string initiatorRole,
        Guid? tenantId = null,
        CancellationToken ct = default);

    Task<DualApprovalRequest> ApproveRequestAsync(
        Guid requestId,
        string approverId,
        string approverEmail,
        string approverRole,
        string reason,
        CancellationToken ct = default);

    Task<DualApprovalRequest> RejectRequestAsync(
        Guid requestId,
        string rejectorId,
        string rejectorEmail,
        string reason,
        CancellationToken ct = default);

    Task<List<DualApprovalRequest>> GetPendingRequestsAsync(
        Guid? tenantId = null,
        CancellationToken ct = default);
}

