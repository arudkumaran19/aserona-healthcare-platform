namespace Aserona.Api.Domain.Entities;

using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

/// <summary>
/// Configurable data-sharing policy defining visibility boundaries across healthcare organisations.
/// </summary>
[Table("OrganisationSharingPolicies")]
public class OrganisationSharingPolicy
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(100)]
    public string TenantId { get; set; } = string.Empty;

    public Guid? FacilityId { get; set; }

    [Required]
    [MaxLength(50)]
    public string SharingLevel { get; set; } = "SelectedFacilities"; // Private, SelectedFacilities, ApprovedPartner, ExchangeWideAggregate

    [Required]
    [MaxLength(50)]
    public string DataCategory { get; set; } = "AggregateAvailability"; // AggregateAvailability, ShortageAlerts, SurplusRedistribution, SupplyCapacity

    public bool IsActive { get; set; } = true;

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Bilateral or regional agreement authorizing cross-tenant collaboration.
/// </summary>
[Table("OrganisationSharingAgreements")]
public class OrganisationSharingAgreement
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    [Required]
    [MaxLength(100)]
    public string InitiatorTenantId { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string PartnerTenantId { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string Scope { get; set; } = "BilateralTransfer"; // BilateralTransfer, RegionalSupplyGroup, NationalExchange

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Active"; // Proposed, Active, Revoked, Expired

    public DateTime? ValidUntilUtc { get; set; }

    [MaxLength(100)]
    public string? ApprovedByUserId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Item published to National Healthcare Supply Exchange for mutual assistance/redistribution.
/// </summary>
[Table("ExchangeSurplusOffers")]
public class ExchangeSurplusOffer
{
    [Key]
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid OfferingFacilityId { get; set; }

    [Required]
    [MaxLength(150)]
    public string OfferingFacilityName { get; set; } = string.Empty;

    public Guid MedicineId { get; set; }

    [Required]
    [MaxLength(150)]
    public string MedicineName { get; set; } = string.Empty;

    public decimal AvailableQuantity { get; set; }

    public DateTime ExpiryDate { get; set; }

    [Required]
    [MaxLength(50)]
    public string BatchNumber { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Available"; // Available, Reserved, Fulfilled, Withdrawn

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

