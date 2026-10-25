using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Features.Redistribution.DTOs;

namespace Aserona.Api.Controllers;

public sealed record CreateTransferDeliveryRequest(string? Notes = null);
public sealed record DispatchDeliveryApiRequest(string? Notes = null, string? CarrierName = null, string? TrackingNumber = null);
public sealed record CancelDeliveryApiRequest(string? Reason = null);

[ApiController]
[Route("api/deliveries")]
[Authorize]
public sealed class DeliveryController : ControllerBase
{
    private readonly IDeliveryService _deliveryService;

    public DeliveryController(IDeliveryService deliveryService)
    {
        _deliveryService = deliveryService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResponse<DeliveryResponse>>> GetDeliveries(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] DeliverySourceType? sourceType = null,
        [FromQuery] DeliveryStatus? status = null,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _deliveryService.GetDeliveriesAsync(
            page,
            pageSize,
            sourceType,
            status,
            search,
            cancellationToken);

        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<DeliveryResponse>> GetById(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.GetByIdAsync(id, cancellationToken);
        if (delivery is null)
        {
            return NotFound();
        }

        return Ok(delivery);
    }

    [HttpPost("purchase-orders/{purchaseOrderId:guid}")]
    public async Task<ActionResult<DeliveryResponse>> Create(
        Guid purchaseOrderId,
        [FromBody] DeliveryRequest request,
        CancellationToken cancellationToken)
    {
        var delivery = await _deliveryService.CreateAsync(
            purchaseOrderId,
            request,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpGet("purchase-orders/{purchaseOrderId:guid}")]
    public async Task<ActionResult<DeliveryResponse>> GetByPurchaseOrder(
        Guid purchaseOrderId,
        CancellationToken cancellationToken)
    {
        var delivery = await _deliveryService.GetByPurchaseOrderAsync(
            purchaseOrderId,
            cancellationToken);

        if (delivery is null)
        {
            return NotFound();
        }

        return Ok(delivery);
    }

    [HttpPost("transfers/{transferRequestId:guid}")]
    public async Task<ActionResult<DeliveryResponse>> CreateForTransfer(
        Guid transferRequestId,
        [FromBody] CreateTransferDeliveryRequest? request,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.CreateForTransferAsync(
            transferRequestId,
            request?.Notes,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpGet("transfers/{transferRequestId:guid}")]
    public async Task<ActionResult<DeliveryResponse>> GetByTransferRequest(
        Guid transferRequestId,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.GetByTransferRequestAsync(
            transferRequestId,
            cancellationToken);

        if (delivery is null)
        {
            return NotFound();
        }

        return Ok(delivery);
    }

    [HttpPost("{id:guid}/location")]
    public async Task<ActionResult<DeliveryResponse>> UpdateLocation(
        Guid id,
        [FromBody] UpdateTransferLocationRequest request,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.UpdateLocationAsync(
            id,
            request.Latitude,
            request.Longitude,
            request.Speed,
            request.Heading,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpGet("{id:guid}/route")]
    public async Task<ActionResult<RouteResponse>> GetRoute(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var route = await _deliveryService.GetRouteAsync(id, cancellationToken);
        return Ok(route);
    }

    [HttpPost("{id:guid}/dispatch")]
    public async Task<ActionResult<DeliveryResponse>> Dispatch(
        Guid id,
        [FromBody] DispatchDeliveryApiRequest? request,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.DispatchDeliveryAsync(
            id,
            request?.Notes,
            request?.CarrierName,
            request?.TrackingNumber,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpPost("{id:guid}/status")]
    public async Task<ActionResult<DeliveryResponse>> UpdateStatus(
        Guid id,
        [FromBody] DeliveryStatus status,
        CancellationToken cancellationToken)
    {
        var delivery = await _deliveryService.UpdateStatusAsync(
            id,
            status,
            null,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpPost("{id:guid}/deliver")]
    public async Task<ActionResult<DeliveryResponse>> Deliver(
        Guid id,
        [FromBody] DeliveryRequest request,
        CancellationToken cancellationToken)
    {
        var delivery = await _deliveryService.UpdateStatusAsync(
            id,
            DeliveryStatus.Delivered,
            request,
            cancellationToken);

        return Ok(delivery);
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<DeliveryResponse>> Cancel(
        Guid id,
        [FromBody] CancelDeliveryApiRequest? request,
        CancellationToken cancellationToken = default)
    {
        var delivery = await _deliveryService.CancelDeliveryAsync(
            id,
            request?.Reason,
            cancellationToken);

        return Ok(delivery);
    }
}
