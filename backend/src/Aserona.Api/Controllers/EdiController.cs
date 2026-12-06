using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Interoperability.Edi.DTOs;
using Aserona.Api.Features.Interoperability.Edi.Models;
using Aserona.Api.Features.Interoperability.Edi.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

public record InboundEdiRequest(string RawPayload);

[ApiController]
[Route("api/edi")]
[Authorize]
public sealed class EdiController(
    IEdiGatewayService ediGatewayService,
    IAs2TransportService as2TransportService) : ControllerBase
{
    private Guid? CurrentTenantId
    {
        get
        {
            var claim = User.FindFirst("tenant_id")?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    /// <summary>
    /// Ingests an inbound ANSI X12 EDI payload (850, 856, 810, 997) from trading partners.
    /// Returns the generated X12 997 Functional Acknowledgement.
    /// Supports plain text/edi body or JSON wrapped RawPayload.
    /// </summary>
    [HttpPost("inbound")]
    [AllowAnonymous] // B2B EDI gateways often integrate via mTLS / API keys
    public async Task<ActionResult<ApiResponse<EdiProcessResultDto>>> ProcessInboundEdi(
        [FromBody] InboundEdiRequest request,
        CancellationToken ct)
    {
        try
        {
            var result = await ediGatewayService.ProcessInboundEdiAsync(request.RawPayload, CurrentTenantId, ct);
            if (!result.Success && result.Status == "DUPLICATE_REJECTED")
            {
                return Conflict(new ApiResponse<EdiProcessResultDto>(result));
            }

            return Accepted(new ApiResponse<EdiProcessResultDto>(result));
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { code = "INVALID_EDI_PAYLOAD", message = ex.Message });
        }
    }

    /// <summary>
    /// Generates an outbound ANSI X12 850 Purchase Order document for transmission to external supplier EDI systems.
    /// </summary>
    [HttpPost("outbound/850/{purchaseOrderId:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<string>>> GenerateOutbound850(
        Guid purchaseOrderId,
        [FromQuery] string partnerCode = "SUPPLIER_EDI",
        CancellationToken ct = default)
    {
        try
        {
            string x12 = await ediGatewayService.GenerateOutboundPo850Async(purchaseOrderId, partnerCode, ct);
            return Ok(new ApiResponse<string>(x12));
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { code = "PO_NOT_FOUND", message = ex.Message });
        }
    }

    /// <summary>
    /// Queries the audit trail of all exchanged EDI messages.
    /// </summary>
    [HttpGet("transactions")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<List<EdiTransaction>>>> QueryTransactions(
        [FromQuery] string? transactionType,
        [FromQuery] EdiDirection? direction,
        [FromQuery] EdiStatus? status,
        [FromQuery] string? partnerCode,
        [FromQuery] string? businessReferenceId,
        [FromQuery] DateTime? fromUtc,
        [FromQuery] DateTime? toUtc,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var query = new EdiTransactionQuery(
            TransactionType: transactionType,
            Direction: direction,
            Status: status,
            PartnerCode: partnerCode,
            BusinessReferenceId: businessReferenceId,
            FromUtc: fromUtc,
            ToUtc: toUtc,
            PageNumber: pageNumber,
            PageSize: pageSize
        );

        var list = await ediGatewayService.QueryTransactionsAsync(query, CurrentTenantId, ct);
        return Ok(new ApiResponse<List<EdiTransaction>>(list));
    }

    /// <summary>
    /// Inspects an individual EDI transaction with its raw payload and 997 functional acknowledgement.
    /// </summary>
    [HttpGet("transactions/{id:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<EdiTransaction>>> GetTransactionById(
        Guid id,
        CancellationToken ct)
    {
        var tx = await ediGatewayService.GetTransactionByIdAsync(id, CurrentTenantId, ct);
        if (tx is null)
        {
            return NotFound(new { code = "TRANSACTION_NOT_FOUND", message = $"EDI transaction '{id}' was not found." });
        }

        return Ok(new ApiResponse<EdiTransaction>(tx));
    }

    /// <summary>
    /// RFC 4130 AS2 Inbound Receiver Endpoint.
    /// Ingests secure B2B EDI payloads from external hospital distributor gateways (e.g. McKesson, Cardinal Health),
    /// validates AS2 protocol headers, calculates SHA-256 MIC, processes the inner X12 payload, and returns a synchronous MDN.
    /// </summary>
    [HttpPost("as2/receive")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<As2TransmissionResult>>> ReceiveInboundAs2(
        [FromBody] InboundAs2Message message,
        CancellationToken ct)
    {
        var result = await as2TransportService.ReceiveInboundAs2Async(message, CurrentTenantId, ct);
        if (!result.Success && string.IsNullOrEmpty(result.MicHash))
        {
            return BadRequest(new ApiResponse<As2TransmissionResult>(result));
        }

        return Ok(new ApiResponse<As2TransmissionResult>(result));
    }

    /// <summary>
    /// Packages an outbound ANSI X12 document (850 Purchase Order or 856 ASN) into an RFC 4130 AS2 envelope
    /// with canonical headers, calculated MIC hash, and synchronous MDN request settings.
    /// </summary>
    [HttpPost("as2/package")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<OutboundAs2Package>>> PackageOutboundAs2(
        [FromBody] OutboundAs2Request request,
        CancellationToken ct)
    {
        var package = await as2TransportService.PackageOutboundAs2Async(request, CurrentTenantId, ct);
        return Ok(new ApiResponse<OutboundAs2Package>(package));
    }
}

