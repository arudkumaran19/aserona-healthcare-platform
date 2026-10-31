using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Aserona.Api.Features.Traceability.Epcis.DTOs;

public sealed class EpcisDocumentDto
{
    [JsonPropertyName("@context")]
    public object? Context { get; set; } = EpcisConstants.DefaultContext;

    [JsonPropertyName("type")]
    public string Type { get; set; } = "EPCISDocument";

    [JsonPropertyName("schemaVersion")]
    public string SchemaVersion { get; set; } = EpcisConstants.SchemaVersion;

    [JsonPropertyName("creationDate")]
    public DateTime CreationDate { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("epcisBody")]
    public EpcisBodyDto EpcisBody { get; set; } = new();
}

public sealed class EpcisBodyDto
{
    [JsonPropertyName("eventList")]
    public List<EpcisEventDto> EventList { get; set; } = new();
}

public sealed class EpcisEventDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = EpcisConstants.EventTypes.ObjectEvent;

    [JsonPropertyName("eventID")]
    public string? EventId { get; set; }

    [JsonPropertyName("eventTime")]
    public DateTime EventTime { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("recordTime")]
    public DateTime? RecordTime { get; set; }

    [JsonPropertyName("eventTimeZoneOffset")]
    public string EventTimeZoneOffset { get; set; } = "+00:00";

    [JsonPropertyName("action")]
    public string Action { get; set; } = EpcisConstants.Actions.Observe;

    [JsonPropertyName("bizStep")]
    public string? BizStep { get; set; }

    [JsonPropertyName("disposition")]
    public string? Disposition { get; set; }

    [JsonPropertyName("readPoint")]
    public ReadPointDto? ReadPoint { get; set; }

    [JsonPropertyName("bizLocation")]
    public BizLocationDto? BizLocation { get; set; }

    [JsonPropertyName("parentID")]
    public string? ParentId { get; set; }

    [JsonPropertyName("epcList")]
    public List<string>? EpcList { get; set; }

    [JsonPropertyName("childEPCs")]
    public List<string>? ChildEpcs { get; set; }

    [JsonPropertyName("bizTransactionList")]
    public List<BizTransactionDto>? BizTransactionList { get; set; }

    [JsonPropertyName("sourceList")]
    public List<SourceDestinationDto>? SourceList { get; set; }

    [JsonPropertyName("destinationList")]
    public List<SourceDestinationDto>? DestinationList { get; set; }

    [JsonPropertyName("sensorElementList")]
    public List<SensorElementDto>? SensorElementList { get; set; }

    [JsonPropertyName("errorDeclaration")]
    public ErrorDeclarationDto? ErrorDeclaration { get; set; }
}

public sealed class ReadPointDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;
}

public sealed class BizLocationDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;
}

public sealed class BizTransactionDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("bizTransaction")]
    public string BizTransaction { get; set; } = string.Empty;
}

public sealed class SourceDestinationDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = string.Empty; // urn:epcglobal:cbv:sdt:owning_party, location

    [JsonPropertyName("source")]
    public string? Source { get; set; }

    [JsonPropertyName("destination")]
    public string? Destination { get; set; }
}

public sealed class SensorElementDto
{
    [JsonPropertyName("sensorMetadata")]
    public SensorMetadataDto? SensorMetadata { get; set; }

    [JsonPropertyName("sensorReport")]
    public List<SensorReportDto> SensorReport { get; set; } = new();
}

public sealed class SensorMetadataDto
{
    [JsonPropertyName("time")]
    public DateTime? Time { get; set; }

    [JsonPropertyName("deviceID")]
    public string? DeviceId { get; set; }

    [JsonPropertyName("deviceMetadata")]
    public string? DeviceMetadata { get; set; }
}

public sealed class SensorReportDto
{
    [JsonPropertyName("type")]
    public string Type { get; set; } = "gs1:Temperature";

    [JsonPropertyName("value")]
    public double Value { get; set; }

    [JsonPropertyName("uom")]
    public string Uom { get; set; } = "CEL"; // Celsius per UN/CEFACT Rec 20

    [JsonPropertyName("time")]
    public DateTime? Time { get; set; }
}

public sealed class ErrorDeclarationDto
{
    [JsonPropertyName("declarationTime")]
    public DateTime DeclarationTime { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("reason")]
    public string? Reason { get; set; } // urn:epcglobal:cbv:er:incorrect_data

    [JsonPropertyName("correctiveEventIDs")]
    public List<string>? CorrectiveEventIds { get; set; }
}

public record EpcisCaptureResult(
    int TotalEventsSubmitted,
    int TotalEventsCaptured,
    List<string> CapturedEventIds,
    List<string> Errors
);

public record EpcisQueryParameters(
    string? EventType = null,
    string? Epc = null,
    string? BizStep = null,
    string? Disposition = null,
    string? ReadPoint = null,
    string? BizLocation = null,
    DateTime? FromTimeUtc = null,
    DateTime? ToTimeUtc = null,
    int PageNumber = 1,
    int PageSize = 50
);

