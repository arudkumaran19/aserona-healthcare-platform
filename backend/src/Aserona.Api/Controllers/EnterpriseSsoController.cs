using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.DTOs;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Features.Auth.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/auth/sso")]
public sealed class EnterpriseSsoController(ISsoService ssoService) : ControllerBase
{
    [HttpGet("providers")]
    [AllowAnonymous]
    public async Task<ActionResult<List<IdentityProviderConfig>>> GetConfiguredProviders(
        [FromQuery] Guid? tenantId,
        CancellationToken ct = default)
    {
        var providers = await ssoService.GetConfiguredProvidersAsync(tenantId, ct);
        return Ok(providers);
    }

    [HttpPost("authorize")]
    [AllowAnonymous]
    public async Task<ActionResult<SsoAuthorizeResponse>> Authorize(
        [FromBody] SsoAuthorizeRequest request,
        CancellationToken ct = default)
    {
        try
        {
            var response = await ssoService.InitiateOidcLoginAsync(request, ct);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = "SSO_INIT_FAILED", message = ex.Message });
        }
    }

    [HttpPost("callback")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResponse>> OidcCallback(
        [FromBody] OidcCallbackRequest request,
        CancellationToken ct = default)
    {
        try
        {
            var response = await ssoService.HandleOidcCallbackAsync(request, ct);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return Unauthorized(new { error = "SSO_AUTH_FAILED", message = ex.Message });
        }
    }

    [HttpPost("saml/acs")]
    [AllowAnonymous]
    public async Task<ActionResult<LoginResponse>> SamlAcs(
        [FromBody] SamlAcsRequest request,
        CancellationToken ct = default)
    {
        try
        {
            var response = await ssoService.HandleSamlAcsAsync(request, ct);
            return Ok(response);
        }
        catch (InvalidOperationException ex)
        {
            return Unauthorized(new { error = "SAML_ACS_FAILED", message = ex.Message });
        }
    }
}

