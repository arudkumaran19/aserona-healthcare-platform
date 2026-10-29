using System.Security.Claims;
using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Security;

public sealed class CurrentUserService : ITenantContext
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(
        IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? UserId
    {
        get
        {
            var value = _httpContextAccessor
                .HttpContext?
                .User?
                .FindFirstValue(ClaimTypes.NameIdentifier);

            return Guid.TryParse(value, out var userId)
                ? userId
                : null;
        }
    }

    public string? Email =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .FindFirstValue(ClaimTypes.Email);

    public bool IsAuthenticated =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .Identity?
            .IsAuthenticated == true;

    public bool IsInRole(string role) =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .IsInRole(role) == true;

    public IEnumerable<string> Roles =>
        _httpContextAccessor
            .HttpContext?
            .User?
            .FindAll(ClaimTypes.Role)
            .Select(c => c.Value) ?? Enumerable.Empty<string>();

    public TenantType TenantType
    {
        get
        {
            var user = _httpContextAccessor.HttpContext?.User;
            if (user == null || !IsAuthenticated)
            {
                return TenantType.Hospital;
            }

            var typeClaim = user.FindFirst("tenant_type")?.Value;
            if (!string.IsNullOrWhiteSpace(typeClaim) && Enum.TryParse<TenantType>(typeClaim, true, out var parsedType))
            {
                return parsedType;
            }

            // Fallback derivation based on validated roles
            if (IsInRole("SupplierOfficer") || IsInRole("SUPPLIER_OFFICER"))
            {
                return TenantType.Supplier;
            }

            if (IsInRole("Administrator") || IsInRole("ADMIN"))
            {
                return TenantType.RegulatoryAuthority;
            }

            return TenantType.Hospital;
        }
    }

    public Guid? FacilityId
    {
        get
        {
            var val = _httpContextAccessor.HttpContext?.User?.FindFirst("facility_id")?.Value;
            return Guid.TryParse(val, out var id) ? id : null;
        }
    }

    public Guid? SupplierId
    {
        get
        {
            var val = _httpContextAccessor.HttpContext?.User?.FindFirst("supplier_id")?.Value;
            return Guid.TryParse(val, out var id) ? id : null;
        }
    }

    public bool IsGlobalScope =>
        IsInRole("Administrator") ||
        IsInRole("ADMIN") ||
        TenantType == TenantType.RegulatoryAuthority;

    public IReadOnlyCollection<Guid> AllowedFacilityIds
    {
        get
        {
            var user = _httpContextAccessor.HttpContext?.User;
            if (user == null)
            {
                return Array.Empty<Guid>();
            }

            var ids = new HashSet<Guid>();
            if (FacilityId.HasValue)
            {
                ids.Add(FacilityId.Value);
            }

            foreach (var claim in user.FindAll("facility_scope"))
            {
                var parts = claim.Value.Split(new[] { ',', ';' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                foreach (var part in parts)
                {
                    if (Guid.TryParse(part, out var fid))
                    {
                        ids.Add(fid);
                    }
                }
            }

            return ids.ToList();
        }
    }

    public bool IsInFacilityScope(Guid facilityId)
    {
        if (IsGlobalScope)
        {
            return true;
        }

        if (TenantType != TenantType.Hospital)
        {
            return false;
        }

        return (FacilityId.HasValue && FacilityId.Value == facilityId) ||
               AllowedFacilityIds.Contains(facilityId);
    }

    public bool IsInSupplierScope(Guid supplierId)
    {
        if (IsGlobalScope)
        {
            return true;
        }

        if (TenantType != TenantType.Supplier)
        {
            return false;
        }

        return SupplierId.HasValue && SupplierId.Value == supplierId;
    }
}
