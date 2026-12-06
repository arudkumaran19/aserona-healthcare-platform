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
[Route("api/coldchain")]
[Authorize]
public sealed class ColdChainController : ControllerBase
{
    private readonly IColdChainService _service;
    private readonly CurrentUserService _currentUser;

    public ColdChainController(
        IColdChainService service,
        CurrentUserService currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    [HttpPost("observations")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ColdChainObservationDto>>> RecordObservation(
        [FromBody] RecordColdChainObservationRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        var result = await _service.RecordObservationAsync(request, userId, cancellationToken);
        return Created(string.Empty, new ApiResponse<ColdChainObservationDto>(result));
    }

    [HttpGet("observations")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ColdChainObservationDto>>>> GetObservations(
        [FromQuery] Guid? facilityId,
        [FromQuery] bool onlyExcursions = false,
        CancellationToken cancellationToken = default)
    {
        var effectiveFacilityId = facilityId;
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue)
        {
            effectiveFacilityId = _currentUser.FacilityId.Value;
        }

        var results = await _service.GetObservationsAsync(effectiveFacilityId, onlyExcursions, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<ColdChainObservationDto>>(results));
    }

    [HttpGet("excursions")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ColdChainObservationDto>>>> GetExcursions(
        [FromQuery] Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        var effectiveFacilityId = facilityId;
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue)
        {
            effectiveFacilityId = _currentUser.FacilityId.Value;
        }

        var results = await _service.GetObservationsAsync(effectiveFacilityId, onlyExcursions: true, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<ColdChainObservationDto>>(results));
    }

    [HttpGet("quarantine")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<QuarantineRecordDto>>>> GetQuarantines(
        [FromQuery] Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        var effectiveFacilityId = facilityId;
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue)
        {
            effectiveFacilityId = _currentUser.FacilityId.Value;
        }

        var results = await _service.GetActiveQuarantinesAsync(effectiveFacilityId, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<QuarantineRecordDto>>(results));
    }

    [HttpPost("quarantine/{batchId:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<QuarantineRecordDto>>> QuarantineBatch(
        Guid batchId,
        [FromBody] QuarantineBatchRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        var effectiveRequest = request with { BatchId = batchId };
        var result = await _service.QuarantineBatchAsync(effectiveRequest, userId, cancellationToken);
        return Ok(new ApiResponse<QuarantineRecordDto>(result));
    }

    [HttpPost("quarantine/{quarantineId:guid}/disposition")]
    [Authorize(Roles = "FacilityManager,Administrator")]
    public async Task<ActionResult<ApiResponse<QuarantineRecordDto>>> ResolveQuarantine(
        Guid quarantineId,
        [FromBody] ResolveQuarantineRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        var primaryRole = _currentUser.Roles.FirstOrDefault(r => r is "FacilityManager" or "Administrator") ?? "OperationalStaff";
        var result = await _service.ResolveQuarantineAsync(quarantineId, request, userId, primaryRole, cancellationToken);
        return Ok(new ApiResponse<QuarantineRecordDto>(result));
    }

    [HttpGet("predictive-alerts")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<PredictiveThermalDriftAlertDto>>>> GetPredictiveAlerts(
        [FromQuery] Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        var effectiveFacilityId = facilityId;
        if (!_currentUser.IsGlobalScope && _currentUser.FacilityId.HasValue)
        {
            effectiveFacilityId = _currentUser.FacilityId.Value;
        }

        var results = await _service.GetPredictiveDriftAlertsAsync(effectiveFacilityId, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<PredictiveThermalDriftAlertDto>>(results));
    }
}

