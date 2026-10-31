using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Traceability.Enums;
using Aserona.Api.Features.Traceability.Models;
using Aserona.Api.Features.Traceability.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

public record CreateTradeItemRequest(
    Guid MedicineId,
    string Gtin,
    string PackagingLevel = "Unit",
    int UnitsPerPackage = 1,
    bool IsSerialized = true,
    string? Description = null
);

public record CommissionSerialsRequest(
    Guid TradeItemId,
    Guid MedicineBatchId,
    List<string> SerialNumbers,
    Guid FacilityId
);

public record AggregateSerialsRequest(
    string Sscc,
    string ContainerType,
    List<string> SerialNumbers,
    Guid? ParentLogisticsUnitId,
    Guid FacilityId
);

public record DisaggregateRequest(
    string Sscc,
    Guid FacilityId
);

public record TransitionStateRequest(
    string Gtin,
    string SerialNumber,
    SerializationLifecycleState NewState,
    Guid? FacilityId = null,
    string? Reason = null
);

public record VerifyProductRequest(
    string Gtin,
    string? BatchNumber = null,
    DateTime? ExpiryDate = null,
    string? SerialNumber = null
);

[ApiController]
[Route("api/traceability")]
[Authorize]
public sealed class PharmaceuticalTraceabilityController(ITraceabilityService traceabilityService) : ControllerBase
{
    [HttpPost("trade-items")]
    [Authorize(Policy = "AddMedicineAndExpiryAccess")]
    public async Task<ActionResult<ApiResponse<TradeItem>>> CreateTradeItem(
        [FromBody] CreateTradeItemRequest request,
        CancellationToken ct)
    {
        try
        {
            var item = await traceabilityService.CreateTradeItemAsync(
                request.MedicineId,
                request.Gtin,
                request.PackagingLevel,
                request.UnitsPerPackage,
                request.IsSerialized,
                request.Description,
                ct);

            return Created($"/api/traceability/trade-items/{item.Gtin}", new ApiResponse<TradeItem>(item));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_GTIN", message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { code = "TRADE_ITEM_CONFLICT", message = ex.Message });
        }
    }

    [HttpPost("serials/commission")]
    [Authorize(Policy = "AddMedicineAndExpiryAccess")]
    public async Task<ActionResult<ApiResponse<List<SerializedProduct>>>> CommissionSerials(
        [FromBody] CommissionSerialsRequest request,
        CancellationToken ct)
    {
        try
        {
            var items = await traceabilityService.CommissionSerialsAsync(
                request.TradeItemId,
                request.MedicineBatchId,
                request.SerialNumbers,
                request.FacilityId,
                ct);

            return Ok(new ApiResponse<List<SerializedProduct>>(items));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_ARGUMENT", message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { code = "COMMISSION_CONFLICT", message = ex.Message });
        }
    }

    [HttpPost("logistics-units/aggregate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<LogisticsUnit>>> AggregateSerials(
        [FromBody] AggregateSerialsRequest request,
        CancellationToken ct)
    {
        try
        {
            var unit = await traceabilityService.AggregateSerialsAsync(
                request.Sscc,
                request.ContainerType,
                request.SerialNumbers,
                request.ParentLogisticsUnitId,
                request.FacilityId,
                ct);

            return Ok(new ApiResponse<LogisticsUnit>(unit));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_SSCC", message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { code = "AGGREGATION_CONFLICT", message = ex.Message });
        }
    }

    [HttpPost("logistics-units/disaggregate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<LogisticsUnit>>> DisaggregateLogisticsUnit(
        [FromBody] DisaggregateRequest request,
        CancellationToken ct)
    {
        try
        {
            var unit = await traceabilityService.DisaggregateLogisticsUnitAsync(
                request.Sscc,
                request.FacilityId,
                ct);

            return Ok(new ApiResponse<LogisticsUnit>(unit));
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { code = "UNIT_NOT_FOUND", message = ex.Message });
        }
    }

    [HttpPut("serials/state")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<SerializedProduct>>> TransitionState(
        [FromBody] TransitionStateRequest request,
        CancellationToken ct)
    {
        try
        {
            var product = await traceabilityService.TransitionLifecycleStateAsync(
                request.Gtin,
                request.SerialNumber,
                request.NewState,
                request.FacilityId,
                request.Reason,
                ct);

            return Ok(new ApiResponse<SerializedProduct>(product));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_GTIN", message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { code = "STATE_TRANSITION_CONFLICT", message = ex.Message });
        }
    }

    [HttpGet("serials/{gtin}/{serialNumber}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<SerializedProduct>>> GetSerializedTrace(
        string gtin,
        string serialNumber,
        CancellationToken ct)
    {
        var product = await traceabilityService.GetSerializedProductTraceAsync(gtin, serialNumber, ct);
        if (product is null)
        {
            return NotFound(new { code = "SERIAL_NOT_FOUND", message = $"Serialized item GTIN '{gtin}' Serial '{serialNumber}' was not found." });
        }

        return Ok(new ApiResponse<SerializedProduct>(product));
    }

    [HttpGet("logistics-units/{sscc}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<LogisticsUnit>>> GetLogisticsUnit(
        string sscc,
        CancellationToken ct)
    {
        var unit = await traceabilityService.GetLogisticsUnitContentsAsync(sscc, ct);
        if (unit is null)
        {
            return NotFound(new { code = "LOGISTICS_UNIT_NOT_FOUND", message = $"Logistics unit '{sscc}' was not found." });
        }

        return Ok(new ApiResponse<LogisticsUnit>(unit));
    }

    [HttpPost("verify")]
    [AllowAnonymous] // Verification can be queried by scanning field tools with HMAC/audit logging
    public async Task<ActionResult<ApiResponse<ProductVerificationResult>>> VerifyProduct(
        [FromBody] VerifyProductRequest request,
        CancellationToken ct)
    {
        var result = await traceabilityService.VerifyProductAsync(
            request.Gtin,
            request.BatchNumber,
            request.ExpiryDate,
            request.SerialNumber,
            ct);

        return Ok(new ApiResponse<ProductVerificationResult>(result));
    }
}

