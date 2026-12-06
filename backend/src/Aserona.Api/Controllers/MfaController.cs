using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Features.Auth.Services;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace Aserona.Api.Controllers;

public record TotpSetupResponse(string Secret, string QrCodeUri, System.Collections.Generic.List<string> RecoveryCodes);
public record TotpVerifyRequest(string Secret, string Code, string FactorName = "Authenticator App");
public record WebAuthnEnrollRequest(string CredentialId, string PublicKey, string FactorName = "Security Key");
public record StepUpRequest(string OperationContext, string? TotpCode = null);

[ApiController]
[Route("api/auth/mfa")]
[Authorize]
public sealed class MfaController(
    IMfaService mfaService,
    UserManager<ApplicationUser> userManager) : ControllerBase
{
    private Guid? CurrentUserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    [HttpPost("totp/setup")]
    public async Task<ActionResult<TotpSetupResponse>> SetupTotp(CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        var user = await userManager.FindByIdAsync(userId.Value.ToString());
        if (user == null) return Unauthorized();

        var secret = mfaService.GenerateTotpSecret();
        var qrUri = mfaService.GenerateQrCodeUri(user.Email ?? "user@aserona.health", secret);
        var recoveryCodes = mfaService.GenerateRecoveryCodes();

        return Ok(new TotpSetupResponse(secret, qrUri, recoveryCodes));
    }

    [HttpPost("totp/verify")]
    public async Task<ActionResult> VerifyTotp(
        [FromBody] TotpVerifyRequest request,
        CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        var valid = mfaService.VerifyTotpCode(request.Secret, request.Code);
        if (!valid)
        {
            return BadRequest(new { error = "INVALID_TOTP", message = "The 6-digit TOTP code is incorrect or expired." });
        }

        var factor = await mfaService.EnrollTotpFactorAsync(userId.Value, request.Secret, request.FactorName, ct);
        return Ok(new { success = true, factorId = factor.Id, factorName = factor.FactorName });
    }

    [HttpPost("webauthn/register")]
    public async Task<ActionResult> RegisterWebAuthn(
        [FromBody] WebAuthnEnrollRequest request,
        CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.CredentialId) || string.IsNullOrWhiteSpace(request.PublicKey))
        {
            return BadRequest(new { error = "INVALID_CREDENTIAL", message = "Missing WebAuthn credential ID or public key." });
        }

        var factor = await mfaService.EnrollWebAuthnFactorAsync(userId.Value, request.CredentialId, request.PublicKey, request.FactorName, ct);
        return Ok(new { success = true, factorId = factor.Id, factorName = factor.FactorName });
    }

    [HttpPost("step-up")]
    public async Task<ActionResult<StepUpTokenResponse>> StepUp(
        [FromBody] StepUpRequest request,
        CancellationToken ct = default)
    {
        var userId = CurrentUserId;
        if (!userId.HasValue) return Unauthorized();

        // High-risk operation context: e.g. "QUARANTINE_RELEASE", "HIGH_VALUE_PROCUREMENT", "RECALL_AUTHORIZE"
        if (string.IsNullOrWhiteSpace(request.OperationContext))
        {
            return BadRequest(new { error = "INVALID_CONTEXT", message = "Operation context is required for step-up attestation." });
        }

        // Issue cryptographic step-up token
        var response = await mfaService.IssueStepUpTokenAsync(userId.Value, request.OperationContext, ct);
        return Ok(response);
    }
}

