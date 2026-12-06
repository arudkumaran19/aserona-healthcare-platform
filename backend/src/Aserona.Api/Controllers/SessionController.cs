using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/auth/sessions")]
[Authorize]
public sealed class SessionController(ISessionManagementService sessionService) : ControllerBase
{
    private Guid? CurrentUserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    [HttpGet]
    public async Task<ActionResult<List<UserSession>>> GetActiveSessions(CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        var sessions = await sessionService.GetActiveSessionsAsync(userId.Value, ct);
        return Ok(sessions);
    }

    [HttpDelete("{id:guid}")]
    public async Task<ActionResult> RevokeSession(Guid id, CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        var revoked = await sessionService.RevokeSessionAsync(id, userId.Value, "User manual revocation", ct);
        if (!revoked)
        {
            return NotFound(new { error = "SESSION_NOT_FOUND", message = "Session not found or already revoked." });
        }

        return NoContent();
    }

    [HttpDelete]
    public async Task<ActionResult> RevokeAllOtherSessions(CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        var count = await sessionService.RevokeAllUserSessionsAsync(userId.Value, "User logged out of all devices", ct);
        return Ok(new { success = true, revokedSessionsCount = count });
    }
}

