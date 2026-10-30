namespace Aserona.Api.Features.Proactive.Services;

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Proactive.DTOs;

public interface IProactiveSweepService
{
    Task<SweepSummaryDto> RunAutonomousSweepAsync(CancellationToken cancellationToken = default);

    Task<List<OperationalRiskDto>> GetActiveRisksAsync(
        Guid? facilityId = null,
        string? severity = null,
        string? category = null,
        CancellationToken cancellationToken = default);

    Task<OperationalRiskDto?> GetRiskByIdAsync(Guid riskId, CancellationToken cancellationToken = default);

    Task<bool> UpdateRiskStatusAsync(
        Guid riskId,
        string status,
        string? notes = null,
        CancellationToken cancellationToken = default);
}

