using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using System.Security.Cryptography;

using Microsoft.EntityFrameworkCore;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Auth.Services;

public sealed class JwtTokenService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly JwtConfiguration _configuration;
    private readonly AseronaDbContext? _dbContext;

    public JwtTokenService(
        UserManager<ApplicationUser> userManager,
        JwtConfiguration configuration,
        AseronaDbContext? dbContext = null)
    {
        _userManager = userManager;
        _configuration = configuration;
        _dbContext = dbContext;
    }

    public async Task<(string AccessToken, DateTime ExpiresAt)> CreateAccessTokenAsync(
        ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Email, user.Email ?? string.Empty),
            new("tenant_type", user.TenantType.ToString())
        };

        if (user.FacilityId.HasValue)
        {
            claims.Add(new Claim("facility_id", user.FacilityId.Value.ToString()));
        }

        if (user.SupplierId.HasValue)
        {
            claims.Add(new Claim("supplier_id", user.SupplierId.Value.ToString()));
        }

        if (_dbContext != null)
        {
            var facilityIds = await _dbContext.UserFacilities
                .Where(uf => uf.UserId == user.Id)
                .Select(uf => uf.FacilityId)
                .ToListAsync();

            foreach (var fid in facilityIds)
            {
                claims.Add(new Claim("facility_scope", fid.ToString()));
            }
        }

        claims.AddRange(
            roles.Select(role => new Claim(ClaimTypes.Role, role)));

        var expirationMinutes = _configuration.AccessTokenExpirationMinutes > 0
            ? _configuration.AccessTokenExpirationMinutes
            : 60;
        var expiresAt = DateTime.UtcNow.AddMinutes(expirationMinutes);

        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(_configuration.SigningKey));

        var credentials = new SigningCredentials(
            key,
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _configuration.Issuer,
            audience: _configuration.Audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials);

        var accessToken = new JwtSecurityTokenHandler()
            .WriteToken(token);

        return (accessToken, expiresAt);
    }

    public string CreateRefreshToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(64);

        return Convert.ToBase64String(bytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
    }
    public string HashRefreshToken(string refreshToken)
    {
        var hash = SHA256.HashData(
            Encoding.UTF8.GetBytes(refreshToken));

        return Convert.ToHexString(hash);
    }
}
