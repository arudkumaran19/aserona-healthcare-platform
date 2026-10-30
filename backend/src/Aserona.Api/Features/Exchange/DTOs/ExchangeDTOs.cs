namespace Aserona.Api.Features.Exchange.DTOs;

using System;
using System.Collections.Generic;

public record ExchangeOverviewDto(
    int TotalParticipatingFacilities,
    int ActiveSurplusOffersCount,
    int ActiveShortageAlertsCount,
    double RegionalRedistributionVelocity,
    List<string> TopSurplusMedicines,
    List<string> TopShortageMedicines,
    DateTime GeneratedAtUtc
);

public record ExchangeSurplusOfferDto(
    Guid Id,
    Guid OfferingFacilityId,
    string OfferingFacilityName,
    Guid MedicineId,
    string MedicineName,
    decimal AvailableQuantity,
    DateTime ExpiryDate,
    string BatchNumber,
    string Status,
    DateTime CreatedAtUtc
);

public record CreateSurplusOfferRequest(
    Guid FacilityId,
    Guid MedicineId,
    decimal AvailableQuantity,
    DateTime ExpiryDate,
    string BatchNumber
);

public record OrganisationSharingPolicyDto(
    Guid Id,
    string TenantId,
    Guid? FacilityId,
    string SharingLevel,
    string DataCategory,
    bool IsActive,
    DateTime UpdatedAtUtc
);

public record UpdateSharingPolicyRequest(
    string SharingLevel,
    string DataCategory,
    bool IsActive,
    Guid? FacilityId = null
);

