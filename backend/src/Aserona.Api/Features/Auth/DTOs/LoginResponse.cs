using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Features.Auth.DTOs;

public sealed record LoginResponse(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAt,
    Guid UserId,
    string Email,
    IReadOnlyCollection<string> Roles,
    TenantType TenantType = TenantType.Hospital,
    Guid? FacilityId = null,
    Guid? SupplierId = null);