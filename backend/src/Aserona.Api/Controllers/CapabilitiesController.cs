namespace Aserona.Api.Controllers;

using Aserona.Api.Common;
using Aserona.Api.Common.Capabilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Route("api/capabilities")]
[Authorize]
[Produces("application/json")]
public sealed class CapabilitiesController : ControllerBase
{
    private readonly ICapabilityRegistry _registry;

    public CapabilitiesController(ICapabilityRegistry registry)
    {
        _registry = registry;
    }

    /// <summary>
    /// Lists all registered platform capabilities with their operational statuses,
    /// permissions, and read-only vs state-changing classifications.
    /// </summary>
    [HttpGet]
    [AllowAnonymous] // Allows web and mobile capability discovery prior to authenticated flows
    public ActionResult<ApiResponse<IReadOnlyList<CapabilityDefinition>>> GetCapabilities(
        [FromQuery] bool operationalOnly = false,
        [FromQuery] string? intent = null)
    {
        IReadOnlyList<CapabilityDefinition> items;

        if (!string.IsNullOrWhiteSpace(intent))
        {
            items = _registry.ListByIntent(intent);
        }
        else if (operationalOnly)
        {
            items = _registry.ListOperational();
        }
        else
        {
            items = _registry.ListAll();
        }

        return Ok(ApiResponse<IReadOnlyList<CapabilityDefinition>>.Ok(items, "Capabilities retrieved successfully"));
    }

    /// <summary>
    /// Retrieves a single capability definition by identifier.
    /// </summary>
    [HttpGet("{id}")]
    [AllowAnonymous]
    public ActionResult<ApiResponse<CapabilityDefinition>> GetCapabilityById(string id)
    {
        if (!_registry.Has(id))
        {
            return NotFound(ApiResponse<CapabilityDefinition>.Fail($"Capability '{id}' was not found."));
        }

        var cap = _registry.Get(id);
        return Ok(ApiResponse<CapabilityDefinition>.Ok(cap));
    }
}
