using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Compliance.Audit;
using Aserona.Api.Features.Compliance.DualApproval;
using Aserona.Api.Features.Compliance.Governance.DTOs;
using Aserona.Api.Features.Compliance.Governance.Services;
using Aserona.Api.Features.Interoperability.Edi.Models;
using Aserona.Api.Features.Interoperability.Edi.Services;
using Aserona.Api.Features.Interoperability.Fhir.Models;
using Aserona.Api.Features.Interoperability.Fhir.Services;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Traceability.Epcis.Services;
using Aserona.Api.Features.Traceability.Models;
using Aserona.Api.Features.Traceability.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.UnitTests;

public sealed class EndToEndInteroperabilityValidationTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task EndToEnd_TraceabilityJourney_FromEdiToEpcisToAuditToFhir_Succeeds()
    {
        using var db = CreateInMemoryDb();
        var tenantId = Guid.NewGuid();

        // 1. Inbound EDI 856 Advance Ship Notice
        var ediService = new EdiGatewayService(db);
        var partner = new EdiPartner
        {
            PartnerCode = "GLOBAL-DIST-01",
            PartnerName = "Global Pharma Logistics",
            IsaSenderId = "PARTNER01      ",
            IsaReceiverId = "ASERONA        ",
            TenantId = tenantId
        };
        db.EdiPartners.Add(partner);
        await db.SaveChangesAsync();

        var x12Payload =
            "ISA*00*          *00*          *ZZ*PARTNER01      *ZZ*ASERONA        *261031*1200*U*00501*000000001*0*P*>~\n" +
            "GS*SH*PARTNER01*ASERONA*20261031*1200*1*X*005010~\n" +
            "ST*856*0001~\n" +
            "BSN*00*ASN-9901*20261031*1200~\n" +
            "HL*1**S~\n" +
            "HL*2*1*T~\n" +
            "MAN*GM*001234567800000018~\n" +
            "HL*3*2*I~\n" +
            "LIN**VP*07046261398572~\n" +
            "SN1**100*EA~\n" +
            "REF*BX*BATCH-2026-X~\n" +
            "DTM*036*20281231~\n" +
            "SE*11*0001~\n" +
            "GE*1*1~\n" +
            "IEA*1*000000001~";

        var ediResult = await ediService.ProcessInboundEdiAsync(x12Payload, tenantId);
        Assert.True(ediResult.Success);
        Assert.Equal("ACCEPTED", ediResult.Status);
        Assert.NotEmpty(ediResult.FunctionalAcknowledgementX12);

        // 2. Physical Commissioning & Traceability
        var facility = new Facility
        {
            Id = Guid.NewGuid(),
            Name = "Aserona Central Logistics Hub",
            Code = "FAC-HUB-01",
            Gln = "0012345678905"
        };
        var medicine = new Medicine
        {
            Id = Guid.NewGuid(),
            Name = "Amoxicillin 500mg Capsules",
            Code = "MED-AMX-500"
        };
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = medicine.Id,
            FacilityId = facility.Id,
            BatchNumber = "BATCH-2026-X",
            ExpiryDateUtc = new DateTime(2028, 12, 31, 0, 0, 0, DateTimeKind.Utc),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-1),
            QuantityOnHand = 100
        };
        db.Facilities.Add(facility);
        db.Medicines.Add(medicine);
        db.MedicineBatches.Add(batch);
        await db.SaveChangesAsync();

        var traceService = new TraceabilityService(db);
        string validGtin = "07046261398572";
        var tradeItem = await traceService.CreateTradeItemAsync(
            medicineId: medicine.Id,
            gtin: validGtin,
            packagingLevel: "Unit",
            unitsPerPackage: 1,
            isSerialized: true,
            description: "Packaged Amoxicillin 500mg Unit"
        );

        var commissioned = await traceService.CommissionSerialsAsync(
            tradeItemId: tradeItem.Id,
            medicineBatchId: batch.Id,
            serialNumbers: new List<string> { "SN-PH998001" },
            facilityId: facility.Id
        );
        Assert.Single(commissioned);

        var verify = await traceService.VerifyProductAsync(
            gtin: validGtin,
            batchNumber: "BATCH-2026-X",
            expiryDate: new DateTime(2028, 12, 31, 0, 0, 0, DateTimeKind.Utc),
            serialNumber: "SN-PH998001"
        );
        Assert.True(verify.IsAuthenticAndValid);
        Assert.Equal("VERIFIED", verify.Status);

        // 3. EPCIS 2.0 Supply-Chain Event Capture
        var epcisService = new EpcisEventService(db);
        var epcisEvent = await epcisService.EmitBusinessEventAsync(
            eventType: "ObjectEvent",
            action: "ADD",
            bizStep: "urn:epcglobal:cbv:bizstep:commissioning",
            disposition: "urn:epcglobal:cbv:disp:active",
            readPointGln: "0012345678905",
            bizLocationGln: "0012345678905",
            epcs: new List<string> { $"urn:epc:id:sgtin:{validGtin}.SN-PH998001" },
            tenantId: tenantId,
            actorId: "officer-1"
        );
        Assert.NotNull(epcisEvent);

        // 4. Cryptographic SHA-256 Hash Chain
        var auditIntegrity = new AuditIntegrityService(db);
        var log = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "EPCIS_COMMISSIONING_CAPTURED",
            ResourceType = "EpcisEvent",
            ResourceId = epcisEvent.Id.ToString(),
            ActorId = "officer-1",
            Outcome = "Success",
            Timestamp = DateTimeOffset.UtcNow
        };
        db.SystemAuditLogs.Add(log);
        await db.SaveChangesAsync();

        var hashEntry = await auditIntegrity.AppendHashAsync(log);
        Assert.Equal(1, hashEntry.SequenceNumber);
        Assert.Equal(AuditHashEntry.GenesisHash, hashEntry.PreviousRecordHash);

        var chainVerify = await auditIntegrity.VerifyChainIntegrityAsync(tenantId);
        Assert.True(chainVerify.IsChainIntact);
        Assert.Equal(1, chainVerify.TotalRecordsVerified);
        Assert.NotEmpty(chainVerify.LatestRootHash);

        // 5. HL7 FHIR R4 SupplyDelivery Mapping
        var fhirService = new FhirMappingService(db);
        var delivery = new Delivery
        {
            Id = Guid.NewGuid(),
            TrackingNumber = "DEL-9901-TRK",
            Status = DeliveryStatus.Delivered,
            DestinationFacilityId = facility.Id,
            DeliveredAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };
        db.Deliveries.Add(delivery);
        await db.SaveChangesAsync();

        var fhirDelivery = fhirService.ToFhirSupplyDelivery(delivery, facility, null);
        Assert.NotNull(fhirDelivery);
        Assert.Equal("SupplyDelivery", fhirDelivery.ResourceType);
        Assert.Equal("completed", fhirDelivery.Status);
        Assert.Contains(fhirDelivery.Identifier, id => id.Value == "DEL-9901-TRK");
    }

    [Fact]
    public async Task Security_DuplicateEdiControlNumber_IsRejected()
    {
        using var db = CreateInMemoryDb();
        var ediService = new EdiGatewayService(db);
        var tenantId = Guid.NewGuid();

        var partner = new EdiPartner
        {
            PartnerCode = "PARTNER-X",
            PartnerName = "Partner X",
            IsaSenderId = "PARTNERX       ",
            IsaReceiverId = "ASERONA        ",
            TenantId = tenantId
        };
        db.EdiPartners.Add(partner);
        await db.SaveChangesAsync();

        var payload =
            "ISA*00*          *00*          *ZZ*PARTNERX       *ZZ*ASERONA        *261031*1200*U*00501*000000100*0*P*>~\n" +
            "GS*SH*PARTNERX*ASERONA*20261031*1200*1*X*005010~\n" +
            "ST*856*0001~\n" +
            "BSN*00*ASN-100*20261031*1200~\n" +
            "HL*1**S~\n" +
            "SE*4*0001~\n" +
            "GE*1*1~\n" +
            "IEA*1*000000100~";

        // First ingestion succeeds
        var first = await ediService.ProcessInboundEdiAsync(payload, tenantId);
        Assert.True(first.Success);

        // Second duplicate ingestion with same ISA control number (000000100) must be rejected
        var duplicate = await ediService.ProcessInboundEdiAsync(payload, tenantId);
        Assert.False(duplicate.Success);
        Assert.Contains("already processed", duplicate.ErrorMessage);
    }

    [Fact]
    public async Task Security_DualApproval_SelfApproval_IsProhibited()
    {
        using var db = CreateInMemoryDb();
        var dualService = new DualApprovalService(db);

        var request = await dualService.CreateRequestAsync(
            operationType: "QUARANTINE_RELEASE",
            targetResourceId: "BATCH-QUAR-99",
            payloadJson: "{}",
            initiatorId: "user-pharmacist-1",
            initiatorEmail: "pharm1@hospital.org",
            initiatorRole: "Pharmacist"
        );

        // Initiator attempting Stage 1 approval must throw InvalidOperationException
        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            dualService.ApproveRequestAsync(
                requestId: request.Id,
                approverId: "user-pharmacist-1", // Same as initiator
                approverEmail: "pharm1@hospital.org",
                approverRole: "StoreOfficer",
                reason: "Attempting self sign-off"
            )
        );

        Assert.Contains("Self-approval violation", ex.Message);
    }

    [Fact]
    public async Task Security_AuditTamperDetection_BreaksChainVerification()
    {
        using var db = CreateInMemoryDb();
        var auditIntegrity = new AuditIntegrityService(db);

        var log1 = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "COMMISSION",
            ResourceType = "TradeItem",
            ResourceId = "TI-1",
            ActorId = "user-1",
            Outcome = "Success",
            Timestamp = DateTimeOffset.UtcNow.AddMinutes(-10)
        };
        var log2 = new SystemAuditLog
        {
            Id = Guid.NewGuid(),
            Action = "RECEIVE",
            ResourceType = "TradeItem",
            ResourceId = "TI-2",
            ActorId = "user-2",
            Outcome = "Success",
            Timestamp = DateTimeOffset.UtcNow
        };
        db.SystemAuditLogs.AddRange(log1, log2);
        await db.SaveChangesAsync();

        var entry1 = await auditIntegrity.AppendHashAsync(log1);
        var entry2 = await auditIntegrity.AppendHashAsync(log2);

        // Chain is valid initially
        var initial = await auditIntegrity.VerifyChainIntegrityAsync();
        Assert.True(initial.IsChainIntact);

        // Maliciously tamper with the previous record's hash
        entry1.RecordHash = "tampered-hash-value-0000000000000000000000000000000000000000000000";
        await db.SaveChangesAsync();

        // Verification must detect the tampering
        var tampered = await auditIntegrity.VerifyChainIntegrityAsync();
        Assert.False(tampered.IsChainIntact);
        Assert.Contains("Tamper", tampered.DetectedAnomaly, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Compliance_MissingControls_RejectsOperationUnderUsDscsa()
    {
        using var db = CreateInMemoryDb();
        var complianceService = new CompliancePolicyService(db);

        // Request with missing dual-approval and missing EPCIS event
        var req = new ComplianceEvaluationRequest(
            OperationType: "QUARANTINE_RELEASE",
            SerializedItemCount: 10,
            EstimatedTotalValue: 25000m,
            JurisdictionCode: "US_FDA",
            TenantId: null,
            HasPhysicalScanVerification: true,
            HasDualApproval: false, // Missing
            HasEpcisEvent: false,   // Missing
            HasEdiAsn: false
        );

        var eval = await complianceService.EvaluateOperationAsync(req);
        Assert.False(eval.IsAllowed);
        Assert.True(eval.Violations.Count >= 2);
        Assert.Contains(eval.Violations, v => v.Contains("dual authorized"));
        Assert.Contains(eval.Violations, v => v.Contains("EPCIS 2.0"));
    }
}
