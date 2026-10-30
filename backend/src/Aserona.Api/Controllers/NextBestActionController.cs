namespace Aserona.Api.Controllers;

using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Features.Proactive.Services;
using Aserona.Api.Security;

[ApiController]
[Route("api/proactive")]
[Authorize]
public class NextBestActionController : ControllerBase
{
    private readonly INextBestActionService _nbaService;
    private readonly ITenantContext _tenantContext;

    public NextBestActionController(
        INextBestActionService nbaService,
        ITenantContext tenantContext)
    {
        _nbaService = nbaService;
        _tenantContext = tenantContext;
    }

    /// <summary>
    /// Returns prioritized next-best operational actions tailored to the user's role and facility scope.
    /// </summary>
    [HttpGet("next-best-actions")]
    public async Task<IActionResult> GetNextBestActions(CancellationToken cancellationToken)
    {
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "FacilityManager";
        var facilityId = _tenantContext.FacilityId;

        var actions = await _nbaService.GetNextBestActionsAsync(role, facilityId, cancellationToken);
        return Ok(actions);
    }
}

