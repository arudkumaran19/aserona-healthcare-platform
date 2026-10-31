using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Compliance.Audit;
using Aserona.Api.Features.Compliance.DualApproval;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

public record CreateDualApprovalRequestDto(
    string OperationType,
    string TargetResourceId,
    string PayloadJson
);

public record ApproveDualApprovalRequestDto(
    string Reason
);

public record RejectDualApprovalRequestDto(
    string Reason
);

[ApiController]
[Route("api/compliance")]
[Authorize]
public sealed class AuditIntegrityController(
    IAuditIntegrityService auditIntegrityService,
    IDualApprovalService dualApprovalService) : ControllerBase
{
    private Guid? CurrentTenantId
    {
        get
        {
            var claim = User.FindFirst("tenant_id")?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    private string CurrentActorId => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.Identity?.Name ?? "Anonymous";
    private string CurrentActorEmail => User.FindFirst(ClaimTypes.Email)?.Value ?? User.Identity?.Name ?? "Unknown";
    private string CurrentActorRole => User.FindFirst(ClaimTypes.Role)?.Value ?? "User";

    /// <summary>
    /// Verifies the cryptographic integrity of the append-only SHA-256 audit hash chain.
    /// Detects retroactive record modifications, sequence gaps, or tampering.
    /// </summary>
    [HttpGet("audit/integrity/verify")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<AuditChainVerificationResult>>> VerifyAuditChain(CancellationToken ct)
    {
        var result = await auditIntegrityService.VerifyChainIntegrityAsync(CurrentTenantId, ct);
        return Ok(new ApiResponse<AuditChainVerificationResult>(result));
    }

    /// <summary>
    /// Submits a request for dual-authorization on high-consequence operations (quarantine release, high-value transfer).
    /// </summary>
    [HttpPost("dual-approval/requests")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<DualApprovalRequest>>> CreateDualApprovalRequest(
        [FromBody] CreateDualApprovalRequestDto dto,
        CancellationToken ct)
    {
        var request = await dualApprovalService.CreateRequestAsync(
            dto.OperationType,
            dto.TargetResourceId,
            dto.PayloadJson,
            CurrentActorId,
            CurrentActorEmail,
            CurrentActorRole,
            CurrentTenantId,
            ct);

        return Created($"/api/compliance/dual-approval/requests/{request.Id}", new ApiResponse<DualApprovalRequest>(request));
    }

    /// <summary>
    /// Records first or second approval stage. Enforces strict separation of duties and prohibits self-approval.
    /// </summary>
    [HttpPost("dual-approval/requests/{id:guid}/approve")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<DualApprovalRequest>>> ApproveDualApprovalRequest(
        Guid id,
        [FromBody] ApproveDualApprovalRequestDto dto,
        CancellationToken ct)
    {
        try
        {
            var updated = await dualApprovalService.ApproveRequestAsync(
                id,
                CurrentActorId,
                CurrentActorEmail,
                CurrentActorRole,
                dto.Reason,
                ct);

            return Ok(new ApiResponse<DualApprovalRequest>(updated));
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { code = "APPROVAL_VIOLATION", message = ex.Message });
        }
    }

    /// <summary>
    /// Rejects a dual-approval request with audit justification.
    /// </summary>
    [HttpPost("dual-approval/requests/{id:guid}/reject")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<DualApprovalRequest>>> RejectDualApprovalRequest(
        Guid id,
        [FromBody] RejectDualApprovalRequestDto dto,
        CancellationToken ct)
    {
        try
        {
            var updated = await dualApprovalService.RejectRequestAsync(
                id,
                CurrentActorId,
                CurrentActorEmail,
                dto.Reason,
                ct);

            return Ok(new ApiResponse<DualApprovalRequest>(updated));
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { code = "REQUEST_NOT_FOUND", message = ex.Message });
        }
    }

    /// <summary>
    /// Lists all pending dual-approval workflows awaiting authorized action.
    /// </summary>
    [HttpGet("dual-approval/requests")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<List<DualApprovalRequest>>>> GetPendingRequests(CancellationToken ct)
    {
        var list = await dualApprovalService.GetPendingRequestsAsync(CurrentTenantId, ct);
        return Ok(new ApiResponse<List<DualApprovalRequest>>(list));
    }
}

