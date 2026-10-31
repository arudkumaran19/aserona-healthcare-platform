using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Aserona.Api.Features.Traceability.Epcis;
using Aserona.Api.Features.Traceability.Epcis.DTOs;
using Aserona.Api.Features.Traceability.Epcis.Services;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Aserona.UnitTests;

public sealed class EpcisTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task EpcisService_CaptureDocument_CapturesValidEvents()
    {
        using var db = CreateInMemoryDb();
        var service = new EpcisEventService(db);

        var doc = new EpcisDocumentDto
        {
            SchemaVersion = "2.0",
            CreationDate = DateTime.UtcNow,
            EpcisBody = new EpcisBodyDto
            {
                EventList = new List<EpcisEventDto>
                {
                    new()
                    {
                        Type = EpcisConstants.EventTypes.ObjectEvent,
                        EventId = "urn:uuid:11111111-2222-3333-4444-555555555555",
                        EventTime = DateTime.UtcNow.AddMinutes(-10),
                        Action = EpcisConstants.Actions.Observe,
                        BizStep = EpcisConstants.BizSteps.Receiving,
                        Disposition = EpcisConstants.Dispositions.Active,
                        ReadPoint = new ReadPointDto { Id = "urn:epc:id:sgln:0614141.00777.0" },
                        EpcList = new List<string> { "urn:epc:id:sgtin:07046261398572.SN-1001" }
                    },
                    new()
                    {
                        Type = EpcisConstants.EventTypes.AggregationEvent,
                        EventId = "urn:uuid:22222222-3333-4444-5555-666666666666",
                        EventTime = DateTime.UtcNow.AddMinutes(-5),
                        Action = EpcisConstants.Actions.Add,
                        BizStep = EpcisConstants.BizSteps.Packing,
                        Disposition = EpcisConstants.Dispositions.InTransit,
                        ParentId = "urn:epc:id:sscc:0614141.1234567890",
                        ChildEpcs = new List<string> { "urn:epc:id:sgtin:07046261398572.SN-1001" }
                    }
                }
            }
        };

        var result = await service.CaptureDocumentAsync(doc, null, "test-user");

        Assert.Equal(2, result.TotalEventsSubmitted);
        Assert.Equal(2, result.TotalEventsCaptured);
        Assert.Empty(result.Errors);

        // Verify stored in DB
        var count = await db.EpcisEvents.CountAsync();
        Assert.Equal(2, count);
    }

    [Fact]
    public async Task EpcisService_CaptureDocument_RejectsUnsupportedSchemaVersion()
    {
        using var db = CreateInMemoryDb();
        var service = new EpcisEventService(db);

        var doc = new EpcisDocumentDto
        {
            SchemaVersion = "1.2",
            EpcisBody = new EpcisBodyDto()
        };

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.CaptureDocumentAsync(doc, null, "test-user"));
    }

    [Fact]
    public async Task EpcisService_CaptureDocument_DetectsDuplicateEventId()
    {
        using var db = CreateInMemoryDb();
        var service = new EpcisEventService(db);

        string eventId = "urn:uuid:duplicate-event-test";
        var doc = new EpcisDocumentDto
        {
            SchemaVersion = "2.0",
            EpcisBody = new EpcisBodyDto
            {
                EventList = new List<EpcisEventDto>
                {
                    new() { EventId = eventId, Type = EpcisConstants.EventTypes.ObjectEvent }
                }
            }
        };

        // First capture
        var first = await service.CaptureDocumentAsync(doc, null, "test-user");
        Assert.Equal(1, first.TotalEventsCaptured);

        // Second capture with identical ID
        var second = await service.CaptureDocumentAsync(doc, null, "test-user");
        Assert.Equal(0, second.TotalEventsCaptured);
        Assert.Single(second.Errors);
        Assert.Contains("Duplicate", second.Errors[0]);
    }

    [Fact]
    public async Task EpcisService_QueryEvents_FiltersByEpcAndBizStep()
    {
        using var db = CreateInMemoryDb();
        var service = new EpcisEventService(db);

        string targetSgtin = "urn:epc:id:sgtin:07046261398572.SN-SPECIAL";

        // Emit events
        await service.EmitBusinessEventAsync(
            EpcisConstants.EventTypes.ObjectEvent,
            EpcisConstants.Actions.Observe,
            EpcisConstants.BizSteps.Receiving,
            EpcisConstants.Dispositions.Active,
            "urn:epc:id:sgln:0614141.00001.0",
            "urn:epc:id:sgln:0614141.00001.0",
            new List<string> { targetSgtin },
            temperatureCelsius: 4.5,
            sensorDeviceId: "BLE-TEMP-01");

        await service.EmitBusinessEventAsync(
            EpcisConstants.EventTypes.ObjectEvent,
            EpcisConstants.Actions.Observe,
            EpcisConstants.BizSteps.Shipping,
            EpcisConstants.Dispositions.InTransit,
            "urn:epc:id:sgln:0614141.00002.0",
            "urn:epc:id:sgln:0614141.00002.0",
            new List<string> { "urn:epc:id:sgtin:OTHER.SN-999" });

        // Query by EPC
        var results = await service.QueryEventsAsync(new EpcisQueryParameters(Epc: targetSgtin), null);
        Assert.Single(results);
        Assert.Equal(EpcisConstants.BizSteps.Receiving, results[0].BizStep);
        Assert.NotNull(results[0].SensorElementList);
        Assert.Single(results[0].SensorElementList!);
        Assert.Equal(4.5, results[0].SensorElementList![0].SensorReport[0].Value);
    }
}

