using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Redistribution.DTOs;

namespace Aserona.Api.Features.Redistribution.Services;

public interface IRoutingService
{
    Task<RouteResponse> CalculateRouteAsync(Facility source, Facility destination, CancellationToken ct = default);
    Task<RouteResponse> CalculateRouteCoordinatesAsync(
        double sourceLat,
        double sourceLon,
        double destLat,
        double destLon,
        string sourceName = "",
        string destName = "",
        Guid? sourceId = null,
        Guid? destId = null,
        CancellationToken ct = default);
}
