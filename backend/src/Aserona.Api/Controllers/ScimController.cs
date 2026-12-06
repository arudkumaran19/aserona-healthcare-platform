using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("scim/v2")]
[Authorize(Roles = "Administrator,Admin")]
[Produces("application/scim+json", "application/json")]
public sealed class ScimController(IScimService scimService) : ControllerBase
{
    [HttpGet("Users")]
    public async Task<ActionResult<ScimListResponse<ScimUserDto>>> GetUsers(
        [FromQuery] int startIndex = 1,
        [FromQuery] int count = 50,
        [FromQuery] string? filter = null,
        CancellationToken ct = default)
    {
        var response = await scimService.GetUsersAsync(startIndex, count, filter, ct);
        return Ok(response);
    }

    [HttpGet("Users/{id:guid}")]
    public async Task<ActionResult<ScimUserDto>> GetUserById(Guid id, CancellationToken ct = default)
    {
        var user = await scimService.GetUserByIdAsync(id, ct);
        if (user == null)
        {
            return NotFound(new { schemas = new[] { "urn:ietf:params:scim:api:messages:2.0:Error" }, detail = $"User {id} not found", status = "404" });
        }
        return Ok(user);
    }

    [HttpPost("Users")]
    public async Task<ActionResult<ScimUserDto>> CreateUser(
        [FromBody] ScimUserDto request,
        CancellationToken ct = default)
    {
        try
        {
            var created = await scimService.CreateUserAsync(request, ct);
            return Created($"/scim/v2/Users/{created.Id}", created);
        }
        catch (Exception ex)
        {
            return BadRequest(new { schemas = new[] { "urn:ietf:params:scim:api:messages:2.0:Error" }, detail = ex.Message, status = "400" });
        }
    }

    [HttpPut("Users/{id:guid}")]
    public async Task<ActionResult<ScimUserDto>> UpdateUser(
        Guid id,
        [FromBody] ScimUserDto request,
        CancellationToken ct = default)
    {
        try
        {
            var updated = await scimService.UpdateUserAsync(id, request, ct);
            return Ok(updated);
        }
        catch (KeyNotFoundException)
        {
            return NotFound(new { schemas = new[] { "urn:ietf:params:scim:api:messages:2.0:Error" }, detail = $"User {id} not found", status = "404" });
        }
        catch (Exception ex)
        {
            return BadRequest(new { schemas = new[] { "urn:ietf:params:scim:api:messages:2.0:Error" }, detail = ex.Message, status = "400" });
        }
    }

    [HttpDelete("Users/{id:guid}")]
    public async Task<ActionResult> DeactivateUser(Guid id, CancellationToken ct = default)
    {
        var success = await scimService.DeactivateUserAsync(id, "SCIM deactivation via DELETE /Users/{id}", ct);
        if (!success)
        {
            return NotFound(new { schemas = new[] { "urn:ietf:params:scim:api:messages:2.0:Error" }, detail = $"User {id} not found", status = "404" });
        }
        return NoContent();
    }

    [HttpGet("Groups")]
    public async Task<ActionResult<ScimListResponse<ScimGroupDto>>> GetGroups(
        [FromQuery] int startIndex = 1,
        [FromQuery] int count = 50,
        CancellationToken ct = default)
    {
        var response = await scimService.GetGroupsAsync(startIndex, count, ct);
        return Ok(response);
    }
}

