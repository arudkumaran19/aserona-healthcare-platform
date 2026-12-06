using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common.Audit;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Auth.Services;

public interface IScimService
{
    Task<ScimListResponse<ScimUserDto>> GetUsersAsync(int startIndex = 1, int count = 50, string? filter = null, CancellationToken ct = default);
    Task<ScimUserDto?> GetUserByIdAsync(Guid id, CancellationToken ct = default);
    Task<ScimUserDto> CreateUserAsync(ScimUserDto request, CancellationToken ct = default);
    Task<ScimUserDto> UpdateUserAsync(Guid id, ScimUserDto request, CancellationToken ct = default);
    Task<bool> DeactivateUserAsync(Guid id, string reason = "SCIM employee deactivation", CancellationToken ct = default);
    Task<ScimListResponse<ScimGroupDto>> GetGroupsAsync(int startIndex = 1, int count = 50, CancellationToken ct = default);
}

public sealed class ScimService(
    AseronaDbContext db,
    UserManager<ApplicationUser> userManager,
    RoleManager<IdentityRole<Guid>> roleManager,
    ISessionManagementService sessionService,
    ILogger<ScimService> logger,
    IAuditService? auditService = null) : IScimService
{
    public async Task<ScimListResponse<ScimUserDto>> GetUsersAsync(
        int startIndex = 1,
        int count = 50,
        string? filter = null,
        CancellationToken ct = default)
    {
        var query = userManager.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(filter) && filter.Contains("userName eq", StringComparison.OrdinalIgnoreCase))
        {
            var parts = filter.Split('"', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length >= 2)
            {
                var targetUserName = parts[1];
                query = query.Where(u => u.UserName == targetUserName || u.Email == targetUserName);
            }
        }

        var total = await query.CountAsync(ct);
        var users = await query
            .OrderBy(u => u.UserName)
            .Skip(Math.Max(0, startIndex - 1))
            .Take(Math.Min(100, count))
            .ToListAsync(ct);

        var dtos = new List<ScimUserDto>();
        foreach (var u in users)
        {
            var roles = await userManager.GetRolesAsync(u);
            dtos.Add(MapToScimUser(u, roles));
        }

        return new ScimListResponse<ScimUserDto>
        {
            TotalResults = total,
            StartIndex = startIndex,
            ItemsPerPage = dtos.Count,
            Resources = dtos
        };
    }

    public async Task<ScimUserDto?> GetUserByIdAsync(Guid id, CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(id.ToString());
        if (user == null) return null;

        var roles = await userManager.GetRolesAsync(user);
        return MapToScimUser(user, roles);
    }

    public async Task<ScimUserDto> CreateUserAsync(ScimUserDto request, CancellationToken ct = default)
    {
        var email = request.Emails.FirstOrDefault(e => e.Primary)?.Value
            ?? request.Emails.FirstOrDefault()?.Value
            ?? request.UserName;

        if (string.IsNullOrWhiteSpace(email))
        {
            throw new ArgumentException("SCIM User requires at least one email address or valid userName.");
        }

        var existing = await userManager.FindByEmailAsync(email);
        if (existing != null)
        {
            // Idempotent return if user already exists
            var existingRoles = await userManager.GetRolesAsync(existing);
            return MapToScimUser(existing, existingRoles);
        }

        var newUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = request.UserName,
            Email = email,
            EmailConfirmed = true,
            TenantType = TenantType.Hospital
        };

        var result = await userManager.CreateAsync(newUser);
        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"SCIM User creation failed: {errors}");
        }

        // Never grant administrator via SCIM; default to OperationalStaff
        var assignedRole = UserRole.OperationalStaff.ToString();
        await userManager.AddToRoleAsync(newUser, assignedRole);

        if (auditService != null)
        {
            await auditService.LogAsync(
                action: "SCIM_USER_PROVISIONED",
                resourceType: "User",
                resourceId: newUser.Id.ToString(),
                outcome: "SUCCESS",
                reason: "Provisioned via SCIM 2.0 inbound sync",
                actorEmail: email,
                cancellationToken: ct);
        }

        return MapToScimUser(newUser, [assignedRole]);
    }

    public async Task<ScimUserDto> UpdateUserAsync(Guid id, ScimUserDto request, CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(id.ToString())
            ?? throw new KeyNotFoundException($"SCIM User '{id}' not found.");

        if (!request.Active)
        {
            await DeactivateUserAsync(id, "SCIM deactivation via active=false update", ct);
        }
        else if (user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow)
        {
            // Re-activate user
            user.LockoutEnd = null;
            await userManager.UpdateAsync(user);
        }

        var roles = await userManager.GetRolesAsync(user);
        return MapToScimUser(user, roles);
    }

    public async Task<bool> DeactivateUserAsync(Guid id, string reason = "SCIM employee deactivation", CancellationToken ct = default)
    {
        var user = await userManager.FindByIdAsync(id.ToString());
        if (user == null) return false;

        // 1. Lockout user in Identity
        user.LockoutEnd = DateTimeOffset.MaxValue;
        await userManager.UpdateAsync(user);

        // 2. Terminate all active sessions and refresh tokens immediately
        var revokedCount = await sessionService.RevokeAllUserSessionsAsync(id, reason, ct);

        logger.LogWarning("SCIM deactivated user {UserId} ({Email}). Terminated {SessionCount} active sessions. Reason: {Reason}",
            id, user.Email, revokedCount, reason);

        if (auditService != null)
        {
            await auditService.LogAsync(
                action: "SCIM_USER_DEACTIVATED",
                resourceType: "User",
                resourceId: id.ToString(),
                outcome: "SUCCESS",
                reason: reason,
                actorEmail: user.Email,
                cancellationToken: ct);
        }

        return true;
    }

    public async Task<ScimListResponse<ScimGroupDto>> GetGroupsAsync(
        int startIndex = 1,
        int count = 50,
        CancellationToken ct = default)
    {
        var roles = await roleManager.Roles.AsNoTracking().ToListAsync(ct);
        var groups = roles.Select(r => new ScimGroupDto
        {
            Id = r.Id.ToString(),
            DisplayName = r.Name ?? string.Empty,
            Members = new List<ScimGroupMember>()
        }).ToList();

        return new ScimListResponse<ScimGroupDto>
        {
            TotalResults = groups.Count,
            StartIndex = startIndex,
            ItemsPerPage = groups.Count,
            Resources = groups
        };
    }

    private static ScimUserDto MapToScimUser(ApplicationUser user, IList<string> roles)
    {
        return new ScimUserDto
        {
            Id = user.Id.ToString(),
            UserName = user.UserName ?? user.Email ?? string.Empty,
            Name = new ScimName
            {
                Formatted = user.UserName,
                GivenName = user.UserName?.Split('@')[0] ?? string.Empty
            },
            Emails = new List<ScimEmail>
            {
                new() { Value = user.Email ?? string.Empty, Primary = true }
            },
            Active = !user.LockoutEnd.HasValue || user.LockoutEnd.Value <= DateTimeOffset.UtcNow,
            Roles = roles.ToList()
        };
    }
}

