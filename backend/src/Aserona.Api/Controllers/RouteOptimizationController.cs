using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Security;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/redistribution/routes")]
[Authorize]
public sealed class RouteOptimizationController : ControllerBase
{
    private readonly IMultiStopRouteService _routeService;
    private readonly CurrentUserService _currentUser;

    public RouteOptimizationController(
        IMultiStopRouteService routeService,
        CurrentUserService currentUser)
    {
        _routeService = routeService;
        _currentUser = currentUser;
    }

    [HttpPost("optimize")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<MultiStopRouteOptimizationResult>>> OptimizeMultiStopRoute(
        [FromBody] MultiStopRouteRequest request,
        CancellationToken cancellationToken = default)
    {
        var result = await _routeService.OptimizeRouteAsync(request, cancellationToken);
        return Ok(new ApiResponse<MultiStopRouteOptimizationResult>(result));
    }

    [HttpPost("approve")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ApproveMultiStopRouteResponse>>> ApproveRoute(
        [FromBody] ApproveMultiStopRouteRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId ?? Guid.Empty;
        var role = _currentUser.Roles.FirstOrDefault() ?? "LogisticsOfficer";

        var result = await _routeService.ApproveRouteAsync(request, userId, role, cancellationToken);
        return Ok(new ApiResponse<ApproveMultiStopRouteResponse>(result));
    }
}

