using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Redistribution.DTOs;

namespace Aserona.Api.Features.Redistribution.Services;

public interface IMultiStopRouteService
{
    Task<MultiStopRouteOptimizationResult> OptimizeRouteAsync(
        MultiStopRouteRequest request,
        CancellationToken cancellationToken = default);

    Task<ApproveMultiStopRouteResponse> ApproveRouteAsync(
        ApproveMultiStopRouteRequest request,
        Guid approverUserId,
        string role,
        CancellationToken cancellationToken = default);
}

