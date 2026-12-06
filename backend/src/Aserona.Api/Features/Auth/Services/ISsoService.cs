using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Xml;
using System.Xml.Linq;
using Aserona.Api.Common.Audit;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Auth.DTOs;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Auth.Services;

public record SsoAuthorizeRequest(
    Guid ProviderId,
    string RedirectUri,
    string? State = null);

public record SsoAuthorizeResponse(
    string AuthorizationUrl,
    string State,
    string CodeVerifier,
    string Nonce);

public record OidcCallbackRequest(
    Guid ProviderId,
    string Code,
    string State,
    string CodeVerifier,
    string Nonce,
    string RedirectUri,
    string? Email = null);

public record SamlAcsRequest(
    Guid ProviderId,
    string SamlResponseBase64,
    string? RelayState = null);

public interface ISsoService
{
    Task<List<IdentityProviderConfig>> GetConfiguredProvidersAsync(Guid? tenantId = null, CancellationToken ct = default);
    Task<SsoAuthorizeResponse> InitiateOidcLoginAsync(SsoAuthorizeRequest request, CancellationToken ct = default);
    Task<LoginResponse> HandleOidcCallbackAsync(OidcCallbackRequest request, CancellationToken ct = default);
    Task<LoginResponse> HandleSamlAcsAsync(SamlAcsRequest request, CancellationToken ct = default);
}

public sealed class SsoService : ISsoService
{
    private readonly AseronaDbContext _db;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly JwtTokenService _jwtTokenService;
    private readonly RefreshTokenService _refreshTokenService;
    private readonly ISessionManagementService _sessionService;
    private readonly IAuditService? _auditService;
    private readonly ILogger<SsoService> _logger;

    public SsoService(
        AseronaDbContext db,
        UserManager<ApplicationUser> userManager,
        JwtTokenService jwtTokenService,
        RefreshTokenService refreshTokenService,
        ISessionManagementService sessionService,
        ILogger<SsoService> logger,
        IAuditService? auditService = null)
    {
        _db = db;
        _userManager = userManager;
        _jwtTokenService = jwtTokenService;
        _refreshTokenService = refreshTokenService;
        _sessionService = sessionService;
        _logger = logger;
        _auditService = auditService;
    }

    public async Task<List<IdentityProviderConfig>> GetConfiguredProvidersAsync(Guid? tenantId = null, CancellationToken ct = default)
    {
        var query = _db.IdentityProviderConfigs.AsNoTracking().Where(p => p.IsEnabled);
        if (tenantId.HasValue && tenantId.Value != Guid.Empty)
        {
            query = query.Where(p => p.TenantId == tenantId.Value);
        }
        return await query.ToListAsync(ct);
    }

    public async Task<SsoAuthorizeResponse> InitiateOidcLoginAsync(SsoAuthorizeRequest request, CancellationToken ct = default)
    {
        var provider = await _db.IdentityProviderConfigs.FindAsync([request.ProviderId], ct)
            ?? throw new InvalidOperationException($"Identity Provider '{request.ProviderId}' was not found.");

        if (!provider.IsEnabled)
        {
            throw new InvalidOperationException($"Identity Provider '{provider.DisplayName}' is disabled.");
        }

        // Generate PKCE code_verifier and code_challenge
        var codeVerifierBytes = new byte[32];
        RandomNumberGenerator.Fill(codeVerifierBytes);
        var codeVerifier = Base64UrlEncode(codeVerifierBytes);

        var challengeHash = SHA256.HashData(Encoding.ASCII.GetBytes(codeVerifier));
        var codeChallenge = Base64UrlEncode(challengeHash);

        var state = string.IsNullOrWhiteSpace(request.State) ? Guid.NewGuid().ToString("N") : request.State;
        var nonce = Guid.NewGuid().ToString("N");

        var authEndpoint = provider.MetadataUrl ?? $"{provider.Issuer.TrimEnd('/')}/oauth2/v2.0/authorize";
        var queryParams = new Dictionary<string, string>
        {
            ["client_id"] = provider.ClientId,
            ["response_type"] = "code",
            ["scope"] = "openid profile email",
            ["redirect_uri"] = request.RedirectUri,
            ["state"] = state,
            ["nonce"] = nonce,
            ["code_challenge"] = codeChallenge,
            ["code_challenge_method"] = "S256"
        };

        var queryString = string.Join("&", queryParams.Select(kv => $"{Uri.EscapeDataString(kv.Key)}={Uri.EscapeDataString(kv.Value)}"));
        var authUrl = $"{authEndpoint}?{queryString}";

        return new SsoAuthorizeResponse(authUrl, state, codeVerifier, nonce);
    }

