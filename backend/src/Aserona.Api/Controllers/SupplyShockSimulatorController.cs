namespace Aserona.Api.Controllers;

using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Features.Simulation.DTOs;
using Aserona.Api.Features.Simulation.Services;
using Aserona.Api.Security;

[ApiController]
[Route("api/simulation")]
[Authorize]
public class SupplyShockSimulatorController : ControllerBase
{
    private readonly ISupplyShockSimulatorService _simService;
    private readonly ITenantContext _tenantContext;

    public SupplyShockSimulatorController(
        ISupplyShockSimulatorService simService,
        ITenantContext tenantContext)
    {
        _simService = simService;
        _tenantContext = tenantContext;
    }

    /// <summary>
    /// Executes a supply-shock simulation comparing baseline, disruption, and mitigation.
    /// Operates strictly on non-mutating calculation models.
    /// </summary>
    [HttpPost("run")]
    [Authorize(Roles = "FacilityManager,ProcurementOfficer,Administrator")]
    public async Task<IActionResult> RunSimulation(
        [FromBody] RunSimulationRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "USER";
        var result = await _simService.RunSimulationAsync(request, userId, cancellationToken);
        return Ok(result);
    }

    /// <summary>
    /// Lists pre-configured supply disruption scenarios.
    /// </summary>
    [HttpGet("scenarios")]
    public async Task<IActionResult> GetScenarios(CancellationToken cancellationToken)
    {
        var scenarios = await _simService.GetScenariosAsync(cancellationToken);
        return Ok(scenarios);
    }

    /// <summary>
    /// Creates a new scenario configuration for prospective stress-testing.
    /// </summary>
    [HttpPost("scenarios")]
    [Authorize(Roles = "FacilityManager,Administrator")]
    public async Task<IActionResult> CreateScenario(
        [FromBody] CreateSupplyShockScenarioRequest request,
        CancellationToken cancellationToken)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "USER";
        var created = await _simService.CreateScenarioAsync(request, userId, cancellationToken);
        return Ok(created);
    }

    /// <summary>
    /// Retrieves recent simulation run results.
    /// </summary>
    [HttpGet("runs")]
    public async Task<IActionResult> GetRecentRuns(CancellationToken cancellationToken)
    {
        var runs = await _simService.GetRecentRunsAsync(cancellationToken);
        return Ok(runs);
    }
}

