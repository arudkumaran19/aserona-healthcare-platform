using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Aserona.Api.Features.Interoperability.Fhir.Models;

public class FhirResource
{
    [JsonPropertyName("resourceType")]
    public string ResourceType { get; set; } = string.Empty;

    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("meta")]
    public FhirMeta? Meta { get; set; }
}

public sealed class FhirMeta
{
    [JsonPropertyName("versionId")]
    public string VersionId { get; set; } = "1";

    [JsonPropertyName("lastUpdated")]
    public DateTime LastUpdated { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("source")]
    public string Source { get; set; } = "https://aserona.health/fhir/r4";
}

public sealed class FhirIdentifier
{
    [JsonPropertyName("system")]
    public string System { get; set; } = string.Empty; // e.g. urn:oid:1.3.160 for GS1 GLN/GTIN

    [JsonPropertyName("value")]
    public string Value { get; set; } = string.Empty;
}

public sealed class FhirReference
{
    [JsonPropertyName("reference")]
    public string Reference { get; set; } = string.Empty;

    [JsonPropertyName("display")]
    public string? Display { get; set; }
}

public sealed class FhirQuantity
{
    [JsonPropertyName("value")]
    public decimal Value { get; set; }

    [JsonPropertyName("unit")]
    public string Unit { get; set; } = "EA";

    [JsonPropertyName("system")]
    public string? System { get; set; } = "http://unitsofmeasure.org";

    [JsonPropertyName("code")]
    public string? Code { get; set; } = "1";
}

public sealed class FhirCodeableConcept
{
    [JsonPropertyName("coding")]
    public List<FhirCoding> Coding { get; set; } = new();

    [JsonPropertyName("text")]
    public string? Text { get; set; }
}

public sealed class FhirCoding
{
    [JsonPropertyName("system")]
    public string System { get; set; } = string.Empty;

    [JsonPropertyName("code")]
    public string Code { get; set; } = string.Empty;

    [JsonPropertyName("display")]
    public string? Display { get; set; }
}

public sealed class FhirSupplyRequest : FhirResource
{
    public FhirSupplyRequest() { ResourceType = "SupplyRequest"; }

    [JsonPropertyName("identifier")]
    public List<FhirIdentifier> Identifier { get; set; } = new();

    [JsonPropertyName("status")]
    public string Status { get; set; } = "active"; // draft | active | suspended | cancelled | completed | entered-in-error | unknown

    [JsonPropertyName("itemCodeableConcept")]
    public FhirCodeableConcept? ItemCodeableConcept { get; set; }

    [JsonPropertyName("quantity")]
    public FhirQuantity Quantity { get; set; } = new();

    [JsonPropertyName("occurrenceDateTime")]
    public DateTime? OccurrenceDateTime { get; set; }

    [JsonPropertyName("authoredOn")]
    public DateTime AuthoredOn { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("requester")]
    public FhirReference? Requester { get; set; }

    [JsonPropertyName("deliverTo")]
    public FhirReference? DeliverTo { get; set; }
}

public sealed class FhirSupplyDelivery : FhirResource
{
    public FhirSupplyDelivery() { ResourceType = "SupplyDelivery"; }

    [JsonPropertyName("identifier")]
    public List<FhirIdentifier> Identifier { get; set; } = new();

    [JsonPropertyName("status")]
    public string Status { get; set; } = "in-progress"; // in-progress | completed | abandoned | entered-in-error

    [JsonPropertyName("type")]
    public FhirCodeableConcept? Type { get; set; }

    [JsonPropertyName("suppliedItem")]
    public FhirSuppliedItem? SuppliedItem { get; set; }

    [JsonPropertyName("occurrenceDateTime")]
    public DateTime? OccurrenceDateTime { get; set; }

    [JsonPropertyName("supplier")]
    public FhirReference? Supplier { get; set; }

    [JsonPropertyName("destination")]
    public FhirReference? Destination { get; set; }
}

public sealed class FhirSuppliedItem
{
    [JsonPropertyName("quantity")]
    public FhirQuantity Quantity { get; set; } = new();

    [JsonPropertyName("itemCodeableConcept")]
    public FhirCodeableConcept? ItemCodeableConcept { get; set; }
}

public sealed class FhirLocation : FhirResource
{
    public FhirLocation() { ResourceType = "Location"; }

    [JsonPropertyName("identifier")]
    public List<FhirIdentifier> Identifier { get; set; } = new();

