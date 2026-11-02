using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Interoperability.Fhir.Models;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.Api.Features.Interoperability.Fhir.Services;

public sealed class FhirMappingService(AseronaDbContext db) : IFhirMappingService
{
    public FhirLocation ToFhirLocation(Facility facility)
    {
        var loc = new FhirLocation
        {
            Id = facility.Id.ToString(),
            Name = facility.Name,
            Status = facility.IsActive ? "active" : "inactive",
            Mode = "instance",
            Position = new FhirPosition
            {
                Latitude = facility.Latitude,
                Longitude = facility.Longitude
            }
        };

        if (!string.IsNullOrWhiteSpace(facility.Gln))
        {
            loc.Identifier.Add(new FhirIdentifier
            {
                System = "urn:oid:1.3.160", // GS1 GLN OID
                Value = facility.Gln
            });
        }
        loc.Identifier.Add(new FhirIdentifier
        {
            System = "https://aserona.health/identifiers/facility-code",
            Value = facility.Code
        });

        loc.Type.Add(new FhirCodeableConcept
        {
            Coding = new List<FhirCoding>
            {
                new()
                {
                    System = "http://terminology.hl7.org/CodeSystem/v3-RoleCode",
                    Code = facility.FacilityType == "Hospital" ? "HOSP" : "PHARM",
                    Display = facility.FacilityType
                }
            }
        });

        return loc;
    }

    public FhirOrganization ToFhirOrganization(Supplier supplier)
    {
        var org = new FhirOrganization
        {
            Id = supplier.Id.ToString(),
            Name = supplier.Name,
            Active = supplier.IsActive
        };

        if (!string.IsNullOrWhiteSpace(supplier.Gln))
        {
            org.Identifier.Add(new FhirIdentifier
            {
                System = "urn:oid:1.3.160",
                Value = supplier.Gln
            });
        }

        return org;
    }

    public FhirSupplyRequest ToFhirSupplyRequest(ReplenishmentRequest request, Medicine? medicine, Facility? facility)
    {
        var req = new FhirSupplyRequest
        {
            Id = request.Id.ToString(),
            Status = request.Status == "PO_CREATED" ? "completed"
                   : request.Status == "Rejected" ? "cancelled"
                   : "active",
            AuthoredOn = request.CreatedAt,
            Quantity = new FhirQuantity
            {
                Value = request.RequestedQuantity,
                Unit = medicine?.Unit ?? "EA"
            }
        };

        req.Identifier.Add(new FhirIdentifier
        {
            System = "https://aserona.health/identifiers/supply-request",
            Value = $"REQ-{request.Id.ToString()[..8].ToUpperInvariant()}"
        });

        if (medicine != null)
        {
            req.ItemCodeableConcept = new FhirCodeableConcept
            {
                Text = medicine.Name,
                Coding = new List<FhirCoding>
                {
                    new()
                    {
                        System = "https://aserona.health/catalog/medicines",
                        Code = medicine.Code,
                        Display = medicine.Name
                    }
                }
            };
        }

        if (facility != null)
        {
            req.DeliverTo = new FhirReference
            {
                Reference = $"Location/{facility.Id}",
                Display = facility.Name
            };
        }

        return req;
    }

