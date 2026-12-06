using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Auth.Services;

public interface ISessionManagementService
{
    Task<UserSession> CreateSessionAsync(
        Guid userId,
        string refreshToken,
        string deviceInfo,
        string ipAddress,
        string userAgent,
        CancellationToken ct = default);

    Task<List<UserSession>> GetActiveSessionsAsync(Guid userId, CancellationToken ct = default);

    Task<bool> RevokeSessionAsync(Guid sessionId, Guid userId, string reason = "User requested revocation", CancellationToken ct = default);

    Task<int> RevokeAllUserSessionsAsync(Guid userId, string reason = "User logged out from all devices", CancellationToken ct = default);

    Task TouchSessionAsync(Guid sessionId, CancellationToken ct = default);
}

public sealed class SessionManagementService(
    AseronaDbContext db,
    ILogger<SessionManagementService> logger) : ISessionManagementService
{
    public async Task<UserSession> CreateSessionAsync(
        Guid userId,
        string refreshToken,
        string deviceInfo,
        string ipAddress,
        string userAgent,
        CancellationToken ct = default)
    {
        var tokenHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken)));

        var session = new UserSession
        {
            UserId = userId,
            RefreshTokenHash = tokenHash,
            DeviceInfo = string.IsNullOrWhiteSpace(deviceInfo) ? "Browser Client" : deviceInfo,
            IpAddress = string.IsNullOrWhiteSpace(ipAddress) ? "0.0.0.0" : ipAddress,
            UserAgent = userAgent ?? string.Empty,
            CreatedAt = DateTime.UtcNow,
            LastActiveAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(7),
            IsRevoked = false
        };

        db.UserSessions.Add(session);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Created active session {SessionId} for user {UserId}", session.Id, userId);
        return session;
    }

    public async Task<List<UserSession>> GetActiveSessionsAsync(Guid userId, CancellationToken ct = default)
    {
        return await db.UserSessions
            .AsNoTracking()
            .Where(s => s.UserId == userId && !s.IsRevoked && s.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(s => s.LastActiveAt)
            .ToListAsync(ct);
    }

    public async Task<bool> RevokeSessionAsync(Guid sessionId, Guid userId, string reason = "User requested revocation", CancellationToken ct = default)
    {
        var session = await db.UserSessions.FirstOrDefaultAsync(s => s.Id == sessionId && s.UserId == userId, ct);
        if (session == null || session.IsRevoked) return false;

        session.IsRevoked = true;
        session.RevocationReason = reason;

        // Also revoke corresponding refresh tokens
        var tokens = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.TokenHash == session.RefreshTokenHash && t.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var t in tokens)
        {
            t.RevokedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Revoked session {SessionId} for user {UserId}. Reason: {Reason}", sessionId, userId, reason);
        return true;
    }

    public async Task<int> RevokeAllUserSessionsAsync(Guid userId, string reason = "User logged out from all devices", CancellationToken ct = default)
    {
        var activeSessions = await db.UserSessions
            .Where(s => s.UserId == userId && !s.IsRevoked)
            .ToListAsync(ct);

        foreach (var s in activeSessions)
        {
            s.IsRevoked = true;
            s.RevocationReason = reason;
        }

        // Revoke all active refresh tokens for user
        var activeTokens = await db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync(ct);

        foreach (var t in activeTokens)
        {
            t.RevokedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Revoked {Count} sessions and tokens for user {UserId}. Reason: {Reason}", activeSessions.Count, userId, reason);
        return activeSessions.Count;
    }

    public async Task TouchSessionAsync(Guid sessionId, CancellationToken ct = default)
    {
        var session = await db.UserSessions.FindAsync([sessionId], ct);
        if (session != null && !session.IsRevoked)
        {
            session.LastActiveAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
    }
}

