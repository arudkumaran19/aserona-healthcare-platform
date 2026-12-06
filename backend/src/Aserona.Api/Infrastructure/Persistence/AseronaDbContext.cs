using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.Workflow.Models;
using Aserona.Api.Features.Traceability.Models;
using Aserona.Api.Features.Traceability.Epcis.Models;
using Aserona.Api.Features.Compliance.Audit;
using Aserona.Api.Features.Compliance.DualApproval;
using Aserona.Api.Features.Interoperability.Edi.Models;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using TransferRequest = Aserona.Api.Features.Redistribution.Models.TransferRequest;
using TransferStatusHistory = Aserona.Api.Features.Redistribution.Models.TransferStatusHistory;

using Aserona.Api.Security;
using Aserona.Api.Features.SupplyIntelligence.Models;

namespace Aserona.Api.Infrastructure.Persistence;

/// <summary>
/// Authoritative unified Entity Framework Core database context for the Aserona Healthcare Platform.
/// Consolidates all domain verticals: Identity, Inventory, Demand Forecasting, Procurement, Redistribution, and AI Agent Workflows.
/// </summary>
public class AseronaDbContext
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>
{
    private readonly ITenantContext? _tenantContext;

    public AseronaDbContext(
        DbContextOptions<AseronaDbContext> options,
        ITenantContext? tenantContext = null)
        : base(options)
    {
        _tenantContext = tenantContext;
    }

    public Guid? CurrentSupplierId => _tenantContext?.SupplierId;
    public Guid? CurrentFacilityId => _tenantContext?.FacilityId;
    public bool IsSupplierTenant => _tenantContext != null && _tenantContext.IsAuthenticated && _tenantContext.TenantType == TenantType.Supplier && !_tenantContext.IsGlobalScope;
    public bool IsHospitalTenant => _tenantContext != null && _tenantContext.IsAuthenticated && _tenantContext.TenantType == TenantType.Hospital && !_tenantContext.IsGlobalScope;

    // Identity & Access
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<UserFacility> UserFacilities => Set<UserFacility>();

    // Core Logistics & Inventory
    public DbSet<Facility> Facilities => Set<Facility>();
    public DbSet<Medicine> Medicines => Set<Medicine>();
    public DbSet<MedicineBatch> MedicineBatches => Set<MedicineBatch>();
    public DbSet<InventoryBalance> InventoryBalances => Set<InventoryBalance>();
    public DbSet<StockTransaction> StockTransactions => Set<StockTransaction>();
    public DbSet<FacilityInventory> FacilityInventories => Set<FacilityInventory>();

    // Cold-Chain Monitoring & Quarantine (Phase 04)
    public DbSet<ColdChainObservation> ColdChainObservations => Set<ColdChainObservation>();
    public DbSet<QuarantineRecord> QuarantineRecords => Set<QuarantineRecord>();

    // Procurement
    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<PurchaseOrder> PurchaseOrders => Set<PurchaseOrder>();
    public DbSet<PurchaseOrderItem> PurchaseOrderItems => Set<PurchaseOrderItem>();
    public DbSet<Delivery> Deliveries => Set<Delivery>();
    public DbSet<ReplenishmentRequest> ReplenishmentRequests => Set<ReplenishmentRequest>();

    // Demand & Shortage Forecasting
    public DbSet<ConsumptionRecord> ConsumptionRecords => Set<ConsumptionRecord>();
    public DbSet<DemandForecast> DemandForecasts => Set<DemandForecast>();
    public DbSet<ReorderRule> ReorderRules => Set<ReorderRule>();
    public DbSet<ShortageAlert> ShortageAlerts => Set<ShortageAlert>();
    public DbSet<ShortageStatusHistory> ShortageStatusHistories => Set<ShortageStatusHistory>();

    // Redistribution & Live Transfers
    public DbSet<TransferRequest> TransferRequests => Set<TransferRequest>();
    public DbSet<TransferItem> TransferItems => Set<TransferItem>();
    public DbSet<TransferStatusHistory> TransferStatusHistory => Set<TransferStatusHistory>();
    public DbSet<TransferStatusHistory> TransferStatusHistories => Set<TransferStatusHistory>();
    public DbSet<TransferNotification> TransferNotifications => Set<TransferNotification>();

    // Agentic AI & Governance Workflows
    public DbSet<WorkflowRun> WorkflowRuns => Set<WorkflowRun>();
    public DbSet<WorkflowPlanStep> WorkflowPlanSteps => Set<WorkflowPlanStep>();
    public DbSet<AgentExecution> AgentExecutions => Set<AgentExecution>();
    public DbSet<ToolExecution> ToolExecutions => Set<ToolExecution>();
    public DbSet<ValidationResult> ValidationResults => Set<ValidationResult>();
    public DbSet<Approval> Approvals => Set<Approval>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<SystemAuditLog> SystemAuditLogs => Set<SystemAuditLog>();
    public DbSet<AppNotification> AppNotifications => Set<AppNotification>();

    // Phase 05: Proactive Intelligence, Supply-Shock Simulation & National Exchange
    public DbSet<OperationalRisk> OperationalRisks => Set<OperationalRisk>();
    public DbSet<ProactiveRecommendation> ProactiveRecommendations => Set<ProactiveRecommendation>();
    public DbSet<SupplyShockScenario> SupplyShockScenarios => Set<SupplyShockScenario>();
    public DbSet<SimulationRun> SimulationRuns => Set<SimulationRun>();
    public DbSet<OrganisationSharingPolicy> OrganisationSharingPolicies => Set<OrganisationSharingPolicy>();
    public DbSet<OrganisationSharingAgreement> OrganisationSharingAgreements => Set<OrganisationSharingAgreement>();
    public DbSet<ExchangeSurplusOffer> ExchangeSurplusOffers => Set<ExchangeSurplusOffer>();

    // Phase 09: Healthcare Traceability & Serialization
    public DbSet<TradeItem> TradeItems => Set<TradeItem>();
    public DbSet<SerializedProduct> SerializedProducts => Set<SerializedProduct>();
    public DbSet<LogisticsUnit> LogisticsUnits => Set<LogisticsUnit>();
    public DbSet<EpcisEvent> EpcisEvents => Set<EpcisEvent>();
    public DbSet<AuditHashEntry> AuditHashEntries => Set<AuditHashEntry>();
    public DbSet<DualApprovalPolicy> DualApprovalPolicies => Set<DualApprovalPolicy>();
    public DbSet<DualApprovalRequest> DualApprovalRequests => Set<DualApprovalRequest>();
    public DbSet<EdiPartner> EdiPartners => Set<EdiPartner>();
    public DbSet<EdiTransaction> EdiTransactions => Set<EdiTransaction>();
    public DbSet<Aserona.Api.Features.Compliance.Governance.Models.CompliancePolicy> CompliancePolicies => Set<Aserona.Api.Features.Compliance.Governance.Models.CompliancePolicy>();

    // Enterprise Identity, SSO, MFA & Sessions
    public DbSet<Aserona.Api.Features.Auth.Models.IdentityProviderConfig> IdentityProviderConfigs => Set<Aserona.Api.Features.Auth.Models.IdentityProviderConfig>();
    public DbSet<Aserona.Api.Features.Auth.Models.UserSession> UserSessions => Set<Aserona.Api.Features.Auth.Models.UserSession>();
    public DbSet<Aserona.Api.Features.Auth.Models.UserMfaFactor> UserMfaFactors => Set<Aserona.Api.Features.Auth.Models.UserMfaFactor>();
    public DbSet<Aserona.Api.Features.Auth.Models.ExternalIdentityLink> ExternalIdentityLinks => Set<Aserona.Api.Features.Auth.Models.ExternalIdentityLink>();

    // Package 09: Enterprise Supply Intelligence Business Workflows
    public DbSet<ColdChainIncident> ColdChainIncidents => Set<ColdChainIncident>();
    public DbSet<RecallContainmentRecord> RecallContainmentRecords => Set<RecallContainmentRecord>();
    public DbSet<RecallFacilityAcknowledgement> RecallFacilityAcknowledgements => Set<RecallFacilityAcknowledgement>();
    public DbSet<SurgePrepositionPlan> SurgePrepositionPlans => Set<SurgePrepositionPlan>();
    public DbSet<DualSourcingPlan> DualSourcingPlans => Set<DualSourcingPlan>();
    public DbSet<SustainableRedistributionPlan> SustainableRedistributionPlans => Set<SustainableRedistributionPlan>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(AseronaDbContext).Assembly);

        builder.Entity<ApplicationUser>(entity =>
        {
            entity.ToTable("AspNetUsers", t =>
            {
                t.HasCheckConstraint("CK_User_TenantExclusivity",
                    "(\"TenantType\" = 0 AND \"SupplierId\" IS NULL) OR (\"TenantType\" = 1 AND \"SupplierId\" IS NOT NULL AND \"FacilityId\" IS NULL) OR (\"TenantType\" NOT IN (0, 1))");
            });

            entity.HasOne(x => x.Facility)
                .WithMany()
                .HasForeignKey(x => x.FacilityId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(x => x.Supplier)
                .WithMany()
                .HasForeignKey(x => x.SupplierId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(x => new { x.TenantType, x.FacilityId });
            entity.HasIndex(x => new { x.TenantType, x.SupplierId });
        });

        builder.Entity<PurchaseOrder>(entity =>
        {
            entity.HasQueryFilter(po =>
                (!IsSupplierTenant || (CurrentSupplierId != null && po.SupplierId == CurrentSupplierId)) &&
                (!IsHospitalTenant || CurrentFacilityId == null || po.FacilityId == CurrentFacilityId));
        });

        builder.Entity<InventoryBalance>(entity =>
        {
            entity.HasQueryFilter(ib => !IsSupplierTenant);
        });

        builder.Entity<Medicine>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.Code).IsUnique();
            entity.Property(x => x.Code).HasMaxLength(64).IsRequired();
            entity.Property(x => x.Name).HasMaxLength(200).IsRequired();
        });

        builder.Entity<MedicineBatch>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.MedicineId, x.FacilityId, x.BatchNumber }).IsUnique();
            entity.Property(x => x.BatchNumber).HasMaxLength(100).IsRequired();

            entity.HasOne(x => x.Medicine)
                .WithMany(x => x.Batches)
                .HasForeignKey(x => x.MedicineId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(x => x.Facility)
                .WithMany()
                .HasForeignKey(x => x.FacilityId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<InventoryBalance>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => new { x.MedicineId, x.FacilityId }).IsUnique();
            entity.Property(x => x.UpdatedAtUtc).IsConcurrencyToken();

            entity.HasOne(x => x.Medicine)
                .WithMany(x => x.InventoryBalances)
                .HasForeignKey(x => x.MedicineId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(x => x.Facility)
                .WithMany()
                .HasForeignKey(x => x.FacilityId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<StockTransaction>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Reason)
                .HasMaxLength(500)
                .IsRequired();

            entity.HasOne(x => x.MedicineBatch)
                .WithMany(x => x.StockTransactions)
                .HasForeignKey(x => x.MedicineBatchId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        builder.Entity<ReplenishmentRequest>(entity =>
        {
            entity.ToTable("replenishment_requests");
            entity.HasKey(x => x.Id);
        });

        builder.Entity<Delivery>(entity =>
        {
            entity.ToTable("Deliveries", t =>
            {
                t.HasCheckConstraint("CK_Deliveries_ValidSource",
                    "(\"PurchaseOrderId\" IS NOT NULL AND \"TransferRequestId\" IS NULL AND \"SourceType\" = 1) OR (\"TransferRequestId\" IS NOT NULL AND \"PurchaseOrderId\" IS NULL AND \"SourceType\" = 2)");
            });
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Status)
                .HasConversion<string>();

            entity.HasOne(x => x.PurchaseOrder)
                .WithMany(x => x.Deliveries)
                .HasForeignKey(x => x.PurchaseOrderId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(x => x.TransferRequest)
                .WithMany()
                .HasForeignKey(x => x.TransferRequestId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(x => x.OriginFacility)
                .WithMany()
                .HasForeignKey(x => x.OriginFacilityId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(x => x.DestinationFacility)
                .WithMany()
                .HasForeignKey(x => x.DestinationFacilityId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(x => x.PurchaseOrderId);
            entity.HasIndex(x => x.TransferRequestId);
            entity.HasIndex(x => x.TrackingNumber);
            entity.HasIndex(x => x.Status);
        });

        builder.Entity<SystemAuditLog>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.Timestamp);
            entity.HasIndex(x => x.Action);
            entity.HasIndex(x => x.ResourceType);
            entity.HasIndex(x => x.ActorEmail);
            entity.HasIndex(x => x.CorrelationId);
            entity.Property(x => x.Action).HasMaxLength(128).IsRequired();
            entity.Property(x => x.ResourceType).HasMaxLength(128).IsRequired();
            entity.Property(x => x.Outcome).HasMaxLength(32).IsRequired();
        });

        builder.Entity<ShortageStatusHistory>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.ShortageAlertId);
            entity.HasIndex(x => x.ChangedAt);
            entity.Property(x => x.FromStatus).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ToStatus).HasMaxLength(64).IsRequired();
            entity.Property(x => x.ChangedBy).HasMaxLength(256).IsRequired();
        });

        builder.Entity<AppNotification>(entity =>
        {
            entity.HasKey(x => x.Id);
            entity.HasIndex(x => x.UserId);
            entity.HasIndex(x => x.FacilityId);
            entity.HasIndex(x => x.Role);
            entity.HasIndex(x => x.IsRead);
            entity.HasIndex(x => x.CreatedAtUtc);
            entity.HasIndex(x => x.ShortageAlertId);
            entity.Property(x => x.Title).HasMaxLength(200).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(1000).IsRequired();
            entity.Property(x => x.Severity).HasMaxLength(50).IsRequired();
            entity.Property(x => x.LinkUrl).HasMaxLength(500);
        });

        // FacilityInventory configuration (from legacy redistribution support)
        builder.Entity<FacilityInventory>(entity =>
        {
            entity.ToTable("facility_inventories");
            entity.HasKey(e => e.Id);

            entity.HasOne(e => e.Facility)
                .WithMany(f => f.Inventories)
                .HasForeignKey(e => e.FacilityId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Medicine)
                .WithMany()
                .HasForeignKey(e => e.MedicineId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.Property(e => e.BatchNumber).HasMaxLength(100);
            entity.HasIndex(e => new { e.FacilityId, e.MedicineId });
        });

        // TransferItem configuration
        builder.Entity<TransferItem>(entity =>
        {
            entity.ToTable("transfer_items");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.MedicineName).IsRequired().HasMaxLength(200);
            entity.Property(e => e.UnitOfMeasure).IsRequired().HasMaxLength(50);
            entity.Property(e => e.BatchNumber).HasMaxLength(100);

            entity.HasOne(e => e.TransferRequest)
                .WithMany(t => t.Items)
                .HasForeignKey(e => e.TransferRequestId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.Ignore(e => e.Medicine);

            entity.HasIndex(e => e.TransferRequestId);
            entity.HasIndex(e => e.MedicineId);
        });

        // TransferNotification configuration
        builder.Entity<TransferNotification>(entity =>
        {
            entity.ToTable("transfer_notifications");
            entity.HasKey(e => e.Id);

            entity.Property(e => e.Audience).IsRequired().HasMaxLength(50);
            entity.Property(e => e.Title).IsRequired().HasMaxLength(200);
            entity.Property(e => e.Message).IsRequired().HasMaxLength(1000);
            entity.Property(e => e.IsRead).HasDefaultValue(false);
            entity.Property(e => e.CreatedAt);

            entity.HasOne(e => e.TransferRequest)
                .WithMany()
                .HasForeignKey(e => e.TransferId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(e => e.TransferId);
            entity.HasIndex(e => e.Audience);
            entity.HasIndex(e => e.RecipientUserId);
            entity.HasIndex(e => e.IsRead);
            entity.HasIndex(e => e.CreatedAt);
        });

        // Agent Execution & Workflow details
        builder.Entity<AgentExecution>(entity =>
        {
            entity.ToTable("agent_executions");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.AgentName).IsRequired().HasMaxLength(100);
        });

        builder.Entity<ToolExecution>(entity =>
        {
            entity.ToTable("tool_executions");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.ToolName).IsRequired().HasMaxLength(100);
        });

        builder.Entity<ValidationResult>(entity =>
        {
            entity.ToTable("validation_results");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.PolicyName).HasMaxLength(200);
        });
    }
}
