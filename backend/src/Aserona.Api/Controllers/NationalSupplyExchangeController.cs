namespace Aserona.Api.Controllers;

using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Features.Exchange.DTOs;
using Aserona.Api.Features.Exchange.Services;
using Aserona.Api.Security;

[ApiController]
[Route("api/exchange")]
[Authorize]
public class NationalSupplyExchangeController : ControllerBase
{
    private readonly INationalSupplyExchangeService _exchangeService;
    private readonly ITenantContext _tenantContext;

    public NationalSupplyExchangeController(
        INationalSupplyExchangeService exchangeService,
        ITenantContext tenantContext)
    {
        _exchangeService = exchangeService;
        _tenantContext = tenantContext;
    }

    /// <summary>
    /// Returns high-level overview of participating facilities, active surplus offers, and regional trends.
    /// </summary>
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview(CancellationToken cancellationToken)
    {
        var overview = await _exchangeService.GetExchangeOverviewAsync(cancellationToken);
        return Ok(overview);
    }

    /// <summary>
    /// Lists surplus inventory published by participating facilities for mutual assistance.
    /// </summary>
    [HttpGet("surplus")]
    public async Task<IActionResult> GetSurplusOffers([FromQuery] Guid? medicineId, CancellationToken cancellationToken)
    {
        var offers = await _exchangeService.GetSurplusOffersAsync(medicineId, cancellationToken);
        return Ok(offers);
    }

    /// <summary>
    /// Publishes verified surplus inventory to the exchange for regional redistribution.
    /// </summary>
    [HttpPost("surplus")]
    [Authorize(Roles = "FacilityManager,StoreOfficer,Administrator")]
    public async Task<IActionResult> PublishSurplusOffer(
        [FromBody] CreateSurplusOfferRequest request,
        CancellationToken cancellationToken)
    {
        if (!_tenantContext.IsGlobalScope && !_tenantContext.IsInFacilityScope(request.FacilityId))
        {
            return Forbid();
        }

        var offer = await _exchangeService.PublishSurplusOfferAsync(request, cancellationToken);
        return Ok(offer);
    }

    /// <summary>
    /// Retrieves organisation data-sharing policies.
    /// </summary>
    [HttpGet("policies")]
    public async Task<IActionResult> GetPolicies(CancellationToken cancellationToken)
    {
        var tenantId = _tenantContext.FacilityId?.ToString() ?? "GLOBAL-TENANT";
        var policies = await _exchangeService.GetSharingPoliciesAsync(tenantId, cancellationToken);
        return Ok(policies);
    }

    /// <summary>
    /// Updates or configures organisation data-sharing boundaries.
    /// </summary>
    [HttpPost("policies")]
    [Authorize(Roles = "FacilityManager,Administrator")]
    public async Task<IActionResult> SetPolicy(
        [FromBody] UpdateSharingPolicyRequest request,
        CancellationToken cancellationToken)
    {
        var tenantId = _tenantContext.FacilityId?.ToString() ?? "GLOBAL-TENANT";
        var updated = await _exchangeService.SetSharingPolicyAsync(tenantId, request, cancellationToken);
        return Ok(updated);
    }
}

