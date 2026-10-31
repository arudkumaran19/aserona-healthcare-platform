using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Interoperability.Edi.Parsers;
using Aserona.Api.Features.Interoperability.Edi.Services;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.UnitTests;

public sealed class EdiGatewayTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public void X12Parser_Parse856Asn_ExtractsPackagingHierarchyAndSerials()
    {
        string raw856 = @"ISA*00*          *00*          *ZZ*SUPPLIER       *ZZ*ASERONAHOSP    *261031*2000*U*00401*000000101*0*P*>~
GS*SH*SUPPLIER*ASERONAHOSP*20261031*2000*101*X*004010~
ST*856*0001~
BSN*00*ASN-99881*20261031*2000~
N1*SF*Manufacturer Hub*UL*0614141000010~
N1*ST*Hospital Store*UL*0614141000027~
HL*1**S~
HL*2*1*T~
MAN*GM*106141411234567890~
HL*3*2*I~
LIN*1*UK*07046261398572~
SN1*1*50*EA~
REF*LT*LOT-2026-NOV~
REF*SE*SN-001~
REF*SE*SN-002~
DTM*036*20271130~
SE*14*0001~
GE*1*101~
IEA*1*000000101~";

        var segments = X12Parser.TokenizeSegments(raw856);
        var asn = X12Parser.Parse856(segments);

        Assert.Equal("ASN-99881", asn.ShipmentId);
        Assert.Equal("0614141000010", asn.SupplierGln);
        Assert.Equal("0614141000027", asn.BuyerGln);
        Assert.Single(asn.LogisticsUnits);

        var tare = asn.LogisticsUnits[0];
        Assert.Equal("106141411234567890", tare.Sscc);
        Assert.Single(tare.Items);

        var item = tare.Items[0];
        Assert.Equal("07046261398572", item.Gtin);
        Assert.Equal("LOT-2026-NOV", item.BatchNumber);
        Assert.Equal(50, item.Quantity);
        Assert.Equal(DateTime.Parse("2027-11-30"), item.ExpiryDate);
        Assert.Equal(2, item.SerialNumbers.Count);
        Assert.Contains("SN-001", item.SerialNumbers);
        Assert.Contains("SN-002", item.SerialNumbers);
    }

    [Fact]
    public async Task EdiGatewayService_ProcessInbound856_ReturnsAccepted997AndIdempotentRejection()
    {
        using var db = CreateInMemoryDb();
        var service = new EdiGatewayService(db);

        string raw856 = @"ISA*00*          *00*          *ZZ*SUPPLIER       *ZZ*ASERONAHOSP    *261031*2000*U*00401*000000505*0*P*>~
GS*SH*SUPPLIER*ASERONAHOSP*20261031*2000*505*X*004010~
ST*856*0005~
BSN*00*ASN-77112*20261031*2000~
SE*4*0005~
GE*1*505~
IEA*1*000000505~";

        // First ingestion: Accepted
        var result1 = await service.ProcessInboundEdiAsync(raw856, null);
        Assert.True(result1.Success);
        Assert.Equal("ACCEPTED", result1.Status);
        Assert.Equal("ASN-77112", result1.BusinessReferenceId);
        Assert.Contains("AK9*A*1*1*1", result1.FunctionalAcknowledgementX12);

        // Duplicate ingestion: Rejected with error code 3
        var result2 = await service.ProcessInboundEdiAsync(raw856, null);
        Assert.False(result2.Success);
        Assert.Equal("DUPLICATE_REJECTED", result2.Status);
        Assert.Contains("AK9*R*1*1*0", result2.FunctionalAcknowledgementX12);
        Assert.Contains("AK5*R*3", result2.FunctionalAcknowledgementX12);
    }

    [Fact]
    public async Task EdiGatewayService_GenerateOutboundPo850_BuildsValidX12Document()
    {
        using var db = CreateInMemoryDb();
        var service = new EdiGatewayService(db);

        var fac = new Facility { Id = Guid.NewGuid(), Name = "General Hospital", Gln = "0614141000027" };
        var supp = new Supplier { Id = Guid.NewGuid(), Name = "Pharma Dist", Gln = "0614141000010" };
        var med = new Medicine { Id = Guid.NewGuid(), Name = "Paracetamol 500mg", Code = "07046261398572" };

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            FacilityId = fac.Id,
            SupplierId = supp.Id,
            RequestedAt = DateTime.UtcNow,
            Items = new List<PurchaseOrderItem>
            {
                new() { Id = Guid.NewGuid(), MedicineId = med.Id, RequestedQuantity = 100, UnitPrice = 12.50m }
            }
        };

        db.Facilities.Add(fac);
        db.Suppliers.Add(supp);
        db.Medicines.Add(med);
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync();

        string x12 = await service.GenerateOutboundPo850Async(po.Id, "PHARMADIST");
        Assert.NotNull(x12);
        Assert.Contains("ST*850*", x12);
        Assert.Contains("BEG*00*NE*", x12);
        Assert.Contains("N1*BY*Hospital Store*UL*0614141000027", x12);
        Assert.Contains("N1*SE*Pharmaceutical Supplier*UL*0614141000010", x12);
        Assert.Contains("PO1*1*100*EA*12.50*PE*UK*07046261398572", x12);
        Assert.Contains("SE*", x12);
    }
}

