using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Inventory.DTOs;

namespace Aserona.Api.Features.Inventory.Services;

public interface IColdChainService
{
    Task<ColdChainObservationDto> RecordObservationAsync(
        RecordColdChainObservationRequest request,
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ColdChainObservationDto>> GetObservationsAsync(
        Guid? facilityId = null,
        bool onlyExcursions = false,
        CancellationToken cancellationToken = default);

    Task<QuarantineRecordDto> QuarantineBatchAsync(
        QuarantineBatchRequest request,
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<QuarantineRecordDto> ResolveQuarantineAsync(
        Guid quarantineId,
        ResolveQuarantineRequest request,
        Guid userId,
        string userRole,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<QuarantineRecordDto>> GetActiveQuarantinesAsync(
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PredictiveThermalDriftAlertDto>> GetPredictiveDriftAlertsAsync(
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
}

