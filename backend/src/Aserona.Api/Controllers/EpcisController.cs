using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Traceability.Epcis.DTOs;
using Aserona.Api.Features.Traceability.Epcis.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/epcis/v2")]
[Authorize]
public sealed class EpcisController(IEpcisEventService epcisService) : ControllerBase
{
    private Guid? CurrentTenantId
    {
        get
        {
            var claim = User.FindFirst("tenant_id")?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    private string? CurrentActorId => User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.Identity?.Name;

    /// <summary>
    /// EPCIS 2.0 Capture Interface (Section 8.2 of GS1 EPCIS 2.0 Standard).
    /// Accepts a valid EPCISDocument JSON payload and ingests supply-chain events into the authoritative event ledger.
    /// </summary>
    [HttpPost("capture")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<EpcisCaptureResult>>> Capture(
        [FromBody] EpcisDocumentDto document,
        CancellationToken ct)
    {
        try
        {
            var result = await epcisService.CaptureDocumentAsync(document, CurrentTenantId, CurrentActorId, ct);
            if (result.TotalEventsCaptured == 0 && result.Errors.Count > 0)
            {
                return BadRequest(new { code = "EPCIS_CAPTURE_FAILED", errors = result.Errors });
            }

            return Accepted(new ApiResponse<EpcisCaptureResult>(result));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_EPCIS_DOCUMENT", message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { code = "UNSUPPORTED_VERSION", message = ex.Message });
        }
    }

    /// <summary>
    /// EPCIS 2.0 Query Interface (Section 8.3 of GS1 EPCIS 2.0 Standard).
    /// Query events by eventType, epc, bizStep, disposition, readPoint, bizLocation, or time range.
    /// </summary>
    [HttpGet("events")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<List<EpcisEventDto>>>> QueryEvents(
        [FromQuery] string? eventType,
        [FromQuery] string? epc,
        [FromQuery] string? bizStep,
        [FromQuery] string? disposition,
        [FromQuery] string? readPoint,
        [FromQuery] string? bizLocation,
        [FromQuery] DateTime? fromTimeUtc,
        [FromQuery] DateTime? toTimeUtc,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var parameters = new EpcisQueryParameters(
            EventType: eventType,
            Epc: epc,
            BizStep: bizStep,
            Disposition: disposition,
            ReadPoint: readPoint,
            BizLocation: bizLocation,
            FromTimeUtc: fromTimeUtc,
            ToTimeUtc: toTimeUtc,
            PageNumber: pageNumber,
            PageSize: pageSize
        );

        var events = await epcisService.QueryEventsAsync(parameters, CurrentTenantId, ct);
        return Ok(new ApiResponse<List<EpcisEventDto>>(events));
    }

    /// <summary>
    /// Retrieves a single EPCIS event by its unique eventID URN.
    /// </summary>
    [HttpGet("events/{eventId}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<EpcisEventDto>>> GetEventById(
        string eventId,
        CancellationToken ct)
    {
        var evt = await epcisService.GetEventByIdAsync(eventId, CurrentTenantId, ct);
        if (evt is null)
        {
            return NotFound(new { code = "EVENT_NOT_FOUND", message = $"EPCIS event '{eventId}' was not found." });
        }

        return Ok(new ApiResponse<EpcisEventDto>(evt));
    }
}

