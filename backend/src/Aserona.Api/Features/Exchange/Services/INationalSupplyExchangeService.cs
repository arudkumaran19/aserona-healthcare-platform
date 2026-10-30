namespace Aserona.Api.Features.Exchange.Services;

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Exchange.DTOs;

public interface INationalSupplyExchangeService
{
    Task<ExchangeOverviewDto> GetExchangeOverviewAsync(CancellationToken cancellationToken = default);

    Task<List<ExchangeSurplusOfferDto>> GetSurplusOffersAsync(
        Guid? medicineId = null,
        CancellationToken cancellationToken = default);

    Task<ExchangeSurplusOfferDto> PublishSurplusOfferAsync(
        CreateSurplusOfferRequest request,
        CancellationToken cancellationToken = default);

    Task<List<OrganisationSharingPolicyDto>> GetSharingPoliciesAsync(
        string tenantId,
        CancellationToken cancellationToken = default);

    Task<OrganisationSharingPolicyDto> SetSharingPolicyAsync(
        string tenantId,
        UpdateSharingPolicyRequest request,
        CancellationToken cancellationToken = default);
}

