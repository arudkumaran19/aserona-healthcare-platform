using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Security;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/procurement/receiving")]
[Authorize]
public sealed class AsnReceivingController : ControllerBase
{
    private readonly IAsnVerificationService _service;
    private readonly CurrentUserService _currentUser;

    public AsnReceivingController(
        IAsnVerificationService service,
        CurrentUserService currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    [HttpGet("verify/{trackingNumber}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<AsnVerificationResultDto>>> VerifyByTrackingNumber(
        string trackingNumber,
        CancellationToken cancellationToken = default)
    {
        var result = await _service.VerifyAsnShipmentAsync(trackingNumber, null, cancellationToken);
        return Ok(new ApiResponse<AsnVerificationResultDto>(result));
    }

    [HttpPost("verify")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<AsnVerificationResultDto>>> VerifyScannedShipment(
        [FromQuery] string trackingNumber,
        [FromBody] IReadOnlyList<ScannedAsnItemDto> scannedItems,
        CancellationToken cancellationToken = default)
    {
        var result = await _service.VerifyAsnShipmentAsync(trackingNumber, scannedItems, cancellationToken);
        return Ok(new ApiResponse<AsnVerificationResultDto>(result));
    }

    [HttpPost("confirm")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ConfirmAsnReceiptResponse>>> ConfirmReceiving(
        [FromBody] ConfirmAsnReceiptRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        var role = _currentUser.Roles.FirstOrDefault() ?? "OperationalStaff";

        var response = await _service.ConfirmPhysicalReceivingAsync(request, userId, role, cancellationToken);
        return Ok(new ApiResponse<ConfirmAsnReceiptResponse>(response));
    }
}

