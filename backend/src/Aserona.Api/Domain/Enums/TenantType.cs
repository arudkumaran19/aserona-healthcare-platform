namespace Aserona.Api.Domain.Enums;

/// <summary>
/// Authoritative tenant categories supported in the Aserona multi-tenant architecture.
/// </summary>
public enum TenantType
{
    /// <summary>
    /// Healthcare facility or hospital clinic.
    /// </summary>
    Hospital = 0,

    /// <summary>
    /// Commercial pharmaceutical manufacturer or wholesale distributor.
    /// </summary>
    Supplier = 1,

    /// <summary>
    /// External logistics or courier delivery partner.
    /// </summary>
    LogisticsPartner = 2,

    /// <summary>
    /// National ministry of health, audit board, or cross-facility regulatory body.
    /// </summary>
    RegulatoryAuthority = 3
}
