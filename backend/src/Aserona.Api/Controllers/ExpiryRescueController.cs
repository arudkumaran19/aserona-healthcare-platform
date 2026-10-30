using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Security;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/inventory/expiry-rescue")]
public sealed class ExpiryRescueController : ControllerBase
{
    private readonly IExpiryRescueService _service;
    private readonly CurrentUserService _currentUser;

    public ExpiryRescueController(
        IExpiryRescueService service,
        CurrentUserService currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    [HttpGet("recommendations")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ExpiryRescueRecommendationDto>>>> GetRecommendations(
        [FromQuery] Guid? facilityId,
        [FromQuery] Guid? medicineId,
        [FromQuery] int criticalDays = 30,
        [FromQuery] int highDays = 60,
        [FromQuery] int moderateDays = 90,
        [FromQuery] int minRemainingShelfLife = 14,
        CancellationToken cancellationToken = default)
    {
        // Enforce facility tenant boundary for non-global users
        var effectiveFacilityId = facilityId;
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue)
        {
            effectiveFacilityId = _currentUser.FacilityId.Value;
        }

        var parameters = new ExpiryRescueQueryParameters(
            FacilityId: effectiveFacilityId,
            MedicineId: medicineId,
            CriticalThresholdDays: criticalDays,
            HighThresholdDays: highDays,
            ModerateThresholdDays: moderateDays,
            MinRemainingShelfLifeDays: minRemainingShelfLife);

        var recommendations = await _service.GetRescueRecommendationsAsync(parameters, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<ExpiryRescueRecommendationDto>>(recommendations));
    }

    [HttpPost("propose")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ExpiryRescueTransferResponse>>> ProposeTransfer(
        [FromBody] ProposeExpiryRescueTransferRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        if (userId == Guid.Empty)
        {
            var subClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (Guid.TryParse(subClaim, out var parsedGuid))
            {
                userId = parsedGuid;
            }
        }

        // Validate source facility authorization
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue && _currentUser.FacilityId.Value != request.SourceFacilityId)
        {
            return Forbid();
        }

        var response = await _service.ProposeRescueTransferAsync(request, userId, cancellationToken);
        return Ok(new ApiResponse<ExpiryRescueTransferResponse>(response));
    }
}

