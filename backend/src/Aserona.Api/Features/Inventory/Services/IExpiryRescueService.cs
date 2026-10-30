using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Inventory.DTOs;

namespace Aserona.Api.Features.Inventory.Services;

public interface IExpiryRescueService
{
    Task<IReadOnlyList<ExpiryRescueRecommendationDto>> GetRescueRecommendationsAsync(
        ExpiryRescueQueryParameters parameters,
        CancellationToken cancellationToken = default);

    Task<ExpiryRescueTransferResponse> ProposeRescueTransferAsync(
        ProposeExpiryRescueTransferRequest request,
        Guid requestingUserId,
        CancellationToken cancellationToken = default);
}

