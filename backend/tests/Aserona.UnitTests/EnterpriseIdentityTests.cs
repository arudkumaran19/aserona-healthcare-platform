using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Features.Auth.Services;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Aserona.UnitTests;

public sealed class EnterpriseIdentityTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    private static (UserManager<ApplicationUser> userManager, RoleManager<IdentityRole<Guid>> roleManager) CreateIdentityManagers(AseronaDbContext db)
    {
        var userStore = new Microsoft.AspNetCore.Identity.EntityFrameworkCore.UserStore<ApplicationUser, IdentityRole<Guid>, AseronaDbContext, Guid>(db);
        var userManager = new UserManager<ApplicationUser>(
            userStore, null!, new PasswordHasher<ApplicationUser>(), null!, null!, null!, null!, null!, null!);

        var roleStore = new Microsoft.AspNetCore.Identity.EntityFrameworkCore.RoleStore<IdentityRole<Guid>, AseronaDbContext, Guid>(db);
        var roleManager = new RoleManager<IdentityRole<Guid>>(roleStore, null!, null!, null!, null!);

        return (userManager, roleManager);
    }

    [Fact]
    public void MfaService_TotpGenerationAndVerification_ValidatesAccurately()
    {
        using var db = CreateInMemoryDb();
        var mfaService = new MfaService(db, NullLogger<MfaService>.Instance);

        var secret = mfaService.GenerateTotpSecret();
        Assert.NotNull(secret);
        Assert.True(secret.Length >= 16);

        var qrUri = mfaService.GenerateQrCodeUri("pharmacist@stjude.org", secret);
        Assert.Contains("otpauth://totp/", qrUri);
        Assert.Contains(secret, qrUri);

        // Invalid codes rejected
        Assert.False(mfaService.VerifyTotpCode(secret, "000000"));
        Assert.False(mfaService.VerifyTotpCode(secret, "abcdef"));
        Assert.False(mfaService.VerifyTotpCode(secret, "123"));
    }

    [Fact]
    public async Task MfaService_StepUpToken_IssuesAndValidatesCryptographicToken()
    {
        using var db = CreateInMemoryDb();
        var mfaService = new MfaService(db, NullLogger<MfaService>.Instance);
        var userId = Guid.NewGuid();

        var tokenResponse = await mfaService.IssueStepUpTokenAsync(userId, "QUARANTINE_RELEASE");
        Assert.NotNull(tokenResponse.StepUpToken);
        Assert.Equal("QUARANTINE_RELEASE", tokenResponse.OperationContext);
        Assert.True(tokenResponse.ExpiresAt > DateTime.UtcNow);

        // Valid token passes
        var isValid = await mfaService.ValidateStepUpTokenAsync(userId, tokenResponse.StepUpToken, "QUARANTINE_RELEASE");
        Assert.True(isValid);

        // Different user fails
        var invalidUser = await mfaService.ValidateStepUpTokenAsync(Guid.NewGuid(), tokenResponse.StepUpToken, "QUARANTINE_RELEASE");
        Assert.False(invalidUser);

        // Different context fails
        var invalidContext = await mfaService.ValidateStepUpTokenAsync(userId, tokenResponse.StepUpToken, "HIGH_VALUE_PROCUREMENT");
        Assert.False(invalidContext);
    }

    [Fact]
    public async Task SessionManagementService_TracksRevocationAndRevokeAll()
    {
        using var db = CreateInMemoryDb();
        var sessionService = new SessionManagementService(db, NullLogger<SessionManagementService>.Instance);
        var userId = Guid.NewGuid();

        var s1 = await sessionService.CreateSessionAsync(userId, "refresh-token-1", "Chrome on MacOS", "192.168.1.10", "Mozilla/5.0");
        var s2 = await sessionService.CreateSessionAsync(userId, "refresh-token-2", "Mobile Client (iOS)", "10.0.0.5", "AseronaMobile/1.0");

        var activeSessions = await sessionService.GetActiveSessionsAsync(userId);
        Assert.Equal(2, activeSessions.Count);

        // Revoke single session
        var revoked = await sessionService.RevokeSessionAsync(s1.Id, userId);
        Assert.True(revoked);

        activeSessions = await sessionService.GetActiveSessionsAsync(userId);
        Assert.Single(activeSessions);
        Assert.Equal(s2.Id, activeSessions[0].Id);

        // Revoke all
        var count = await sessionService.RevokeAllUserSessionsAsync(userId);
        Assert.Equal(1, count);

        activeSessions = await sessionService.GetActiveSessionsAsync(userId);
        Assert.Empty(activeSessions);
    }

    [Fact]
    public async Task SsoService_OidcInitiation_GeneratesPkceChallengeAndNonce()
    {
        using var db = CreateInMemoryDb();
        var (userManager, _) = CreateIdentityManagers(db);
        var jwtConfig = new JwtConfiguration { Issuer = "Aserona", Audience = "Aserona", SigningKey = "super-secret-key-that-is-at-least-32-chars-long!" };
        var jwtTokenService = new JwtTokenService(userManager, jwtConfig, db);
        var refreshTokenService = new RefreshTokenService(db, jwtTokenService, jwtConfig);
        var sessionService = new SessionManagementService(db, NullLogger<SessionManagementService>.Instance);

        var ssoService = new SsoService(
            db, userManager, jwtTokenService, refreshTokenService, sessionService, NullLogger<SsoService>.Instance);

        var tenantId = Guid.NewGuid();
        var provider = new IdentityProviderConfig
        {
            TenantId = tenantId,
            DisplayName = "Entra ID Mayo Clinic",
            ProviderType = IdentityProviderType.OIDC,
            Issuer = "https://login.microsoftonline.com/mayo/v2.0",
            ClientId = "client-mayo-123",
            MetadataUrl = "https://login.microsoftonline.com/mayo/v2.0/.well-known/openid-configuration",
            AutoProvisionUsers = true,
            DefaultRole = UserRole.OperationalStaff
        };
        db.IdentityProviderConfigs.Add(provider);
        await db.SaveChangesAsync();

        var request = new SsoAuthorizeRequest(provider.Id, "https://app.aserona.health/sso/callback");
        var response = await ssoService.InitiateOidcLoginAsync(request);

        Assert.NotNull(response.AuthorizationUrl);
        Assert.NotNull(response.CodeVerifier);
        Assert.NotNull(response.State);
        Assert.NotNull(response.Nonce);
        Assert.Contains("code_challenge=", response.AuthorizationUrl);
        Assert.Contains("code_challenge_method=S256", response.AuthorizationUrl);
    }

    [Fact]
    public async Task SsoService_JitProvisioning_NeverGrantsAdministratorRole()
    {
        using var db = CreateInMemoryDb();
        var (userManager, roleManager) = CreateIdentityManagers(db);
        await roleManager.CreateAsync(new IdentityRole<Guid>(UserRole.OperationalStaff.ToString()));
        await roleManager.CreateAsync(new IdentityRole<Guid>(UserRole.Administrator.ToString()));

        var jwtConfig = new JwtConfiguration { Issuer = "Aserona", Audience = "Aserona", SigningKey = "super-secret-key-that-is-at-least-32-chars-long!" };
        var jwtTokenService = new JwtTokenService(userManager, jwtConfig, db);
        var refreshTokenService = new RefreshTokenService(db, jwtTokenService, jwtConfig);
        var sessionService = new SessionManagementService(db, NullLogger<SessionManagementService>.Instance);

        var ssoService = new SsoService(
            db, userManager, jwtTokenService, refreshTokenService, sessionService, NullLogger<SsoService>.Instance);

        // Misconfigured provider attempting to default to Administrator
        var provider = new IdentityProviderConfig
        {
            TenantId = Guid.NewGuid(),
            DisplayName = "Insecure IdP",
            ProviderType = IdentityProviderType.OIDC,
            Issuer = "https://insecure-idp.com",
            ClientId = "client-bad",
            AutoProvisionUsers = true,
            DefaultRole = UserRole.Administrator // Must be overridden to least privilege!
        };
        db.IdentityProviderConfigs.Add(provider);
        await db.SaveChangesAsync();

        var callbackReq = new OidcCallbackRequest(
            provider.Id,
            "mock-auth-code-123",
            "state-xyz",
            "code-verifier-abc",
            "nonce-123",
            "https://app.aserona.health/sso/callback");

        var loginResp = await ssoService.HandleOidcCallbackAsync(callbackReq);

        Assert.NotNull(loginResp);
        Assert.Contains(UserRole.OperationalStaff.ToString(), loginResp.Roles);
        Assert.DoesNotContain(UserRole.Administrator.ToString(), loginResp.Roles);
    }

    [Fact]
    public async Task ScimService_DeactivateUser_TerminatesSessionsAndLocksAccount()
    {
        using var db = CreateInMemoryDb();
        var (userManager, roleManager) = CreateIdentityManagers(db);
        await roleManager.CreateAsync(new IdentityRole<Guid>(UserRole.OperationalStaff.ToString()));

        var sessionService = new SessionManagementService(db, NullLogger<SessionManagementService>.Instance);
        var scimService = new ScimService(db, userManager, roleManager, sessionService, NullLogger<ScimService>.Instance);

        // 1. Create user via SCIM
        var createReq = new ScimUserDto
        {
            UserName = "dr.smith@hospital.org",
            Emails = new List<ScimEmail> { new() { Value = "dr.smith@hospital.org", Primary = true } },
            Active = true
        };

        var created = await scimService.CreateUserAsync(createReq);
        Assert.NotNull(created.Id);
        var userGuid = Guid.Parse(created.Id);

        // 2. Simulate active session
        await sessionService.CreateSessionAsync(userGuid, "refresh-smith", "Workstation 4B", "10.0.1.50", "Mozilla");
        var activeSessions = await sessionService.GetActiveSessionsAsync(userGuid);
        Assert.Single(activeSessions);

        // 3. Deactivate user via SCIM
        var deactivated = await scimService.DeactivateUserAsync(userGuid, "Employee terminated by HR");
        Assert.True(deactivated);

        // Sessions should be immediately revoked
        activeSessions = await sessionService.GetActiveSessionsAsync(userGuid);
        Assert.Empty(activeSessions);

        // User should be locked in Identity
        var user = await userManager.FindByIdAsync(created.Id);
        Assert.NotNull(user);
        Assert.True(user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow);
    }
}

