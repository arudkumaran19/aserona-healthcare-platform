using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Security;

/// <summary>
/// Authoritative server-side tenant context derived from validated authentication claims.
/// </summary>
public interface ITenantContext
{
    /// <summary>
    /// Supported tenant category: Hospital, Supplier, LogisticsPartner, RegulatoryAuthority.
    /// </summary>
    TenantType TenantType { get; }

    /// <summary>
    /// Scoped healthcare facility identifier, if applicable.
    /// </summary>
    Guid? FacilityId { get; }

    /// <summary>
    /// Scoped commercial supplier identifier, if applicable.
    /// </summary>
    Guid? SupplierId { get; }

    /// <summary>
    /// Whether the caller is authenticated.
    /// </summary>
    bool IsAuthenticated { get; }

    /// <summary>
    /// Whether the caller has global administrative or regulatory cross-tenant scope.
    /// </summary>
    bool IsGlobalScope { get; }

    /// <summary>
    /// Validates whether the caller has authorization to access the specified facility.
    /// </summary>
    bool IsInFacilityScope(Guid facilityId);

    /// <summary>
    /// Validates whether the caller has authorization to access the specified supplier records.
    /// </summary>
    bool IsInSupplierScope(Guid supplierId);

    /// <summary>
    /// Collection of all facility identifiers authorized for the caller.
    /// </summary>
    IReadOnlyCollection<Guid> AllowedFacilityIds { get; }
}
