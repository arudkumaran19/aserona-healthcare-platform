using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Interoperability.Fhir.Models;
using Aserona.Api.Features.Interoperability.Fhir.Services;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.UnitTests;

public sealed class FhirInteroperabilityTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public void FhirMappingService_ToFhirLocation_MapsGlnAndCoordinates()
    {
        using var db = CreateInMemoryDb();
        var service = new FhirMappingService(db);

        var facility = new Facility
        {
            Id = Guid.NewGuid(),
            Name = "St. Jude Regional Hospital",
            Code = "HOSP-STJUDE",
            Gln = "0614141000027",
            FacilityType = "Hospital",
            Latitude = 6.9271,
            Longitude = 79.8612,
            IsActive = true
        };

        var fhirLoc = service.ToFhirLocation(facility);

        Assert.Equal("Location", fhirLoc.ResourceType);
        Assert.Equal(facility.Id.ToString(), fhirLoc.Id);
        Assert.Equal("St. Jude Regional Hospital", fhirLoc.Name);
        Assert.Equal("active", fhirLoc.Status);
        Assert.NotNull(fhirLoc.Position);
        Assert.Equal(6.9271, fhirLoc.Position.Latitude);
        Assert.Equal(79.8612, fhirLoc.Position.Longitude);

        var glnId = fhirLoc.Identifier.Find(i => i.System == "urn:oid:1.3.160");
        Assert.NotNull(glnId);
        Assert.Equal("0614141000027", glnId.Value);
    }

    [Fact]
    public void FhirMappingService_ToFhirOrganization_MapsSupplierWithGln()
    {
        using var db = CreateInMemoryDb();
        var service = new FhirMappingService(db);

        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = "Global Vaccines Distribution",
            Gln = "0614141000010",
            IsActive = true
        };

        var fhirOrg = service.ToFhirOrganization(supplier);

        Assert.Equal("Organization", fhirOrg.ResourceType);
        Assert.Equal("Global Vaccines Distribution", fhirOrg.Name);
        Assert.True(fhirOrg.Active);

        var glnId = fhirOrg.Identifier.Find(i => i.System == "urn:oid:1.3.160");
        Assert.NotNull(glnId);
        Assert.Equal("0614141000010", glnId.Value);
    }

    [Fact]
    public void FhirMappingService_ToFhirSupplyDelivery_MapsDeliveryWithTrackingNumber()
    {
        using var db = CreateInMemoryDb();
        var service = new FhirMappingService(db);

        var dest = new Facility { Id = Guid.NewGuid(), Name = "General Clinic" };
        var supp = new Supplier { Id = Guid.NewGuid(), Name = "PharmaCorp" };
        var del = new Delivery
        {
            Id = Guid.NewGuid(),
            TrackingNumber = "TRK-2026-COLD-019",
            Status = DeliveryStatus.Delivered,
            DeliveredAt = DateTime.UtcNow
        };

        var fhirDel = service.ToFhirSupplyDelivery(del, dest, supp);

        Assert.Equal("SupplyDelivery", fhirDel.ResourceType);
        Assert.Equal("completed", fhirDel.Status);
        Assert.Equal("Location/" + dest.Id, fhirDel.Destination?.Reference);
        Assert.Equal("Organization/" + supp.Id, fhirDel.Supplier?.Reference);

        var trkId = fhirDel.Identifier.Find(i => i.System == "https://aserona.health/identifiers/tracking-number");
        Assert.NotNull(trkId);
        Assert.Equal("TRK-2026-COLD-019", trkId.Value);
    }

    [Fact]
    public async Task FhirMappingService_CreateFromFhirSupplyRequest_IngestsValidRequest()
    {
        using var db = CreateInMemoryDb();
        var service = new FhirMappingService(db);

        var fac = new Facility { Id = Guid.NewGuid(), Name = "Central Pharmacy", Code = "CP-01" };
        var med = new Medicine { Id = Guid.NewGuid(), Name = "Ceftriaxone 1g", Code = "CEFT-1G" };

        db.Facilities.Add(fac);
        db.Medicines.Add(med);
        await db.SaveChangesAsync();

        var fhirReq = new FhirSupplyRequest
        {
            AuthoredOn = DateTime.UtcNow,
            Quantity = new FhirQuantity { Value = 250, Unit = "Vial" },
            ItemCodeableConcept = new FhirCodeableConcept
            {
                Coding = new List<FhirCoding>
                {
                    new() { System = "https://aserona.health/catalog/medicines", Code = "CEFT-1G" }
                }
            },
            DeliverTo = new FhirReference { Reference = $"Location/{fac.Id}" }
        };

        var created = await service.CreateFromFhirSupplyRequestAsync(fhirReq, null);

        Assert.NotNull(created);
        Assert.Equal(med.Id, created.MedicineId);
        Assert.Equal(fac.Id, created.FacilityId);
        Assert.Equal(250, created.RequestedQuantity);
        Assert.Equal("PendingPO", created.Status);

        var inDb = await db.ReplenishmentRequests.FindAsync([created.Id]);
        Assert.NotNull(inDb);
    }
}

