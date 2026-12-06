using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.SupplyIntelligence.DTOs;

namespace Aserona.Api.Features.SupplyIntelligence.Services;

public interface ISupplyKpiService
{
    Task<SupplyIntelligenceKpiSummaryResponse> GetSupplyIntelligenceKpiSummaryAsync(
        string period = "CurrentQuarter",
        CancellationToken ct = default);
}

