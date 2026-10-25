using System;
using System.Net.Mime;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;

namespace Aserona.Api.Features.Redistribution;

[ApiController]
[Route("api/transfers")]
[Produces(MediaTypeNames.Application.Json)]
public class TransferOperationsController : ControllerBase
{
    private readonly ITransferService _transferService;

    public TransferOperationsController(ITransferService transferService)
    {
        _transferService = transferService;
    }

    [HttpPost("{id:guid}/approve")]
    [Authorize(Policy = "ProcurementApprovalAccess")]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType(typeof(ApiResponse<TransferResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ApproveTransfer(
        [FromRoute] Guid id,
        [FromBody] SubmitTransferNotesDto? body = null,
        CancellationToken ct = default)
    {
        var approverId = GetCurrentUserId();
        var result = await _transferService.ApproveTransferInternalAsync(id, approverId, body?.Notes, ct);
        if (!result.Success)
        {
            return BadRequest(new ErrorResponse(result.Message, "APPROVAL_FAILED", result.Errors));
        }

        return Ok(result);
    }

    [HttpPatch("{id:guid}/status")]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType(typeof(ApiResponse<TransferResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateTransferStatus(
        [FromRoute] Guid id,
        [FromBody] UpdateTransferStatusDto request,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var statusStr = request.Status?.Trim();

        if (string.Equals(statusStr, "InTransit", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(statusStr, "Dispatched", StringComparison.OrdinalIgnoreCase))
        {
            var dispatchReq = new DispatchTransferRequest
            {
                UserId = userId,
                Notes = request.Proof != null ? System.Text.Json.JsonSerializer.Serialize(request.Proof) : null
            };
            var result = await _transferService.DispatchTransferAsync(id, dispatchReq, ct);
            if (!result.Success)
            {
                return BadRequest(new ErrorResponse(result.Message, "STATUS_UPDATE_FAILED", result.Errors));
            }
            return Ok(result);
        }

        if (string.Equals(statusStr, "Delivered", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(statusStr, "Received", StringComparison.OrdinalIgnoreCase))
        {
            var receiveReq = new ReceiveTransferRequest
            {
                ReceivedByUserId = userId,
                Notes = request.Proof != null ? System.Text.Json.JsonSerializer.Serialize(request.Proof) : null
            };
            var result = await _transferService.ReceiveTransferAsync(id, receiveReq, ct);
            if (!result.Success)
            {
                return BadRequest(new ErrorResponse(result.Message, "STATUS_UPDATE_FAILED", result.Errors));
            }
            return Ok(result);
        }

        return BadRequest(new ErrorResponse($"Unsupported status transition to '{statusStr}'", "INVALID_STATUS"));
    }

    /// <summary>
    /// GET /api/transfers/summary - Aggregate metrics for redistribution dashboard
    /// </summary>
    [HttpGet("summary")]
    [ProducesResponseType(typeof(TransferSummaryResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetTransferSummary([FromQuery] Guid? facilityId = null, CancellationToken ct = default)
    {
        var summary = await _transferService.GetTransferSummaryAsync(facilityId, ct);
        return Ok(summary);
    }

    /// <summary>
    /// GET /api/transfers/{id}/history - Explicit audit and status transition history
    /// </summary>
    [HttpGet("{id:guid}/history")]
    [ProducesResponseType(typeof(ApiResponse<List<TransferStatusHistoryDto>>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetTransferHistory([FromRoute] Guid id, CancellationToken ct = default)
    {
        var transfer = await _transferService.GetTransferByIdAsync(id, ct);
        if (transfer == null)
        {
            return NotFound(new ErrorResponse($"Transfer request with ID {id} not found.", "NOT_FOUND"));
        }

        return Ok(ApiResponse<List<TransferStatusHistoryDto>>.Ok(transfer.StatusHistory));
    }

    /// <summary>
    /// PUT /api/transfers/{id} - Update draft transfer details
    /// </summary>
    [HttpPut("{id:guid}")]
    [Consumes(MediaTypeNames.Application.Json)]
    [ProducesResponseType(typeof(ApiResponse<TransferResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> UpdateTransfer(
        [FromRoute] Guid id,
        [FromBody] UpdateTransferRequest request,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var result = await _transferService.UpdateTransferAsync(id, request, userId, ct);
        if (!result.Success)
        {
            return BadRequest(new ErrorResponse(result.Message, "UPDATE_FAILED", result.Errors));
        }
        return Ok(result);
    }

    /// <summary>
    /// DELETE /api/transfers/{id} - Cancel a transfer
    /// </summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(ApiResponse<TransferResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CancelTransfer(
        [FromRoute] Guid id,
        [FromQuery] string? reason = null,
        CancellationToken ct = default)
    {
        var userId = GetCurrentUserId();
        var result = await _transferService.CancelTransferAsync(id, userId, reason, ct);
        if (!result.Success)
        {
            return BadRequest(new ErrorResponse(result.Message, "CANCEL_FAILED", result.Errors));
        }
        return Ok(result);
    }

    /// <summary>
    /// GET /api/transfers/route-preview - Calculate route and road distance between any two facilities
    /// </summary>
    [HttpGet("route-preview")]
    [ProducesResponseType(typeof(ApiResponse<RouteResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> GetRoutePreview(
        [FromQuery] Guid sourceFacilityId,
        [FromQuery] Guid destinationFacilityId,
        CancellationToken ct = default)
    {
        var result = await _transferService.CalculateRoutePreviewAsync(sourceFacilityId, destinationFacilityId, ct);
        if (!result.Success)
        {
            return BadRequest(new ErrorResponse(result.Message, "ROUTING_FAILED", result.Errors));
        }

        return Ok(result);
    }

    private Guid GetCurrentUserId()
    {
        var subClaim = User?.FindFirst("sub")?.Value ?? User?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (!string.IsNullOrEmpty(subClaim) && Guid.TryParse(subClaim, out var parsedGuid))
        {
            return parsedGuid;
        }

        return Constants.SystemUsers.DefaultTestUserId;
    }
}