    public FhirMedicationRequest ToFhirMedicationRequest(ReplenishmentRequest request, Medicine? medicine, Facility? facility)
    {
        var req = new FhirMedicationRequest
        {
            Id = request.Id.ToString(),
            Status = request.Status == "PO_CREATED" ? "completed"
                   : request.Status == "Rejected" ? "cancelled"
                   : "active",
            Intent = "order",
            AuthoredOn = request.CreatedAt,
            DispenseRequest = new FhirDispenseRequest
            {
                Quantity = new FhirQuantity
                {
                    Value = request.RequestedQuantity,
                    Unit = medicine?.Unit ?? "EA"
                }
            }
        };

        req.Identifier.Add(new FhirIdentifier
        {
            System = "https://aserona.health/identifiers/medication-request",
            Value = $"MEDREQ-{request.Id.ToString()[..8].ToUpperInvariant()}"
        });

        if (medicine != null)
        {
            req.MedicationCodeableConcept = new FhirCodeableConcept
            {
                Text = medicine.Name,
                Coding = new List<FhirCoding>
                {
                    new()
                    {
                        System = "https://aserona.health/catalog/medicines",
                        Code = medicine.Code,
                        Display = medicine.Name
                    }
                }
            };
        }

        if (facility != null)
        {
            req.Encounter = new FhirReference
            {
                Reference = $"Location/{facility.Id}",
                Display = facility.Name
            };
        }

        return req;
    }

    public FhirSupplyDelivery ToFhirSupplyDelivery(Delivery delivery, Facility? destination, Supplier? supplier)
    {
        var del = new FhirSupplyDelivery
        {
            Id = delivery.Id.ToString(),
            Status = delivery.Status == DeliveryStatus.Delivered ? "completed"
                   : delivery.Status == DeliveryStatus.Failed ? "abandoned"
                   : "in-progress",
            OccurrenceDateTime = delivery.DeliveredAt ?? delivery.ExpectedAt ?? delivery.CreatedAt
        };

        if (!string.IsNullOrEmpty(delivery.TrackingNumber))
        {
            del.Identifier.Add(new FhirIdentifier
            {
                System = "https://aserona.health/identifiers/tracking-number",
                Value = delivery.TrackingNumber
            });
        }

        if (destination != null)
        {
            del.Destination = new FhirReference
            {
                Reference = $"Location/{destination.Id}",
                Display = destination.Name
            };
        }

        if (supplier != null)
        {
            del.Supplier = new FhirReference
            {
                Reference = $"Organization/{supplier.Id}",
                Display = supplier.Name
            };
        }

        return del;
    }

    public FhirAuditEvent ToFhirAuditEvent(SystemAuditLog log)
    {
        return new FhirAuditEvent
        {
            Id = log.Id.ToString(),
            Recorded = log.Timestamp.UtcDateTime,
            Action = log.Action.StartsWith("AUTH") ? "E"
                   : log.Action.Contains("CREATE") || log.Action.Contains("RECEIVE") ? "C"
                   : "U",
            Outcome = log.Outcome == "Success" ? "0" : "8",
            OutcomeDesc = log.Reason ?? log.Action,
            Type = new FhirCoding
            {
                System = "http://terminology.hl7.org/CodeSystem/audit-event-type",
                Code = "rest",
                Display = log.ResourceType
            }
        };
    }

    public async Task<ReplenishmentRequest> CreateFromFhirSupplyRequestAsync(
        FhirSupplyRequest fhirRequest,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        if (fhirRequest == null) throw new ArgumentNullException(nameof(fhirRequest));

        // Resolve Medicine
        var code = fhirRequest.ItemCodeableConcept?.Coding.FirstOrDefault()?.Code
            ?? throw new InvalidOperationException("FHIR SupplyRequest requires a valid itemCodeableConcept with a medication code.");

        var medicine = await db.Medicines.FirstOrDefaultAsync(m => m.Code == code, ct)
            ?? throw new InvalidOperationException($"Medication with code '{code}' does not exist in authoritative catalog.");

        // Resolve Facility
        Guid targetFacilityId;
        if (fhirRequest.DeliverTo != null && !string.IsNullOrWhiteSpace(fhirRequest.DeliverTo.Reference))
        {
            var refParts = fhirRequest.DeliverTo.Reference.Split('/');
            string idStr = refParts.Last();
            if (Guid.TryParse(idStr, out var parsedGuid))
            {
                targetFacilityId = parsedGuid;
            }
            else
            {
                var fac = await db.Facilities.FirstOrDefaultAsync(f => f.Code == idStr || f.Gln == idStr, ct)
                    ?? throw new InvalidOperationException($"Referenced Location '{idStr}' was not found.");
                targetFacilityId = fac.Id;
            }
        }
        else
        {
            var defaultFac = await db.Facilities.FirstOrDefaultAsync(f => f.IsActive, ct)
                ?? throw new InvalidOperationException("No destination facility available for this request.");
            targetFacilityId = defaultFac.Id;
        }

        int qty = (int)Math.Max(1, fhirRequest.Quantity?.Value ?? 1);

        var request = new ReplenishmentRequest
        {
            Id = Guid.NewGuid(),
            MedicineId = medicine.Id,
            FacilityId = targetFacilityId,
            RequestedQuantity = qty,
            Status = "PendingPO",
            CreatedAt = fhirRequest.AuthoredOn
        };

        db.ReplenishmentRequests.Add(request);
        await db.SaveChangesAsync(ct);

        return request;
    }

