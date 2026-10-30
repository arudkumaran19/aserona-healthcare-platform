using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Demand.DTOs;

namespace Aserona.Api.Features.Demand.Services;

public interface ISafetyStockService
{
    Task<SafetyStockAnalysisDto> AnalyzeSafetyStockAsync(
        Guid facilityId,
        Guid medicineId,
        SafetyStockQueryParameters? parameters = null,
        CancellationToken cancellationToken = default);
}