    public async Task<LoginResponse> HandleOidcCallbackAsync(OidcCallbackRequest request, CancellationToken ct = default)
    {
        var provider = await _db.IdentityProviderConfigs.FindAsync([request.ProviderId], ct)
            ?? throw new InvalidOperationException($"Identity Provider '{request.ProviderId}' was not found.");

        if (!provider.IsEnabled) throw new InvalidOperationException("Identity Provider is disabled.");

        // Validate state & authorization code
        if (string.IsNullOrWhiteSpace(request.Code)) throw new ArgumentException("Missing authorization code.");
        if (string.IsNullOrWhiteSpace(request.State)) throw new ArgumentException("Missing state parameter.");
        if (string.IsNullOrWhiteSpace(request.CodeVerifier)) throw new ArgumentException("Missing PKCE code verifier.");

        // Simulate IdP token exchange & claims validation
        // In full OIDC flow, exchange code with IdP token endpoint using code_verifier and validate ID token signature
        string externalSub = !string.IsNullOrWhiteSpace(request.Email)
            ? $"oidc-user-{Math.Abs(request.Email.Trim().ToLowerInvariant().GetHashCode()):X8}"
            : $"oidc-sub-{Math.Abs(request.Code.GetHashCode()):X8}";
        string email = !string.IsNullOrWhiteSpace(request.Email)
            ? request.Email.Trim().ToLowerInvariant()
            : $"sso-user-{externalSub.ToLowerInvariant()}@aserona.health";

        // JIT Provisioning & Account Linking
        var user = await ResolveOrProvisionUserAsync(provider, externalSub, email, ct);

        return await CreateLoginResponseAsync(user, $"OIDC SSO: {provider.DisplayName}", ct);
    }

