using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Procurement.DTOs;

namespace Aserona.Api.Features.Procurement.Services;

public interface IProcurementBridgeService
{
    Task<ApiResponse<ReplenishmentRequestDto>> CreateReplenishmentRequestFromTransferAsync(
        Guid transferId,
        Guid rejectorUserId,
        string reason,
        CancellationToken ct = default);
}
