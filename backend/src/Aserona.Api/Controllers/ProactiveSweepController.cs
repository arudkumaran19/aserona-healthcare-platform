namespace Aserona.Api.Controllers;

using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Features.Proactive.DTOs;
using Aserona.Api.Features.Proactive.Services;
using Aserona.Api.Security;

[ApiController]
[Route("api/proactive")]
[Authorize]
public class ProactiveSweepController : ControllerBase
{
    private readonly IProactiveSweepService _sweepService;
    private readonly ITenantContext _tenantContext;

    public ProactiveSweepController(
        IProactiveSweepService sweepService,
        ITenantContext tenantContext)
    {
        _sweepService = sweepService;
        _tenantContext = tenantContext;
    }

    /// <summary>
    /// Retrieves active operational risks filtered by scope and severity.
    /// </summary>
    [HttpGet("risks")]
    public async Task<IActionResult> GetRisks(
        [FromQuery] Guid? facilityId,
        [FromQuery] string? severity,
        [FromQuery] string? category,
        CancellationToken cancellationToken)
    {
        var targetFacility = _tenantContext.IsGlobalScope ? facilityId : (_tenantContext.FacilityId ?? facilityId);
        var risks = await _sweepService.GetActiveRisksAsync(targetFacility, severity, category, cancellationToken);
        return Ok(risks);
    }

    /// <summary>
    /// Retrieves a single operational risk by identifier.
    /// </summary>
    [HttpGet("risks/{id:guid}")]
    public async Task<IActionResult> GetRiskById(Guid id, CancellationToken cancellationToken)
    {
        var risk = await _sweepService.GetRiskByIdAsync(id, cancellationToken);
        if (risk == null) return NotFound(new { message = $"Operational risk {id} not found." });

        if (!_tenantContext.IsGlobalScope && risk.FacilityId.HasValue && !_tenantContext.IsInFacilityScope(risk.FacilityId.Value))
        {
            return Forbid();
        }

        return Ok(risk);
    }

    /// <summary>
    /// Updates risk lifecycle status (Accepted, Rejected, Resolved, Dismissed).
    /// </summary>
    [HttpPost("risks/{id:guid}/status")]
    [Authorize(Roles = "FacilityManager,Administrator,StoreOfficer")]
    public async Task<IActionResult> UpdateRiskStatus(
        Guid id,
        [FromBody] UpdateRiskStatusRequest request,
        CancellationToken cancellationToken)
    {
        var updated = await _sweepService.UpdateRiskStatusAsync(id, request.Status, request.ResolutionNotes, cancellationToken);
        if (!updated) return NotFound(new { message = $"Operational risk {id} not found." });

        return Ok(new { message = $"Risk status transitioned to {request.Status}." });
    }

    /// <summary>
    /// Triggers an immediate on-demand proactive sweep across all authorized facilities.
    /// </summary>
    [HttpPost("sweep/run")]
    [Authorize(Roles = "FacilityManager,Administrator")]
    public async Task<IActionResult> RunSweep(CancellationToken cancellationToken)
    {
        var summary = await _sweepService.RunAutonomousSweepAsync(cancellationToken);
        return Ok(summary);
    }
}