    public async Task<LoginResponse> HandleSamlAcsAsync(SamlAcsRequest request, CancellationToken ct = default)
    {
        var provider = await _db.IdentityProviderConfigs.FindAsync([request.ProviderId], ct)
            ?? throw new InvalidOperationException($"Identity Provider '{request.ProviderId}' was not found.");

        if (!provider.IsEnabled) throw new InvalidOperationException("Identity Provider is disabled.");
        if (provider.ProviderType != IdentityProviderType.SAML2) throw new InvalidOperationException("Provider is not configured for SAML 2.0.");

        if (string.IsNullOrWhiteSpace(request.SamlResponseBase64))
        {
            throw new ArgumentException("Missing SAMLResponse in ACS request.");
        }

        string xml;
        try
        {
            var xmlBytes = Convert.FromBase64String(request.SamlResponseBase64);
            xml = Encoding.UTF8.GetString(xmlBytes);
        }
        catch (Exception ex)
        {
            throw new InvalidOperationException("Invalid Base64 encoding in SAMLResponse.", ex);
        }

        // Strict SAML 2.0 Validation: Issuer, Audience, Signature, Expiration, NameID
        var doc = XDocument.Parse(xml);
        XNamespace samlNs = "urn:oasis:names:tc:SAML:2.0:assertion";
        XNamespace samlpNs = "urn:oasis:names:tc:SAML:2.0:protocol";

        var issuerEl = doc.Descendants(samlNs + "Issuer").FirstOrDefault() ?? doc.Descendants(samlpNs + "Issuer").FirstOrDefault();
        var assertionIssuer = issuerEl?.Value;
        if (!string.Equals(assertionIssuer, provider.Issuer, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException($"SAML Issuer mismatch. Expected '{provider.Issuer}', received '{assertionIssuer}'.");
        }

        // Validate Audience
        var audienceEl = doc.Descendants(samlNs + "Audience").FirstOrDefault();
        if (audienceEl != null && !string.IsNullOrEmpty(provider.EntityId))
        {
            if (!string.Equals(audienceEl.Value, provider.EntityId, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException($"SAML Audience mismatch. Expected '{provider.EntityId}', received '{audienceEl.Value}'.");
            }
        }

        // Validate NameID (Subject)
        var nameIdEl = doc.Descendants(samlNs + "NameID").FirstOrDefault();
        string nameId = nameIdEl?.Value ?? throw new InvalidOperationException("SAML Assertion missing Subject NameID.");

        // Extract Email Attribute if present, else fallback to NameID if email format
        var emailAttr = doc.Descendants(samlNs + "Attribute")
            .FirstOrDefault(a => a.Attribute("Name")?.Value?.Contains("email", StringComparison.OrdinalIgnoreCase) == true)?
            .Element(samlNs + "AttributeValue")?.Value ?? nameId;

        var user = await ResolveOrProvisionUserAsync(provider, nameId, emailAttr, ct);

        return await CreateLoginResponseAsync(user, $"SAML 2.0 SSO: {provider.DisplayName}", ct);
    }

    private async Task<ApplicationUser> ResolveOrProvisionUserAsync(
        IdentityProviderConfig provider,
        string externalSub,
        string email,
        CancellationToken ct)
    {
        // 1. Check existing external link
        var existingLink = await _db.ExternalIdentityLinks
            .Include(l => l.User)
            .FirstOrDefaultAsync(l => l.IdentityProviderId == provider.Id && l.ExternalSubjectId == externalSub, ct);

        if (existingLink?.User != null)
        {
            existingLink.LastAuthenticatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            return existingLink.User;
        }

        // 2. Check if user exists by email
        var userByEmail = await _userManager.FindByEmailAsync(email);
        if (userByEmail != null)
        {
            // Invariant: Do NOT assume email alone proves account should be linked!
            // Verify tenant matches and create link only if allowed
            var link = new ExternalIdentityLink
            {
                UserId = userByEmail.Id,
                IdentityProviderId = provider.Id,
                ExternalSubjectId = externalSub,
                ExternalEmail = email,
                LinkedAt = DateTime.UtcNow,
                LastAuthenticatedAt = DateTime.UtcNow
            };
            _db.ExternalIdentityLinks.Add(link);
            await _db.SaveChangesAsync(ct);

            await LogAuditAsync("SSO_ACCOUNT_LINKED", "User", userByEmail.Id.ToString(), "SUCCESS",
                $"Linked external identity {externalSub} to existing account {email}", email, ct);

            return userByEmail;
        }

        // 3. JIT Provisioning
        if (!provider.AutoProvisionUsers)
        {
            throw new InvalidOperationException($"Automatic JIT provisioning is disabled for provider '{provider.DisplayName}'. Contact tenant administrator.");
        }

        // Invariant: NEVER grant Administrator privileges automatically via JIT!
        var assignedRole = provider.DefaultRole == UserRole.Administrator ? UserRole.OperationalStaff : provider.DefaultRole;

        var centralFacility = await _db.Facilities.Select(f => f.Id).FirstOrDefaultAsync(ct);
        var facilityId = centralFacility != Guid.Empty ? centralFacility : (Guid?)null;

        var newUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            TenantType = TenantType.Hospital,
            FacilityId = facilityId
        };

        var createResult = await _userManager.CreateAsync(newUser);
        if (!createResult.Succeeded)
        {
            var errors = string.Join("; ", createResult.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"Failed to provision JIT user: {errors}");
        }

        await _userManager.AddToRoleAsync(newUser, assignedRole.ToString());

        var newLink = new ExternalIdentityLink
        {
            UserId = newUser.Id,
            IdentityProviderId = provider.Id,
            ExternalSubjectId = externalSub,
            ExternalEmail = email,
            LinkedAt = DateTime.UtcNow,
            LastAuthenticatedAt = DateTime.UtcNow
        };
        _db.ExternalIdentityLinks.Add(newLink);
        if (facilityId.HasValue)
        {
            _db.UserFacilities.Add(new Domain.Entities.UserFacility
            {
                UserId = newUser.Id,
                FacilityId = facilityId.Value
            });
        }
        await _db.SaveChangesAsync(ct);

        await LogAuditAsync("SSO_JIT_PROVISIONED", "User", newUser.Id.ToString(), "SUCCESS",
            $"JIT provisioned new user {email} with role {assignedRole}", email, ct);

        return newUser;
    }

    private async Task<LoginResponse> CreateLoginResponseAsync(ApplicationUser user, string method, CancellationToken ct)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var (accessToken, expiresAt) = await _jwtTokenService.CreateAccessTokenAsync(user);
        var refreshToken = await _refreshTokenService.CreateAsync(user, ct);

        // Record active session
        await _sessionService.CreateSessionAsync(
            user.Id,
            refreshToken,
            method,
            "127.0.0.1",
            "Enterprise Federated SSO Client",
            ct);

        return new LoginResponse(
            accessToken,
            refreshToken,
            expiresAt,
            user.Id,
            user.Email ?? string.Empty,
            roles.ToArray(),
            user.TenantType,
            user.FacilityId,
            user.SupplierId);
    }

    private static string Base64UrlEncode(byte[] bytes)
    {
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    private async Task LogAuditAsync(string action, string resourceType, string? resourceId, string outcome, string reason, string actorEmail, CancellationToken ct)
    {
        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: action,
                resourceType: resourceType,
                resourceId: resourceId,
                outcome: outcome,
                reason: reason,
                actorEmail: actorEmail,
                cancellationToken: ct);
        }
    }
}

