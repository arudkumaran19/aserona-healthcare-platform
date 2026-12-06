using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.SupplyIntelligence.DTOs;
using Aserona.Api.Features.SupplyIntelligence.Models;
using Aserona.Api.Features.SupplyIntelligence.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.UnitTests;

public sealed class SupplyIntelligenceWorkflowTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task ColdChainWorkflow_ExcursionCreatesIncidentAndAwaitingReview_QuarantineResolvedByPharmacist()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var facId = Guid.NewGuid();
        var medId = Guid.NewGuid();
        var batchId = Guid.NewGuid();

        db.Facilities.Add(new Facility { Id = facId, Name = "National Central Hospital", Code = "NCH-01" });
        db.Medicines.Add(new Medicine { Id = medId, Name = "Insulin Glargine 100 U/mL", Code = "MED-INS-01", RequiresRefrigeration = true });
        db.MedicineBatches.Add(new MedicineBatch
        {
            Id = batchId,
            FacilityId = facId,
            MedicineId = medId,
            BatchNumber = "LOT-INS-2026-X",
            QuantityOnHand = 400,
            IsQuarantined = false,
            ExpiryDateUtc = DateTime.UtcNow.AddYears(1)
        });
        db.InventoryBalances.Add(new InventoryBalance
        {
            FacilityId = facId,
            MedicineId = medId,
            QuantityOnHand = 400,
            QuantityQuarantined = 0
        });
        await db.SaveChangesAsync();

        // 1. Process telemetry excursion
        var req = new ProcessColdChainTelemetryRequest(
            FacilityId: facId,
            MedicineId: medId,
            MedicineBatchId: batchId,
            SensorId: "BLE-TEMP-091",
            StorageZone: "ColdRoom-A",
            RecordedTemperature: 12.5m, // Excursion above 8.0 C
            MinThreshold: 2.0m,
            MaxThreshold: 8.0m,
            DurationMinutes: 45.0m
        );

        var incRes = await service.ProcessColdChainTelemetryAsync(req, Guid.NewGuid());
        Assert.True(incRes.IsExcursion);
        Assert.Equal(ColdChainIncidentStatus.AwaitingReview, incRes.Status);
        Assert.True(incRes.QuarantineRecommended);

        // Invariant: System does NOT auto-destroy stock or certify safety without human disposition
        // 2. Authorized Pharmacist provides disposition to QuarantineBatch
        var chiefPharmacistId = Guid.NewGuid();
        var resolveReq = new ResolveColdChainDispositionRequest(
            DispositionAction: IncidentDispositionAction.QuarantineBatch,
            DispositionNotes: "Excursion >4h at 12.5C breached product stability dossier. Quarantined for potency validation."
        );

        var resolvedRes = await service.ResolveColdChainDispositionAsync(
            incRes.IncidentId, resolveReq, chiefPharmacistId, "ChiefPharmacist");

        Assert.Equal(ColdChainIncidentStatus.Quarantined, resolvedRes.Status);

        // Check backend atomic quarantine state
        var batch = await db.MedicineBatches.FirstAsync(b => b.Id == batchId);
        Assert.True(batch.IsQuarantined);

        var balance = await db.InventoryBalances.FirstAsync(ib => ib.FacilityId == facId && ib.MedicineId == medId);
        Assert.Equal(400, balance.QuantityQuarantined);
    }

    [Fact]
    public async Task RecallWorkflow_ExecutesAtomicContainmentAcrossFacilitiesAndAcknowledge()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var medId = Guid.NewGuid();
        var fac1 = Guid.NewGuid();
        var fac2 = Guid.NewGuid();
        var batchNumber = "RECALL-LOT-999";

        db.Facilities.Add(new Facility { Id = fac1, Name = "Hospital Alpha", Code = "HA-01" });
        db.Facilities.Add(new Facility { Id = fac2, Name = "Hospital Beta", Code = "HB-02" });
        db.Medicines.Add(new Medicine { Id = medId, Name = "Heparin Sodium 5000 IU/mL", Code = "MED-HEP-01" });

        db.MedicineBatches.Add(new MedicineBatch
        {
            Id = Guid.NewGuid(),
            FacilityId = fac1,
            MedicineId = medId,
            BatchNumber = batchNumber,
            QuantityOnHand = 250,
            IsQuarantined = false,
            ExpiryDateUtc = DateTime.UtcNow.AddMonths(10)
        });
        db.MedicineBatches.Add(new MedicineBatch
        {
            Id = Guid.NewGuid(),
            FacilityId = fac2,
            MedicineId = medId,
            BatchNumber = batchNumber,
            QuantityOnHand = 150,
            IsQuarantined = false,
            ExpiryDateUtc = DateTime.UtcNow.AddMonths(10)
        });
        db.InventoryBalances.Add(new InventoryBalance { FacilityId = fac1, MedicineId = medId, QuantityOnHand = 250, QuantityQuarantined = 0 });
        db.InventoryBalances.Add(new InventoryBalance { FacilityId = fac2, MedicineId = medId, QuantityOnHand = 150, QuantityQuarantined = 0 });
        await db.SaveChangesAsync();

        // 1. Ingest recall notice and assess impact
        var assessReq = new IngestRecallNoticeRequest(
            RecallNoticeId: "REC-2026-0042",
            RegulatoryAuthority: "NMRA",
            RecallClass: "Class I",
            Gtin: "07612345678902",
            BatchNumber: batchNumber,
            MedicineId: medId,
            Reason: "Particulate contamination detected in manufacturer stability reserve."
        );

        var impact = await service.AssessRecallImpactAsync(assessReq);
        Assert.Equal(400, impact.TotalUnitsIdentified);
        Assert.Equal(2, impact.AffectedFacilitiesCount);

        // 2. Execute atomic containment
        var execReq = new ExecuteRecallContainmentRequest(
            RecallNoticeId: "REC-2026-0042",
            Gtin: "07612345678902",
            BatchNumber: batchNumber,
            MedicineId: medId,
            Reason: "MANDATORY CLASS I CONTAMINATION RECALL"
        );

        var officerId = Guid.NewGuid();
        var containRes = await service.ExecuteRecallContainmentAsync(execReq, officerId, "ChiefComplianceOfficer");

        Assert.Equal(400, containRes.TotalUnitsQuarantined);
        Assert.Equal(2, containRes.FacilitiesContainedCount);
        Assert.True(containRes.IsContainmentComplete);
        Assert.StartsWith("RMA-RECALL-", containRes.ReverseLogisticsPlanId);

        // Verify database state: All batches must be quarantined
        var batches = await db.MedicineBatches.Where(b => b.BatchNumber == batchNumber).ToListAsync();
        Assert.All(batches, b => Assert.True(b.IsQuarantined));

        // 3. Facility manager acknowledges containment
        var ackReq = new AcknowledgeRecallRequest(
            FacilityId: fac1,
            LocalStorageLocation: "Hospital Alpha Secure Quarantine Vault",
            AcknowledgementSignature: "SIG-PHARMACIST-ALPHA-01"
        );

        bool ackOk = await service.AcknowledgeRecallAsync(containRes.RecallRecordId, ackReq, Guid.NewGuid(), "FacilityManager");
        Assert.True(ackOk);

        var record = await db.RecallContainmentRecords.FirstAsync(r => r.Id == containRes.RecallRecordId);
        Assert.Equal(RecallContainmentStatus.FacilityAcknowledged, record.Status);
    }

    [Fact]
    public async Task SurgePrepositioning_SimulatesBufferDeficitAndExecutesTransfer()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var targetFacId = Guid.NewGuid();
        var donorFacId = Guid.NewGuid();
        var medId = Guid.NewGuid();

        db.Facilities.Add(new Facility { Id = targetFacId, Name = "Epidemic Hotspot Clinic", Code = "EHC-01", IsActive = true });
        db.Facilities.Add(new Facility { Id = donorFacId, Name = "Regional Buffer Depot", Code = "RBD-01", IsActive = true });
        db.Medicines.Add(new Medicine { Id = medId, Name = "Oseltamivir 75 mg", Code = "MED-OSEL-01" });
        db.InventoryBalances.Add(new InventoryBalance
        {
            FacilityId = targetFacId,
            MedicineId = medId,
            QuantityOnHand = 100,
            QuantityQuarantined = 0,
            QuantityReserved = 0
        });
        await db.SaveChangesAsync();

        var simReq = new SimulateSurgePrepositionRequest(
            SurveillanceSignalId: "SURV-INFLUENZA-08",
            PathogenOrCondition: "Influenza A H3N2 Surge",
            ProjectedR0: 1.8m,
            ForecastDays: 14,
            TargetFacilityId: targetFacId,
            MedicineId: medId,
            ProjectedDailyConsumption: 50
        );

        var simRes = await service.SimulateSurgePrepositionAsync(simReq);
        Assert.True(simRes.BufferDeficitUnits > 0);
        Assert.True(simRes.ProposedTransferQuantity > 0);
        Assert.True(simRes.IsDonorRetentionSafe);

        // Execute pre-positioning
        var transferId = await service.ExecuteSurgePrepositionAsync(
            new ExecuteSurgePrepositionRequest(simRes.PlanId), Guid.NewGuid());

        Assert.NotEqual(Guid.Empty, transferId);
        var transfer = await db.TransferRequests.Include(t => t.Items).FirstAsync(t => t.Id == transferId);
        Assert.Equal(TransferPriority.High, transfer.Priority);
        Assert.Single(transfer.Items);
        Assert.Equal(simRes.ProposedTransferQuantity, transfer.Items.First().RequestedQuantity);
    }

    [Fact]
    public async Task DualSourcingWorkflow_EnforcesDualApprovalThreshold_GeneratesPurchaseOrders()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var facId = Guid.NewGuid();
        var medId = Guid.NewGuid();
        var sup1 = Guid.NewGuid();
        var sup2 = Guid.NewGuid();

        db.Facilities.Add(new Facility { Id = facId, Name = "Main Depot", Code = "MD-01", IsActive = true });
        db.Medicines.Add(new Medicine { Id = medId, Name = "Amoxicillin-Clavulanate 1g", Code = "MED-AMOX-01" });
        db.Suppliers.Add(new Supplier { Id = sup1, Name = "Primary Pharma Ltd" });
        db.Suppliers.Add(new Supplier { Id = sup2, Name = "Secondary Resilience Bio" });
        await db.SaveChangesAsync();

        // Order value: 1500 units @ ~$10 = ~$15,000 -> exceeds $10,000 threshold -> requires dual approval
        var evalReq = new EvaluateDualSourcingRequest(
            MedicineId: medId,
            TotalRequiredQuantity: 1500,
            PrimarySupplierId: sup1,
            SecondarySupplierId: sup2,
            PrimarySplitPercent: 70,
            UnitPricePrimary: 10.0m,
            UnitPriceSecondary: 10.5m
        );

        var evalRes = await service.EvaluateDualSourcingAsync(evalReq);
        Assert.True(evalRes.RequiresDualApproval);
        Assert.Equal(1050, evalRes.PrimaryAllocatedQuantity);
        Assert.Equal(450, evalRes.SecondaryAllocatedQuantity);

        // Attempting single approval must throw InvalidOperationException
        var officerId = Guid.NewGuid();
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ExecuteDualSourcingAsync(new ExecuteDualSourcingRequest(evalRes.PlanId, null), officerId));

        // Approver acting as both approvers must violate separation of duties
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            service.ExecuteDualSourcingAsync(new ExecuteDualSourcingRequest(evalRes.PlanId, officerId), officerId));

        // Legitimate dual approval
        var secondApproverId = Guid.NewGuid();
        var execRes = await service.ExecuteDualSourcingAsync(
            new ExecuteDualSourcingRequest(evalRes.PlanId, secondApproverId), officerId);

        Assert.Equal("PURCHASE_ORDERS_GENERATED", execRes.Status);
        var poCount = await db.PurchaseOrders.CountAsync();
        Assert.Equal(2, poCount);
    }

    [Fact]
    public async Task FormularyAvailability_ReturnsCatalogueAvailabilityAndEquivalents()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var med1 = Guid.NewGuid();
        var med2 = Guid.NewGuid();
        var fac = Guid.NewGuid();

        db.Facilities.Add(new Facility { Id = fac, Name = "Regional General", Code = "RG-01" });
        db.Medicines.Add(new Medicine { Id = med1, Code = "MED-CEF-01", Name = "Ceftriaxone 1g Powder", GenericName = "Ceftriaxone", Category = "Antibiotics", IsActive = true });
        db.Medicines.Add(new Medicine { Id = med2, Code = "MED-CEF-02", Name = "Cefotaxime 1g Powder", GenericName = "Cefotaxime", Category = "Antibiotics", IsActive = true });
        db.InventoryBalances.Add(new InventoryBalance { FacilityId = fac, MedicineId = med1, QuantityOnHand = 120, QuantityQuarantined = 0 });
        await db.SaveChangesAsync();

        var query = new FormularyAvailabilityQuery("Ceftriaxone", null, null, null);
        var results = await service.CheckFormularyAvailabilityAsync(query);

        Assert.NotEmpty(results);
        var item = results.First(r => r.MedicineId == med1);
        Assert.Equal(120, item.TotalNetworkStock);
        Assert.True(item.IsInFormulary);
        Assert.NotEmpty(item.ApprovedEquivalents);
    }

    [Fact]
    public async Task SustainableRedistribution_CalculatesGlecEmissionsAndConsolidation()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var srcFac = Guid.NewGuid();
        var dstFac = Guid.NewGuid();
        var med = Guid.NewGuid();

        db.Facilities.Add(new Facility { Id = srcFac, Name = "Donor Regional Store", Code = "DRS-01" });
        db.Facilities.Add(new Facility { Id = dstFac, Name = "Recipient Clinic", Code = "RC-01" });
        db.Medicines.Add(new Medicine { Id = med, Name = "Salbutamol Inhaler 100mcg", Code = "MED-SAL-01" });
        db.MedicineBatches.Add(new MedicineBatch
        {
            Id = Guid.NewGuid(),
            FacilityId = srcFac,
            MedicineId = med,
            BatchNumber = "LOT-FEFO-001",
            QuantityOnHand = 600,
            IsQuarantined = false,
            ExpiryDateUtc = DateTime.UtcNow.AddMonths(8)
        });
        await db.SaveChangesAsync();

        var evalReq = new EvaluateSustainableRedistributionRequest(
            SourceFacilityId: srcFac,
            DestinationFacilityId: dstFac,
            MedicineId: med,
            RequestedQuantity: 200,
            RouteDistanceKm: 120.0m
        );

        var plan = await service.EvaluateSustainableRedistributionAsync(evalReq);
        Assert.True(plan.DirectRouteCo2eKg > 0);
        Assert.True(plan.ConsolidatedMilkRunCo2eKg < plan.DirectRouteCo2eKg);
        Assert.True(plan.NetEmissionsSavingsCo2eKg > 0);
        Assert.True(plan.IsDonorRetentionSafe);

        var transferId = await service.ExecuteSustainableTransferAsync(
            new ExecuteSustainableTransferRequest(plan.PlanId), Guid.NewGuid());
        Assert.NotEqual(Guid.Empty, transferId);
    }

    [Fact]
    public async Task RecommendationLifecycle_EnforcesRoleBoundaryAndTransitionsCleanly()
    {
        using var db = CreateInMemoryDb();
        var service = new SupplyIntelligenceWorkflowService(db, NullLogger<SupplyIntelligenceWorkflowService>.Instance);

        var entityId = Guid.NewGuid();
        var req = new LifecycleTransitionRequest(
            EntityId: entityId,
            EntityType: "TransferProposal",
            TargetState: WorkflowLifecycleState.Authorization,
            EvidenceHash: "SHA256:7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069",
            Justification: "Surplus redistribution validated against clinical buffer rules."
        );

        // StoreOfficer is not allowed to transition directly to Authorization
        var deniedRes = await service.TransitionLifecycleStateAsync(req, Guid.NewGuid(), "StoreOfficer");
        Assert.False(deniedRes.Success);

        // FacilityManager is authorized
        var approvedRes = await service.TransitionLifecycleStateAsync(req, Guid.NewGuid(), "FacilityManager");
        Assert.True(approvedRes.Success);
        Assert.Equal(WorkflowLifecycleState.Authorization, approvedRes.CurrentState);

        var auditCount = await db.SystemAuditLogs.CountAsync(a => a.ResourceId == entityId.ToString());
        Assert.Equal(1, auditCount);
    }

    [Fact]
    public async Task KpiService_ReturnsCompleteMetadataForSixWorkflowDomains()
    {
        using var db = CreateInMemoryDb();
        var kpiService = new SupplyKpiService(db);

        var summary = await kpiService.GetSupplyIntelligenceKpiSummaryAsync("CurrentQuarter");
        Assert.NotNull(summary);
        Assert.NotEmpty(summary.Metrics);
        Assert.Equal(10, summary.Metrics.Count);

        var recallTimeKpi = summary.Metrics.First(m => m.Key == "RECALL_CONTAINMENT_TIME_HOURS");
        Assert.Equal("HypothesisTargetPendingVerification", recallTimeKpi.TargetStatus);
        Assert.Equal(4.0m, recallTimeKpi.TargetValue);
        Assert.Contains("Regulatory Compliance", recallTimeKpi.Category);
        Assert.False(string.IsNullOrWhiteSpace(recallTimeKpi.LimitationsAndCaveats));

        var emissionsKpi = summary.Metrics.First(m => m.Key == "SUSTAINABLE_REDISTRIBUTION_CO2E_SAVINGS");
        Assert.Equal(28.0m, emissionsKpi.TargetValue);
        Assert.Contains("GLEC v3.0", emissionsKpi.Meaning);
    }
}