    [JsonPropertyName("status")]
    public string Status { get; set; } = "active"; // active | suspended | inactive

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("mode")]
    public string Mode { get; set; } = "instance";

    [JsonPropertyName("type")]
    public List<FhirCodeableConcept> Type { get; set; } = new();

    [JsonPropertyName("position")]
    public FhirPosition? Position { get; set; }
}

public sealed class FhirPosition
{
    [JsonPropertyName("longitude")]
    public double Longitude { get; set; }

    [JsonPropertyName("latitude")]
    public double Latitude { get; set; }
}

public sealed class FhirOrganization : FhirResource
{
    public FhirOrganization() { ResourceType = "Organization"; }

    [JsonPropertyName("identifier")]
    public List<FhirIdentifier> Identifier { get; set; } = new();

    [JsonPropertyName("active")]
    public bool Active { get; set; } = true;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;
}

public sealed class FhirAuditEvent : FhirResource
{
    public FhirAuditEvent() { ResourceType = "AuditEvent"; }

    [JsonPropertyName("type")]
    public FhirCoding Type { get; set; } = new();

    [JsonPropertyName("action")]
    public string Action { get; set; } = "E"; // C | R | U | D | E

    [JsonPropertyName("recorded")]
    public DateTime Recorded { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("outcome")]
    public string Outcome { get; set; } = "0"; // 0: Success, 4: Minor failure, 8: Serious failure, 12: Major failure

    [JsonPropertyName("outcomeDesc")]
    public string? OutcomeDesc { get; set; }
}

public sealed class FhirBundle<T> where T : FhirResource
{
    [JsonPropertyName("resourceType")]
    public string ResourceType { get; set; } = "Bundle";

    [JsonPropertyName("type")]
    public string Type { get; set; } = "searchset";

    [JsonPropertyName("total")]
    public int Total { get; set; }

    [JsonPropertyName("entry")]
    public List<FhirBundleEntry<T>> Entry { get; set; } = new();
}

public sealed class FhirBundleEntry<T> where T : FhirResource
{
    [JsonPropertyName("fullUrl")]
    public string FullUrl { get; set; } = string.Empty;

    [JsonPropertyName("resource")]
    public T Resource { get; set; } = null!;
}

public sealed class FhirOperationOutcome : FhirResource
{
    public FhirOperationOutcome() { ResourceType = "OperationOutcome"; }

    [JsonPropertyName("issue")]
    public List<FhirOperationOutcomeIssue> Issue { get; set; } = new();
}

public sealed class FhirOperationOutcomeIssue
{
    [JsonPropertyName("severity")]
    public string Severity { get; set; } = "error"; // fatal | error | warning | information

    [JsonPropertyName("code")]
    public string Code { get; set; } = "invalid"; // invalid | security | not-found | conflict

    [JsonPropertyName("diagnostics")]
    public string Diagnostics { get; set; } = string.Empty;
}

public sealed class FhirMedicationRequest : FhirResource
{
    public FhirMedicationRequest() { ResourceType = "MedicationRequest"; }

    [JsonPropertyName("identifier")]
    public List<FhirIdentifier> Identifier { get; set; } = new();

    [JsonPropertyName("status")]
    public string Status { get; set; } = "active"; // active | on-hold | cancelled | completed | entered-in-error | stopped | draft | unknown

    [JsonPropertyName("intent")]
    public string Intent { get; set; } = "order"; // proposal | plan | order | original-order | reflex-order | filler-order | instance-order | option

    [JsonPropertyName("priority")]
    public string Priority { get; set; } = "routine"; // routine | urgent | asap | stat

    [JsonPropertyName("medicationCodeableConcept")]
    public FhirCodeableConcept? MedicationCodeableConcept { get; set; }

    [JsonPropertyName("subject")]
    public FhirReference? Subject { get; set; }

    [JsonPropertyName("encounter")]
    public FhirReference? Encounter { get; set; }

    [JsonPropertyName("performer")]
    public FhirReference? Performer { get; set; }

    [JsonPropertyName("authoredOn")]
    public DateTime AuthoredOn { get; set; } = DateTime.UtcNow;

    [JsonPropertyName("requester")]
    public FhirReference? Requester { get; set; }

    [JsonPropertyName("dispenseRequest")]
    public FhirDispenseRequest? DispenseRequest { get; set; }
}

public sealed class FhirDispenseRequest
{
    [JsonPropertyName("quantity")]
    public FhirQuantity Quantity { get; set; } = new();

    [JsonPropertyName("expectedSupplyDuration")]
    public FhirQuantity? ExpectedSupplyDuration { get; set; }
}

