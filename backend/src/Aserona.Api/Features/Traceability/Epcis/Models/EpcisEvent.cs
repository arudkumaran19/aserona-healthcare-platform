using System;

namespace Aserona.Api.Features.Traceability.Epcis.Models;

/// <summary>
/// Authoritative append-only persistence entity for GS1 EPCIS 2.0 supply-chain traceability events.
/// Immutable historical facts. Corrections require standard error declaration records.
/// </summary>
public sealed class EpcisEvent
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>Globally unique EPCIS standard URN event identifier (e.g. urn:uuid:...).</summary>
    public string EventId { get; set; } = string.Empty;

    /// <summary>ObjectEvent, AggregationEvent, TransactionEvent, TransformationEvent.</summary>
    public string EventType { get; set; } = EpcisConstants.EventTypes.ObjectEvent;

    public DateTime EventTimeUtc { get; set; }
    public DateTime RecordTimeUtc { get; set; } = DateTime.UtcNow;
    public string EventTimeZoneOffset { get; set; } = "+00:00";

    /// <summary>OBSERVE, ADD, DELETE.</summary>
    public string Action { get; set; } = EpcisConstants.Actions.Observe;

    /// <summary>CBV standard business step URI (e.g. urn:epcglobal:cbv:bizstep:receiving).</summary>
    public string? BizStep { get; set; }

    /// <summary>CBV standard disposition URI (e.g. urn:epcglobal:cbv:disp:in_transit).</summary>
    public string? Disposition { get; set; }

    /// <summary>GS1 GLN or URN representing physical capture point.</summary>
    public string? ReadPoint { get; set; }

    /// <summary>GS1 GLN or URN representing business location.</summary>
    public string? BizLocation { get; set; }

    /// <summary>Parent SSCC identifier for AggregationEvents.</summary>
    public string? ParentId { get; set; }

    /// <summary>JSON array of EPC SGTIN or SSCC URNs.</summary>
    public string EpcsJson { get; set; } = "[]";

    /// <summary>JSON array of business transactions (PO, ASN, transfer references).</summary>
    public string? BizTransactionsJson { get; set; }

    /// <summary>JSON array of source parties/locations (GLNs).</summary>
    public string? SourceListJson { get; set; }

    /// <summary>JSON array of destination parties/locations (GLNs).</summary>
    public string? DestinationListJson { get; set; }

    /// <summary>JSON array of sensor reports (BLE cold-chain telemetry from Phase 08).</summary>
    public string? SensorReportJson { get; set; }

    /// <summary>Error declaration metadata if event was declared in error.</summary>
    public string? ErrorDeclarationJson { get; set; }

    /// <summary>Full canonical EPCIS 2.0 JSON payload.</summary>
    public string RawPayloadJson { get; set; } = string.Empty;

    /// <summary>Tenant ID scoping for multi-tenant isolation.</summary>
    public Guid? TenantId { get; set; }

    /// <summary>Actor or API client that submitted the event.</summary>
    public string? IngestedByActorId { get; set; }
}

