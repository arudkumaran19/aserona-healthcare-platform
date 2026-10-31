using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Traceability.Epcis.DTOs;
using Aserona.Api.Features.Traceability.Epcis.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Traceability.Epcis.Services;

public sealed class EpcisEventService(AseronaDbContext db) : IEpcisEventService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false
    };

    public async Task<EpcisCaptureResult> CaptureDocumentAsync(
        EpcisDocumentDto document,
        Guid? tenantId,
        string? actorId,
        CancellationToken ct = default)
    {
        if (document == null)
        {
            throw new ArgumentNullException(nameof(document), "EPCIS document cannot be null.");
        }

        if (document.SchemaVersion != EpcisConstants.SchemaVersion)
        {
            throw new InvalidOperationException($"Unsupported EPCIS schema version '{document.SchemaVersion}'. Only version 2.0 is supported.");
        }

        var events = document.EpcisBody?.EventList ?? new List<EpcisEventDto>();
        var capturedIds = new List<string>();
        var errors = new List<string>();

        foreach (var evt in events)
        {
            try
            {
                string eventId = string.IsNullOrWhiteSpace(evt.EventId)
                    ? $"urn:uuid:{Guid.NewGuid()}"
                    : evt.EventId.Trim();

                // Check for duplicate eventId
                var exists = await db.EpcisEvents.AnyAsync(e => e.EventId == eventId, ct);
                if (exists)
                {
                    errors.Add($"Duplicate eventID '{eventId}' was already captured.");
                    continue;
                }

                // Collect EPCs
                var epcs = new HashSet<string>();
                if (evt.EpcList != null)
                {
                    foreach (var epc in evt.EpcList.Where(e => !string.IsNullOrWhiteSpace(e))) epcs.Add(epc.Trim());
                }
                if (evt.ChildEpcs != null)
                {
                    foreach (var epc in evt.ChildEpcs.Where(e => !string.IsNullOrWhiteSpace(e))) epcs.Add(epc.Trim());
                }
                if (!string.IsNullOrWhiteSpace(evt.ParentId))
                {
                    epcs.Add(evt.ParentId.Trim());
                }

                var dbEntity = new EpcisEvent
                {
                    Id = Guid.NewGuid(),
                    EventId = eventId,
                    EventType = string.IsNullOrWhiteSpace(evt.Type) ? EpcisConstants.EventTypes.ObjectEvent : evt.Type,
                    EventTimeUtc = evt.EventTime.ToUniversalTime(),
                    RecordTimeUtc = DateTime.UtcNow,
                    EventTimeZoneOffset = string.IsNullOrWhiteSpace(evt.EventTimeZoneOffset) ? "+00:00" : evt.EventTimeZoneOffset,
                    Action = string.IsNullOrWhiteSpace(evt.Action) ? EpcisConstants.Actions.Observe : evt.Action,
                    BizStep = evt.BizStep,
                    Disposition = evt.Disposition,
                    ReadPoint = evt.ReadPoint?.Id,
                    BizLocation = evt.BizLocation?.Id,
                    ParentId = evt.ParentId,
                    EpcsJson = JsonSerializer.Serialize(epcs, JsonOptions),
                    BizTransactionsJson = evt.BizTransactionList != null ? JsonSerializer.Serialize(evt.BizTransactionList, JsonOptions) : null,
                    SourceListJson = evt.SourceList != null ? JsonSerializer.Serialize(evt.SourceList, JsonOptions) : null,
                    DestinationListJson = evt.DestinationList != null ? JsonSerializer.Serialize(evt.DestinationList, JsonOptions) : null,
                    SensorReportJson = evt.SensorElementList != null ? JsonSerializer.Serialize(evt.SensorElementList, JsonOptions) : null,
                    ErrorDeclarationJson = evt.ErrorDeclaration != null ? JsonSerializer.Serialize(evt.ErrorDeclaration, JsonOptions) : null,
                    RawPayloadJson = JsonSerializer.Serialize(evt, JsonOptions),
                    TenantId = tenantId,
                    IngestedByActorId = actorId
                };

                db.EpcisEvents.Add(dbEntity);
                capturedIds.Add(eventId);
            }
            catch (Exception ex)
            {
                errors.Add($"Failed to process event: {ex.Message}");
            }
        }

        if (capturedIds.Count > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return new EpcisCaptureResult(
            TotalEventsSubmitted: events.Count,
            TotalEventsCaptured: capturedIds.Count,
            CapturedEventIds: capturedIds,
            Errors: errors
        );
    }

    public async Task<List<EpcisEventDto>> QueryEventsAsync(
        EpcisQueryParameters query,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        var q = db.EpcisEvents.AsNoTracking().AsQueryable();

        if (tenantId.HasValue)
        {
            q = q.Where(e => e.TenantId == null || e.TenantId == tenantId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.EventType))
        {
            q = q.Where(e => e.EventType == query.EventType.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.BizStep))
        {
            q = q.Where(e => e.BizStep == query.BizStep.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.Disposition))
        {
            q = q.Where(e => e.Disposition == query.Disposition.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.ReadPoint))
        {
            q = q.Where(e => e.ReadPoint == query.ReadPoint.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.BizLocation))
        {
            q = q.Where(e => e.BizLocation == query.BizLocation.Trim());
        }

        if (query.FromTimeUtc.HasValue)
        {
            q = q.Where(e => e.EventTimeUtc >= query.FromTimeUtc.Value);
        }

        if (query.ToTimeUtc.HasValue)
        {
            q = q.Where(e => e.EventTimeUtc <= query.ToTimeUtc.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Epc))
        {
            string targetEpc = query.Epc.Trim();
            q = q.Where(e => e.EpcsJson.Contains(targetEpc) || e.ParentId == targetEpc);
        }

        int pageSize = query.PageSize is > 0 and <= 200 ? query.PageSize : 50;
        int pageNumber = query.PageNumber > 0 ? query.PageNumber : 1;

        var entities = await q
            .OrderByDescending(e => e.EventTimeUtc)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return entities.Select(MapToDto).ToList();
    }

    public async Task<EpcisEventDto?> GetEventByIdAsync(
        string eventId,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        var q = db.EpcisEvents.AsNoTracking().Where(e => e.EventId == eventId.Trim());
        if (tenantId.HasValue)
        {
            q = q.Where(e => e.TenantId == null || e.TenantId == tenantId.Value);
        }

        var entity = await q.FirstOrDefaultAsync(ct);
        return entity is null ? null : MapToDto(entity);
    }

    public async Task<EpcisEvent> EmitBusinessEventAsync(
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
        CancellationToken ct = default)
    {
        string eventId = $"urn:uuid:{Guid.NewGuid()}";
        var epcSet = new HashSet<string>(epcs.Where(s => !string.IsNullOrWhiteSpace(s)));
        if (!string.IsNullOrWhiteSpace(parentSscc))
        {
            epcSet.Add(parentSscc.Trim());
        }

        List<BizTransactionDto>? bizTxList = null;
        if (!string.IsNullOrWhiteSpace(transactionType) && !string.IsNullOrWhiteSpace(transactionId))
        {
            bizTxList = new List<BizTransactionDto>
            {
                new() { Type = transactionType, BizTransaction = transactionId }
            };
        }

        List<SensorElementDto>? sensorList = null;
        if (temperatureCelsius.HasValue)
        {
            sensorList = new List<SensorElementDto>
            {
                new()
                {
                    SensorMetadata = new SensorMetadataDto
                    {
                        Time = DateTime.UtcNow,
                        DeviceId = sensorDeviceId ?? "BLE-COLDCHAIN-SENSOR"
                    },
                    SensorReport = new List<SensorReportDto>
                    {
                        new()
                        {
                            Type = "gs1:Temperature",
                            Value = temperatureCelsius.Value,
                            Uom = "CEL",
                            Time = DateTime.UtcNow
                        }
                    }
                }
            };
        }

        var dto = new EpcisEventDto
        {
            Type = eventType,
            EventId = eventId,
            EventTime = DateTime.UtcNow,
            RecordTime = DateTime.UtcNow,
            EventTimeZoneOffset = "+00:00",
            Action = action,
            BizStep = bizStep,
            Disposition = disposition,
            ReadPoint = !string.IsNullOrWhiteSpace(readPointGln) ? new ReadPointDto { Id = readPointGln } : null,
            BizLocation = !string.IsNullOrWhiteSpace(bizLocationGln) ? new BizLocationDto { Id = bizLocationGln } : null,
            ParentId = parentSscc,
            EpcList = eventType == EpcisConstants.EventTypes.ObjectEvent ? epcs : null,
            ChildEpcs = eventType == EpcisConstants.EventTypes.AggregationEvent ? epcs : null,
            BizTransactionList = bizTxList,
            SensorElementList = sensorList
        };

        var dbEntity = new EpcisEvent
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            EventType = eventType,
            EventTimeUtc = dto.EventTime,
            RecordTimeUtc = DateTime.UtcNow,
            EventTimeZoneOffset = "+00:00",
            Action = action,
            BizStep = bizStep,
            Disposition = disposition,
            ReadPoint = readPointGln,
            BizLocation = bizLocationGln,
            ParentId = parentSscc,
            EpcsJson = JsonSerializer.Serialize(epcSet, JsonOptions),
            BizTransactionsJson = bizTxList != null ? JsonSerializer.Serialize(bizTxList, JsonOptions) : null,
            SensorReportJson = sensorList != null ? JsonSerializer.Serialize(sensorList, JsonOptions) : null,
            RawPayloadJson = JsonSerializer.Serialize(dto, JsonOptions),
            TenantId = tenantId,
            IngestedByActorId = actorId
        };

        db.EpcisEvents.Add(dbEntity);
        await db.SaveChangesAsync(ct);
        return dbEntity;
    }

    private static EpcisEventDto MapToDto(EpcisEvent entity)
    {
        if (!string.IsNullOrWhiteSpace(entity.RawPayloadJson))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<EpcisEventDto>(entity.RawPayloadJson, JsonOptions);
                if (parsed != null) return parsed;
            }
            catch
            {
                // Fall back to entity properties if raw payload deserialization fails
            }
        }

        List<string>? epcs = null;
        try
        {
            epcs = JsonSerializer.Deserialize<List<string>>(entity.EpcsJson, JsonOptions);
        }
        catch { }

        return new EpcisEventDto
        {
            Type = entity.EventType,
            EventId = entity.EventId,
            EventTime = entity.EventTimeUtc,
            RecordTime = entity.RecordTimeUtc,
            EventTimeZoneOffset = entity.EventTimeZoneOffset,
            Action = entity.Action,
            BizStep = entity.BizStep,
            Disposition = entity.Disposition,
            ReadPoint = !string.IsNullOrWhiteSpace(entity.ReadPoint) ? new ReadPointDto { Id = entity.ReadPoint } : null,
            BizLocation = !string.IsNullOrWhiteSpace(entity.BizLocation) ? new BizLocationDto { Id = entity.BizLocation } : null,
            ParentId = entity.ParentId,
            EpcList = entity.EventType == EpcisConstants.EventTypes.ObjectEvent ? epcs : null,
            ChildEpcs = entity.EventType == EpcisConstants.EventTypes.AggregationEvent ? epcs : null
        };
    }
}