    public async Task<ReplenishmentRequest> CreateFromFhirMedicationRequestAsync(
        FhirMedicationRequest fhirRequest,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        if (fhirRequest == null) throw new ArgumentNullException(nameof(fhirRequest));

        // Resolve Medicine by Code or Display
        var code = fhirRequest.MedicationCodeableConcept?.Coding.FirstOrDefault()?.Code;
        var display = fhirRequest.MedicationCodeableConcept?.Coding.FirstOrDefault()?.Display
            ?? fhirRequest.MedicationCodeableConcept?.Text;

        Medicine? medicine = null;
        if (!string.IsNullOrEmpty(code))
        {
            medicine = await db.Medicines.FirstOrDefaultAsync(m => m.Code == code, ct);
        }
        if (medicine == null && !string.IsNullOrEmpty(display))
        {
            medicine = await db.Medicines.FirstOrDefaultAsync(m => m.Name == display, ct);
        }

        if (medicine == null)
        {
            throw new InvalidOperationException($"Medication with code '{code}' or name '{display}' does not exist in authoritative catalog.");
        }

        // Resolve Facility
        Guid targetFacilityId;
        var locRef = fhirRequest.Encounter?.Reference ?? fhirRequest.Performer?.Reference;
        if (!string.IsNullOrWhiteSpace(locRef))
        {
            var refParts = locRef.Split('/');
            string idStr = refParts[^1];
            if (Guid.TryParse(idStr, out var parsedGuid))
            {
                targetFacilityId = parsedGuid;
            }
            else
            {
                var fac = await db.Facilities.FirstOrDefaultAsync(f => f.Code == idStr || f.Gln == idStr, ct)
                    ?? throw new InvalidOperationException($"Referenced Location '{idStr}' was not found.");
                targetFacilityId = fac.Id;
            }
        }
        else
        {
            var defaultFac = await db.Facilities.FirstOrDefaultAsync(f => f.IsActive, ct)
                ?? throw new InvalidOperationException("No destination facility available for this request.");
            targetFacilityId = defaultFac.Id;
        }

        int qty = (int)Math.Max(1, fhirRequest.DispenseRequest?.Quantity?.Value ?? 1);
        string priority = string.Equals(fhirRequest.Priority, "stat", StringComparison.OrdinalIgnoreCase) ||
                          string.Equals(fhirRequest.Priority, "urgent", StringComparison.OrdinalIgnoreCase)
                          ? "Critical" : "High";

        var request = new ReplenishmentRequest
        {
            Id = Guid.NewGuid(),
            MedicineId = medicine.Id,
            FacilityId = targetFacilityId,
            RequestedQuantity = qty,
            Priority = priority,
            Reason = $"EHR MedicationRequest {fhirRequest.Id}: {fhirRequest.Intent} - {fhirRequest.Status}",
            Status = "PendingPO",
            CreatedAt = fhirRequest.AuthoredOn
        };

        db.ReplenishmentRequests.Add(request);
        await db.SaveChangesAsync(ct);

        return request;
    }
}
