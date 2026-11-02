using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Interoperability.Fhir.Models;
using Aserona.Api.Features.Interoperability.Fhir.Services;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/fhir/r4")]
[Authorize]
[Produces("application/fhir+json", "application/json")]
public sealed class FhirController(
    AseronaDbContext db,
    IFhirMappingService fhirService) : ControllerBase
{
    private Guid? CurrentTenantId
    {
        get
        {
            var claim = User.FindFirst("tenant_id")?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    [HttpGet("SupplyRequest")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirSupplyRequest>>> GetSupplyRequests(
        [FromQuery] string? status,
        [FromQuery] int _count = 50,
        CancellationToken ct = default)
    {
        var requests = await db.ReplenishmentRequests
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .Take(Math.Min(100, _count))
            .ToListAsync(ct);

        var medIds = requests.Select(r => r.MedicineId).Distinct().ToList();
        var facIds = requests.Select(r => r.FacilityId).Distinct().ToList();

        var medicines = await db.Medicines.Where(m => medIds.Contains(m.Id)).ToDictionaryAsync(m => m.Id, ct);
        var facilities = await db.Facilities.Where(f => facIds.Contains(f.Id)).ToDictionaryAsync(f => f.Id, ct);

        var bundle = new FhirBundle<FhirSupplyRequest>
        {
            Total = requests.Count,
            Entry = requests.Select(r =>
            {
                medicines.TryGetValue(r.MedicineId, out var med);
                facilities.TryGetValue(r.FacilityId, out var fac);
                var res = fhirService.ToFhirSupplyRequest(r, med, fac);
                return new FhirBundleEntry<FhirSupplyRequest>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/SupplyRequest/{res.Id}",
                    Resource = res
                };
            }).ToList()
        };

        return Ok(bundle);
    }

    [HttpGet("SupplyRequest/{id:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> GetSupplyRequestById(Guid id, CancellationToken ct)
    {
        var req = await db.ReplenishmentRequests.FindAsync([id], ct);
        if (req is null)
        {
            return NotFound(CreateOutcome("not-found", $"SupplyRequest '{id}' not found."));
        }

        var med = await db.Medicines.FindAsync([req.MedicineId], ct);
        var fac = await db.Facilities.FindAsync([req.FacilityId], ct);

        return Ok(fhirService.ToFhirSupplyRequest(req, med, fac));
    }

    [HttpPost("SupplyRequest")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> CreateSupplyRequest(
        [FromBody] FhirSupplyRequest fhirRequest,
        CancellationToken ct)
    {
        try
        {
            var created = await fhirService.CreateFromFhirSupplyRequestAsync(fhirRequest, CurrentTenantId, ct);
            var med = await db.Medicines.FindAsync([created.MedicineId], ct);
            var fac = await db.Facilities.FindAsync([created.FacilityId], ct);
            var res = fhirService.ToFhirSupplyRequest(created, med, fac);

            return Created($"https://aserona.health/fhir/r4/SupplyRequest/{res.Id}", res);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(CreateOutcome("invalid", ex.Message));
        }
    }

    [HttpGet("MedicationRequest")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirMedicationRequest>>> GetMedicationRequests(
        [FromQuery] string? status,
        [FromQuery] int _count = 50,
        CancellationToken ct = default)
    {
        var requests = await db.ReplenishmentRequests
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .Take(Math.Min(100, _count))
            .ToListAsync(ct);

        var medIds = requests.Select(r => r.MedicineId).Distinct().ToList();
        var facIds = requests.Select(r => r.FacilityId).Distinct().ToList();

        var medicines = await db.Medicines.Where(m => medIds.Contains(m.Id)).ToDictionaryAsync(m => m.Id, ct);
        var facilities = await db.Facilities.Where(f => facIds.Contains(f.Id)).ToDictionaryAsync(f => f.Id, ct);

        var bundle = new FhirBundle<FhirMedicationRequest>
        {
            Total = requests.Count,
            Entry = requests.Select(r =>
            {
                medicines.TryGetValue(r.MedicineId, out var med);
                facilities.TryGetValue(r.FacilityId, out var fac);
                var res = fhirService.ToFhirMedicationRequest(r, med, fac);
                return new FhirBundleEntry<FhirMedicationRequest>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/MedicationRequest/{res.Id}",
                    Resource = res
                };
            }).ToList()
        };

        return Ok(bundle);
    }

    [HttpGet("MedicationRequest/{id:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> GetMedicationRequestById(Guid id, CancellationToken ct)
    {
        var req = await db.ReplenishmentRequests.FindAsync([id], ct);
        if (req is null)
        {
            return NotFound(CreateOutcome("not-found", $"MedicationRequest '{id}' not found."));
        }

        var med = await db.Medicines.FindAsync([req.MedicineId], ct);
        var fac = await db.Facilities.FindAsync([req.FacilityId], ct);

        return Ok(fhirService.ToFhirMedicationRequest(req, med, fac));
    }

    [HttpPost("MedicationRequest")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> CreateMedicationRequest(
        [FromBody] FhirMedicationRequest fhirRequest,
        CancellationToken ct)
    {
        try
        {
            var created = await fhirService.CreateFromFhirMedicationRequestAsync(fhirRequest, CurrentTenantId, ct);
            var med = await db.Medicines.FindAsync([created.MedicineId], ct);
            var fac = await db.Facilities.FindAsync([created.FacilityId], ct);
            var res = fhirService.ToFhirMedicationRequest(created, med, fac);

            return Created($"https://aserona.health/fhir/r4/MedicationRequest/{res.Id}", res);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(CreateOutcome("invalid", ex.Message));
        }
    }

    [HttpGet("SupplyDelivery")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirSupplyDelivery>>> GetSupplyDeliveries(
        [FromQuery] int _count = 50,
        CancellationToken ct = default)
    {
        var deliveries = await db.Deliveries
            .AsNoTracking()
            .Include(d => d.PurchaseOrder)
            .OrderByDescending(d => d.CreatedAt)
            .Take(Math.Min(100, _count))
            .ToListAsync(ct);

        var facIds = deliveries.Where(d => d.PurchaseOrder != null).Select(d => d.PurchaseOrder!.FacilityId).Distinct().ToList();
        var suppIds = deliveries.Where(d => d.PurchaseOrder != null).Select(d => d.PurchaseOrder!.SupplierId).Distinct().ToList();

        var facilities = await db.Facilities.Where(f => facIds.Contains(f.Id)).ToDictionaryAsync(f => f.Id, ct);
        var suppliers = await db.Suppliers.Where(s => suppIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);

        var bundle = new FhirBundle<FhirSupplyDelivery>
        {
            Total = deliveries.Count,
            Entry = deliveries.Select(d =>
            {
                Facility? fac = null;
                Supplier? supp = null;
                if (d.PurchaseOrder != null)
                {
                    facilities.TryGetValue(d.PurchaseOrder.FacilityId, out fac);
                    suppliers.TryGetValue(d.PurchaseOrder.SupplierId, out supp);
                }
                var res = fhirService.ToFhirSupplyDelivery(d, fac, supp);
                return new FhirBundleEntry<FhirSupplyDelivery>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/SupplyDelivery/{res.Id}",
                    Resource = res
                };
            }).ToList()
        };

        return Ok(bundle);
    }

    [HttpGet("Location")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirLocation>>> GetLocations(CancellationToken ct)
    {
        var facilities = await db.Facilities.AsNoTracking().ToListAsync(ct);
        var bundle = new FhirBundle<FhirLocation>
        {
            Total = facilities.Count,
            Entry = facilities.Select(f =>
            {
                var loc = fhirService.ToFhirLocation(f);
                return new FhirBundleEntry<FhirLocation>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/Location/{loc.Id}",
                    Resource = loc
                };
            }).ToList()
        };
        return Ok(bundle);
    }

    [HttpGet("Location/{id:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> GetLocationById(Guid id, CancellationToken ct)
    {
        var facility = await db.Facilities.FindAsync([id], ct);
        if (facility is null)
        {
            return NotFound(CreateOutcome("not-found", $"Location '{id}' not found."));
        }
        return Ok(fhirService.ToFhirLocation(facility));
    }

    [HttpGet("Organization")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirOrganization>>> GetOrganizations(CancellationToken ct)
    {
        var suppliers = await db.Suppliers.AsNoTracking().ToListAsync(ct);
        var bundle = new FhirBundle<FhirOrganization>
        {
            Total = suppliers.Count,
            Entry = suppliers.Select(s =>
            {
                var org = fhirService.ToFhirOrganization(s);
                return new FhirBundleEntry<FhirOrganization>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/Organization/{org.Id}",
                    Resource = org
                };
            }).ToList()
        };
        return Ok(bundle);
    }

    [HttpGet("Organization/{id:guid}")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult> GetOrganizationById(Guid id, CancellationToken ct)
    {
        var supplier = await db.Suppliers.FindAsync([id], ct);
        if (supplier is null)
        {
            return NotFound(CreateOutcome("not-found", $"Organization '{id}' not found."));
        }
        return Ok(fhirService.ToFhirOrganization(supplier));
    }

    [HttpGet("AuditEvent")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<FhirBundle<FhirAuditEvent>>> GetAuditEvents(
        [FromQuery] int _count = 50,
        CancellationToken ct = default)
    {
        var logs = await db.SystemAuditLogs
            .AsNoTracking()
            .OrderByDescending(l => l.Timestamp)
            .Take(Math.Min(100, _count))
            .ToListAsync(ct);

        var bundle = new FhirBundle<FhirAuditEvent>
        {
            Total = logs.Count,
            Entry = logs.Select(l =>
            {
                var evt = fhirService.ToFhirAuditEvent(l);
                return new FhirBundleEntry<FhirAuditEvent>
                {
                    FullUrl = $"https://aserona.health/fhir/r4/AuditEvent/{evt.Id}",
                    Resource = evt
                };
            }).ToList()
        };
        return Ok(bundle);
    }

    private static FhirOperationOutcome CreateOutcome(string code, string diagnostics)
    {
        return new FhirOperationOutcome
        {
            Id = Guid.NewGuid().ToString(),
            Issue = new List<FhirOperationOutcomeIssue>
            {
                new()
                {
                    Severity = "error",
                    Code = code,
                    Diagnostics = diagnostics
                }
            }
        };
    }
}
