using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Interoperability.Edi.DTOs;
using Aserona.Api.Features.Interoperability.Edi.Models;

namespace Aserona.Api.Features.Interoperability.Edi.Services;

public interface IEdiGatewayService
{
    Task<EdiProcessResultDto> ProcessInboundEdiAsync(
        string rawX12,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<string> GenerateOutboundPo850Async(
        Guid purchaseOrderId,
        string partnerCode,
        CancellationToken ct = default);

    Task<List<EdiTransaction>> QueryTransactionsAsync(
        EdiTransactionQuery query,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<EdiTransaction?> GetTransactionByIdAsync(
        Guid id,
        Guid? tenantId,
        CancellationToken ct = default);
}

