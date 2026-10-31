using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Traceability.Epcis.DTOs;
using Aserona.Api.Features.Traceability.Epcis.Models;

namespace Aserona.Api.Features.Traceability.Epcis.Services;

public interface IEpcisEventService
{
    Task<EpcisCaptureResult> CaptureDocumentAsync(
        EpcisDocumentDto document,
        Guid? tenantId,
        string? actorId,
        CancellationToken ct = default);

    Task<List<EpcisEventDto>> QueryEventsAsync(
        EpcisQueryParameters query,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<EpcisEventDto?> GetEventByIdAsync(
        string eventId,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<EpcisEvent> EmitBusinessEventAsync(
        string eventType,
        string action,
        string bizStep,
        string disposition,
        string? readPointGln,
        string? bizLocationGln,
        List<string> epcs,
        string? parentSscc = null,
        string? transactionType = null,
        string? transactionId = null,
        double? temperatureCelsius = null,
        string? sensorDeviceId = null,
        Guid? tenantId = null,
        string? actorId = null,
        CancellationToken ct = default);
}

