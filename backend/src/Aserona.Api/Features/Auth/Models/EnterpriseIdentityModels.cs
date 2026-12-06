using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Infrastructure.Persistence.Identity;

namespace Aserona.Api.Features.Auth.Models;

public enum IdentityProviderType
{
    OIDC = 1,
    SAML2 = 2
}

public sealed class IdentityProviderConfig
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TenantId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public IdentityProviderType ProviderType { get; set; } = IdentityProviderType.OIDC;
    public string Issuer { get; set; } = string.Empty;
    public string ClientId { get; set; } = string.Empty;
    public string? ClientSecretEncrypted { get; set; }
    public string? MetadataUrl { get; set; }
    public string? AcsUrl { get; set; }
    public string? EntityId { get; set; }
    public string SigningCertificatesJson { get; set; } = "[]";
    public bool AllowLocalLoginFallback { get; set; } = true;
    public bool AutoProvisionUsers { get; set; } = true;
    public UserRole DefaultRole { get; set; } = UserRole.OperationalStaff;
    public bool IsEnabled { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class UserSession
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public string RefreshTokenHash { get; set; } = string.Empty;
    public string DeviceInfo { get; set; } = "Unknown Device";
    public string IpAddress { get; set; } = "0.0.0.0";
    public string UserAgent { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastActiveAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddDays(7);
    public bool IsRevoked { get; set; } = false;
    public string? RevocationReason { get; set; }
}

public enum MfaFactorType
{
    TOTP = 1,
    WebAuthn = 2,
    Fido2Key = 3
}

public sealed class UserMfaFactor
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public MfaFactorType FactorType { get; set; } = MfaFactorType.TOTP;
    public string FactorName { get; set; } = "Authenticator";
    public string? CredentialId { get; set; }
    public string? PublicKey { get; set; }
    public string? SecretKeyEncrypted { get; set; }
    public uint Counter { get; set; } = 0;
    public DateTime EnrolledAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastUsedAt { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class ExternalIdentityLink
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public Guid IdentityProviderId { get; set; }
    public IdentityProviderConfig? IdentityProvider { get; set; }
    public string ExternalSubjectId { get; set; } = string.Empty;
    public string ExternalEmail { get; set; } = string.Empty;
    public DateTime LinkedAt { get; set; } = DateTime.UtcNow;
    public DateTime LastAuthenticatedAt { get; set; } = DateTime.UtcNow;
}

// SCIM 2.0 Models (RFC 7643 / RFC 7644)
public sealed class ScimName
{
    [JsonPropertyName("formatted")]
    public string? Formatted { get; set; }
    [JsonPropertyName("familyName")]
    public string? FamilyName { get; set; }
    [JsonPropertyName("givenName")]
    public string? GivenName { get; set; }
}

public sealed class ScimEmail
{
    [JsonPropertyName("value")]
    public string Value { get; set; } = string.Empty;
    [JsonPropertyName("type")]
    public string Type { get; set; } = "work";
    [JsonPropertyName("primary")]
    public bool Primary { get; set; } = true;
}

public sealed class ScimUserDto
{
    [JsonPropertyName("schemas")]
    public List<string> Schemas { get; set; } = new() { "urn:ietf:params:scim:schemas:core:2.0:User" };
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;
    [JsonPropertyName("userName")]
    public string UserName { get; set; } = string.Empty;
    [JsonPropertyName("name")]
    public ScimName? Name { get; set; }
    [JsonPropertyName("emails")]
    public List<ScimEmail> Emails { get; set; } = new();
    [JsonPropertyName("active")]
    public bool Active { get; set; } = true;
    [JsonPropertyName("roles")]
    public List<string> Roles { get; set; } = new();
}

public sealed class ScimGroupDto
{
    [JsonPropertyName("schemas")]
    public List<string> Schemas { get; set; } = new() { "urn:ietf:params:scim:schemas:core:2.0:Group" };
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;
    [JsonPropertyName("displayName")]
    public string DisplayName { get; set; } = string.Empty;
    [JsonPropertyName("members")]
    public List<ScimGroupMember> Members { get; set; } = new();
}

public sealed class ScimGroupMember
{
    [JsonPropertyName("value")]
    public string Value { get; set; } = string.Empty;
    [JsonPropertyName("display")]
    public string? Display { get; set; }
}

public sealed class ScimListResponse<T>
{
    [JsonPropertyName("schemas")]
    public List<string> Schemas { get; set; } = new() { "urn:ietf:params:scim:api:messages:2.0:ListResponse" };
    [JsonPropertyName("totalResults")]
    public int TotalResults { get; set; }
    [JsonPropertyName("startIndex")]
    public int StartIndex { get; set; } = 1;
    [JsonPropertyName("itemsPerPage")]
    public int ItemsPerPage { get; set; }
    [JsonPropertyName("Resources")]
    public List<T> Resources { get; set; } = new();
}

// Step-Up Authentication Token
public sealed record StepUpTokenResponse(string StepUpToken, DateTime ExpiresAt, string OperationContext);

