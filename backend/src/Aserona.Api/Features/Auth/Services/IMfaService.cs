using System;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Aserona.Api.Features.Auth.Services;

public interface IMfaService
{
    string GenerateTotpSecret();
    string GenerateQrCodeUri(string email, string secret, string issuer = "Aserona Health");
    bool VerifyTotpCode(string secret, string code, int allowedDriftSteps = 1);
    List<string> GenerateRecoveryCodes(int count = 8);
    Task<UserMfaFactor> EnrollTotpFactorAsync(Guid userId, string secret, string factorName, CancellationToken ct = default);
    Task<UserMfaFactor> EnrollWebAuthnFactorAsync(Guid userId, string credentialId, string publicKey, string factorName, CancellationToken ct = default);
    Task<StepUpTokenResponse> IssueStepUpTokenAsync(Guid userId, string operationContext, CancellationToken ct = default);
    Task<bool> ValidateStepUpTokenAsync(Guid userId, string stepUpToken, string operationContext, CancellationToken ct = default);
}

public sealed class MfaService(
    AseronaDbContext db,
    ILogger<MfaService> logger) : IMfaService
{
    private static readonly char[] Base32Chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".ToCharArray();

    public string GenerateTotpSecret()
    {
        var bytes = new byte[20];
        RandomNumberGenerator.Fill(bytes);
        return ToBase32String(bytes);
    }

    public string GenerateQrCodeUri(string email, string secret, string issuer = "Aserona Health")
    {
        var encodedIssuer = Uri.EscapeDataString(issuer);
        var encodedEmail = Uri.EscapeDataString(email);
        return $"otpauth://totp/{encodedIssuer}:{encodedEmail}?secret={secret}&issuer={encodedIssuer}&algorithm=SHA1&digits=6&period=30";
    }

    public bool VerifyTotpCode(string secret, string code, int allowedDriftSteps = 1)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length != 6 || !long.TryParse(code, out var expectedCode))
        {
            return false;
        }

        byte[] key;
        try
        {
            key = FromBase32String(secret);
        }
        catch
        {
            return false;
        }

        long currentUnixStep = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30;

        for (int i = -allowedDriftSteps; i <= allowedDriftSteps; i++)
        {
            long step = currentUnixStep + i;
            var stepBytes = BitConverter.GetBytes(step);
            if (BitConverter.IsLittleEndian)
            {
                Array.Reverse(stepBytes);
            }

            using var hmac = new HMACSHA1(key);
            var hash = hmac.ComputeHash(stepBytes);
            int offset = hash[^1] & 0x0F;
            int binaryCode = ((hash[offset] & 0x7F) << 24)
                           | ((hash[offset + 1] & 0xFF) << 16)
                           | ((hash[offset + 2] & 0xFF) << 8)
                           | (hash[offset + 3] & 0xFF);

            int calculatedOtp = binaryCode % 1000000;
            if (calculatedOtp == expectedCode)
            {
                return true;
            }
        }

        return false;
    }

    public List<string> GenerateRecoveryCodes(int count = 8)
    {
        var list = new List<string>(count);
        for (int i = 0; i < count; i++)
        {
            var bytes = new byte[5];
            RandomNumberGenerator.Fill(bytes);
            var code = Convert.ToHexString(bytes).ToUpperInvariant();
            list.Add($"{code[..5]}-{code[5..]}");
        }
        return list;
    }

    public async Task<UserMfaFactor> EnrollTotpFactorAsync(
        Guid userId,
        string secret,
        string factorName,
        CancellationToken ct = default)
    {
        var factor = new UserMfaFactor
        {
            UserId = userId,
            FactorType = MfaFactorType.TOTP,
            FactorName = factorName,
            SecretKeyEncrypted = secret,
            EnrolledAt = DateTime.UtcNow,
            IsActive = true
        };

        db.UserMfaFactors.Add(factor);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Enrolled TOTP factor {FactorId} for user {UserId}", factor.Id, userId);
        return factor;
    }

    public async Task<UserMfaFactor> EnrollWebAuthnFactorAsync(
        Guid userId,
        string credentialId,
        string publicKey,
        string factorName,
        CancellationToken ct = default)
    {
        var factor = new UserMfaFactor
        {
            UserId = userId,
            FactorType = MfaFactorType.WebAuthn,
            FactorName = factorName,
            CredentialId = credentialId,
            PublicKey = publicKey,
            EnrolledAt = DateTime.UtcNow,
            IsActive = true
        };

        db.UserMfaFactors.Add(factor);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Enrolled WebAuthn factor {FactorId} for user {UserId}", factor.Id, userId);
        return factor;
    }

    public Task<StepUpTokenResponse> IssueStepUpTokenAsync(
        Guid userId,
        string operationContext,
        CancellationToken ct = default)
    {
        var expiresAt = DateTime.UtcNow.AddMinutes(5);
        var rawData = $"{userId}:{operationContext}:{expiresAt.Ticks}";
        var hash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawData)));
        var token = $"{Convert.ToBase64String(Encoding.UTF8.GetBytes(rawData))}.{hash}";

        return Task.FromResult(new StepUpTokenResponse(token, expiresAt, operationContext));
    }

    public Task<bool> ValidateStepUpTokenAsync(
        Guid userId,
        string stepUpToken,
        string operationContext,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(stepUpToken)) return Task.FromResult(false);

        var parts = stepUpToken.Split('.');
        if (parts.Length != 2) return Task.FromResult(false);

        try
        {
            var rawData = Encoding.UTF8.GetString(Convert.FromBase64String(parts[0]));
            var expectedHash = Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(rawData)));
            if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(parts[1]),
                Encoding.UTF8.GetBytes(expectedHash)))
            {
                return Task.FromResult(false);
            }

            var elements = rawData.Split(':');
            if (elements.Length != 3) return Task.FromResult(false);

            if (!Guid.TryParse(elements[0], out var tokenUserId) || tokenUserId != userId) return Task.FromResult(false);
            if (!string.Equals(elements[1], operationContext, StringComparison.OrdinalIgnoreCase)) return Task.FromResult(false);
            if (!long.TryParse(elements[2], out var ticks)) return Task.FromResult(false);

            var expiresAt = new DateTime(ticks, DateTimeKind.Utc);
            return Task.FromResult(DateTime.UtcNow <= expiresAt);
        }
        catch
        {
            return Task.FromResult(false);
        }
    }

    private static string ToBase32String(byte[] data)
    {
        var sb = new StringBuilder((data.Length * 8 + 4) / 5);
        int bitBuffer = 0;
        int bitsInBuffer = 0;

        foreach (var b in data)
        {
            bitBuffer = (bitBuffer << 8) | b;
            bitsInBuffer += 8;
            while (bitsInBuffer >= 5)
            {
                bitsInBuffer -= 5;
                int index = (bitBuffer >> bitsInBuffer) & 0x1F;
                sb.Append(Base32Chars[index]);
            }
        }

        if (bitsInBuffer > 0)
        {
            int index = (bitBuffer << (5 - bitsInBuffer)) & 0x1F;
            sb.Append(Base32Chars[index]);
        }

        return sb.ToString();
    }

    private static byte[] FromBase32String(string base32)
    {
        var cleaned = base32.Trim().ToUpperInvariant();
        var bytes = new List<byte>((cleaned.Length * 5) / 8);
        int bitBuffer = 0;
        int bitsInBuffer = 0;

        foreach (char c in cleaned)
        {
            int val = Array.IndexOf(Base32Chars, c);
            if (val < 0) throw new FormatException($"Invalid character '{c}' in base32 string.");

            bitBuffer = (bitBuffer << 5) | val;
            bitsInBuffer += 5;

            if (bitsInBuffer >= 8)
            {
                bitsInBuffer -= 8;
                bytes.Add((byte)((bitBuffer >> bitsInBuffer) & 0xFF));
            }
        }

        return bytes.ToArray();
    }
}

