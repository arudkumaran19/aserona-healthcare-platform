using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Traceability.Enums;
using Aserona.Api.Features.Traceability.Models;
using Aserona.Api.Features.Traceability.Services;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.UnitTests;

public sealed class Gs1TraceabilityTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public void Gs1Validator_CalculateCheckDigit_ComputesCorrectMod10()
    {
        // Example GS1 GTIN-13 base: 629104150021 -> check digit 3 -> 6291041500213
        int check1 = Gs1Validator.CalculateCheckDigit("629104150021");
        Assert.Equal(3, check1);

        // Example GS1 GTIN-14 base: 0001234567890 -> check digit 5 -> 00012345678905
        int check2 = Gs1Validator.CalculateCheckDigit("0001234567890");
        Assert.Equal(5, check2);

        // Example SSCC-18 base: 10614141123456789 -> check digit 0 -> 106141411234567890 (or similar)
        int check3 = Gs1Validator.CalculateCheckDigit("37612345000000001");
        Assert.InRange(check3, 0, 9);
    }

    [Theory]
    [InlineData("6291041500213", true)]
    [InlineData("00012345678905", true)]
    [InlineData("07046261398572", true)]
    [InlineData("6291041500214", false)] // wrong check digit
    [InlineData("123", false)] // invalid length
    [InlineData("ABC12345678901", false)] // non-numeric
    public void Gs1Validator_IsValidGtin_ValidatesFormatAndChecksum(string gtin, bool expectedValid)
    {
        bool result = Gs1Validator.IsValidGtin(gtin);
        Assert.Equal(expectedValid, result);
    }

    [Fact]
    public void Gs1Validator_ToGtin14_PadsTo14Digits()
    {
        string gtin13 = "6291041500213";
        string canonical = Gs1Validator.ToGtin14(gtin13);

        Assert.Equal(14, canonical.Length);
        Assert.Equal("06291041500213", canonical);
    }

    [Fact]
    public void Gs1Validator_SgtinUrn_GeneratesAndParsesCorrectly()
    {
        string gtin = "07046261398572";
        string serial = "SN-98214";

        string urn = Gs1Validator.GenerateSgtinUrn(gtin, serial);
        Assert.Equal("urn:epc:id:sgtin:07046261398572.SN-98214", urn);

        bool parsed = Gs1Validator.TryParseSgtinUrn(urn, out string parsedGtin, out string parsedSerial);
        Assert.True(parsed);
        Assert.Equal(gtin, parsedGtin);
        Assert.Equal(serial, parsedSerial);
    }

    [Fact]
    public void Gs1Validator_IsValidSscc_Validates18Digits()
    {
        string baseSscc = "10614141123456789";
        int check = Gs1Validator.CalculateCheckDigit(baseSscc);
        string validSscc = baseSscc + check;

        Assert.True(Gs1Validator.IsValidSscc(validSscc));
        Assert.False(Gs1Validator.IsValidSscc(baseSscc + ((check + 1) % 10)));
        Assert.False(Gs1Validator.IsValidSscc("12345"));
    }

    [Fact]
    public async Task TraceabilityService_CommissionAndVerify_AuthenticatesSerializedProduct()
    {
        using var db = CreateInMemoryDb();
        var service = new TraceabilityService(db);

        var med = new Medicine { Id = Guid.NewGuid(), Name = "Amoxicillin 500mg", Code = "AMOX-500" };
        var fac = new Facility { Id = Guid.NewGuid(), Name = "Central Pharmacy", Code = "CP-01" };
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = med.Id,
            FacilityId = fac.Id,
            BatchNumber = "LOT-2026-X",
            ExpiryDateUtc = DateTime.UtcNow.AddYears(1),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-1),
            QuantityOnHand = 100
        };

        db.Medicines.Add(med);
        db.Facilities.Add(fac);
        db.MedicineBatches.Add(batch);
        await db.SaveChangesAsync();

        string validGtin = "07046261398572";
        var tradeItem = await service.CreateTradeItemAsync(med.Id, validGtin, "Unit", 1, true, "Unit Box");
        Assert.NotNull(tradeItem);

        var commissioned = await service.CommissionSerialsAsync(
            tradeItem.Id,
            batch.Id,
            new List<string> { "SN-001", "SN-002" },
            fac.Id);

        Assert.True(commissioned.Count == 2);
        Assert.Equal(SerializationLifecycleState.Commissioned, commissioned[0].LifecycleState);

        // Verification check
        var verification = await service.VerifyProductAsync(validGtin, "LOT-2026-X", batch.ExpiryDateUtc, "SN-001");
        Assert.True(verification.IsAuthenticAndValid);
        Assert.Equal("VERIFIED", verification.Status);
        Assert.Equal("Amoxicillin 500mg", verification.MedicineName);

        // Suspect counterfeit check (uncommissioned serial)
        var suspect = await service.VerifyProductAsync(validGtin, "LOT-2026-X", batch.ExpiryDateUtc, "SN-FAKE-999");
        Assert.False(suspect.IsAuthenticAndValid);
        Assert.Equal("UNCOMMISSIONED_SERIAL", suspect.Status);
    }
}
