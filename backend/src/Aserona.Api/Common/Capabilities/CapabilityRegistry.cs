namespace Aserona.Api.Common.Capabilities;

using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;

public sealed class CapabilityRegistry : ICapabilityRegistry
{
    private readonly ConcurrentDictionary<string, CapabilityDefinition> _capabilities = new(StringComparer.OrdinalIgnoreCase);

    public CapabilityRegistry()
    {
        RegisterAuditedCapabilities();
    }

    public void Register(CapabilityDefinition capability)
    {
        ArgumentNullException.ThrowIfNull(capability);
        if (string.IsNullOrWhiteSpace(capability.Id))
        {
            throw new ArgumentException("Capability identifier cannot be empty.", nameof(capability));
        }

        if (!_capabilities.TryAdd(capability.Id, capability))
        {
            throw new InvalidOperationException($"Duplicate capability identifier: '{capability.Id}' is already registered.");
        }
    }

    public CapabilityDefinition Get(string capabilityId)
    {
        if (string.IsNullOrWhiteSpace(capabilityId) || !_capabilities.TryGetValue(capabilityId, out var cap))
        {
            throw new KeyNotFoundException($"Capability '{capabilityId}' is not registered with the orchestrator.");
        }

        return cap;
    }

    public bool Has(string capabilityId)
    {
        return !string.IsNullOrWhiteSpace(capabilityId) && _capabilities.ContainsKey(capabilityId);
    }

    public bool IsOperational(string capabilityId)
    {
        return Has(capabilityId) && _capabilities[capabilityId].IsOperational;
    }

    public IReadOnlyList<CapabilityDefinition> ListAll()
    {
        return _capabilities.Values.ToList();
    }

    public IReadOnlyList<CapabilityDefinition> ListOperational()
    {
        return _capabilities.Values.Where(c => c.IsOperational).ToList();
    }

    public IReadOnlyList<CapabilityDefinition> ListByIntent(string intent)
    {
        if (string.IsNullOrWhiteSpace(intent)) return Array.Empty<CapabilityDefinition>();

        return _capabilities.Values
            .Where(c => c.IsOperational && c.SupportedIntents.Any(si => string.Equals(si, intent, StringComparison.OrdinalIgnoreCase)))
            .ToList();
    }

    public CapabilityDefinition ValidateExecution(string capabilityId, bool isWriteOperation = false)
    {
        var cap = Get(capabilityId);

        if (!cap.IsOperational)
        {
            throw new InvalidOperationException($"Capability '{cap.Id}' cannot be executed because its status is '{cap.Status}'.");
        }

        if (isWriteOperation && cap.Classification == CapabilityClassification.ReadOnly)
        {
            throw new InvalidOperationException($"Read-only capability boundary breach: '{cap.Id}' cannot perform state-changing operations.");
        }

        return cap;
    }

    private void RegisterAuditedCapabilities()
    {
        // 1. Inventory & Stock Queries
        Register(new CapabilityDefinition(
            Id: "inventory.stock_query",
            Name: "Inventory & Stock Query",
            Description: "Query current stock balances, batch lots, and usable reserves across facilities.",
            Owner: "InventoryAgent",
            SupportedIntents: new[] { "InventoryAudit", "CatalogueQuery" },
            RequiredFields: new[] { "facility_id" },
            RequiredPermissions: new[] { "StoreOfficer", "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/InventoryController" },
            TimeoutSeconds: 15.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 2. Demand & Shortage Analysis
        Register(new CapabilityDefinition(
            Id: "demand.shortage_analysis",
            Name: "Demand & Shortage Analysis",
            Description: "Calculate consumption velocity, forecast horizon deficits, and estimate stockout dates.",
            Owner: "DemandShortageAgent",
            SupportedIntents: new[] { "DemandForecast", "ShortageAnalysis", "ShortageResolution" },
            RequiredFields: new[] { "facility_id", "medicine_id" },
            RequiredPermissions: new[] { "StoreOfficer", "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.ModerateAnalytical,
            Dependencies: new[] { "Aserona.Api/DemandController" },
            TimeoutSeconds: 30.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 3. Redistribution Planning
        Register(new CapabilityDefinition(
            Id: "redistribution.planning",
            Name: "Inter-Facility Redistribution Planning",
            Description: "Identify candidate donor facilities with surplus stock and propose optimal redistribution transfers.",
            Owner: "RedistributionAgent",
            SupportedIntents: new[] { "StockRedistribution", "ShortageResolution" },
            RequiredFields: new[] { "destination_facility_id", "medicine_id", "requested_quantity" },
            RequiredPermissions: new[] { "FacilityManager", "Admin" },
            Classification: CapabilityClassification.StateChanging,
            RiskTier: CapabilityRiskTier.HighTransferProposal,
            Dependencies: new[] { "Aserona.Api/CandidateFacilityService", "Aserona.Api/RoutingService" },
            TimeoutSeconds: 45.0,
            MaxRetries: 1,
            RequiresApproval: true,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 4. Procurement & Policy Validation
        Register(new CapabilityDefinition(
            Id: "procurement.policy_validation",
            Name: "Procurement & Policy Validation",
            Description: "Validate proposed purchase orders and stock transfers against facility budgets, quotas, and emergency policies.",
            Owner: "ProcurementValidationAgent",
            SupportedIntents: new[] { "AutonomousProcurement", "ShortageResolution" },
            RequiredFields: new[] { "medicine_id", "quantity" },
            RequiredPermissions: new[] { "SupplierOfficer", "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.ModerateAnalytical,
            Dependencies: new[] { "Aserona.Api/ValidationController" },
            TimeoutSeconds: 20.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 5. Expiry & Waste Prevention
        Register(new CapabilityDefinition(
            Id: "inventory.expiry_prevention",
            Name: "Expiry & Waste Prevention",
            Description: "Monitor batch shelf-life horizons, enforce FEFO distribution ranking, and alert on at-risk stock.",
            Owner: "InventoryAgent",
            SupportedIntents: new[] { "ExpiryAudit", "InventoryAudit" },
            RequiredFields: new[] { "facility_id" },
            RequiredPermissions: new[] { "StoreOfficer", "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/MedicineBatchesController" },
            TimeoutSeconds: 20.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 6. Supplier Risk & Performance (Completed in Phase 4)
        Register(new CapabilityDefinition(
            Id: "procurement.supplier_risk",
            Name: "Supplier Risk & Performance Analysis",
            Description: "Compute historical supplier on-time delivery rates, lead-time variance, fulfillment completeness, and vendor risk tier.",
            Owner: "ProcurementService",
            SupportedIntents: new[] { "AutonomousProcurement" },
            RequiredFields: new[] { "supplier_id" },
            RequiredPermissions: new[] { "SupplierOfficer", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.ModerateAnalytical,
            Dependencies: new[] { "Aserona.Api/SupplierController" },
            TimeoutSeconds: 25.0,
            MaxRetries: 1,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 7. Logistics & Route Optimization (Completed in Phase 4)
        Register(new CapabilityDefinition(
            Id: "logistics.route_optimization",
            Name: "Multi-Stop Logistics & Route Optimization",
            Description: "Multi-stop vehicle routing, waypoint sequencing, distance calculation, and feasibility validation for inter-facility redistribution.",
            Owner: "RoutingService",
            SupportedIntents: new[] { "StockRedistribution" },
            RequiredFields: new[] { "origin_coordinates", "destination_coordinates" },
            RequiredPermissions: new[] { "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.ModerateAnalytical,
            Dependencies: new[] { "OpenRouteService", "HaversineRoadRouting" },
            TimeoutSeconds: 30.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 8. Supply Chain Intelligence
        Register(new CapabilityDefinition(
            Id: "intelligence.forecast_calibration",
            Name: "Supply Chain Forecast Calibration",
            Description: "Automated Brier score calibration comparing stockout forecasts against actual consumption to derive agent reliability R_agent.",
            Owner: "ForecastCalibrationService",
            SupportedIntents: new[] { "DemandForecast" },
            RequiredFields: new[] { "facility_id", "medicine_id" },
            RequiredPermissions: new[] { "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/ForecastCalibrationService" },
            TimeoutSeconds: 20.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 9. Security & Audit Monitoring
        Register(new CapabilityDefinition(
            Id: "security.audit_monitoring",
            Name: "Security & Audit Trail Monitoring",
            Description: "Immutable audit logging of clinical movements, dual-signature segregation of duties, and security screening.",
            Owner: "AuditService",
            SupportedIntents: new[] { "AuditTrailQuery" },
            RequiredFields: new[] { "resource_type" },
            RequiredPermissions: new[] { "Admin", "FacilityManager" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/AuditService" },
            TimeoutSeconds: 15.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 10. Delivery Tracking
        Register(new CapabilityDefinition(
            Id: "delivery.tracking",
            Name: "Real-time Delivery Tracking",
            Description: "Live GPS coordinates streaming, route waypoint tracking, and 14-stage transfer state machine management.",
            Owner: "TransferService",
            SupportedIntents: new[] { "DeliveryTracking" },
            RequiredFields: new[] { "transfer_id" },
            RequiredPermissions: new[] { "StoreOfficer", "FacilityManager", "FieldOfficer", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/TransferHub" },
            TimeoutSeconds: 15.0,
            MaxRetries: 2,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 11. Natural Language Querying
        Register(new CapabilityDefinition(
            Id: "nlp.coordinator_query",
            Name: "Conversational Coordinator Querying",
            Description: "Natural-language intent classification, context extraction, and specialist routing.",
            Owner: "CoordinatorAgent",
            SupportedIntents: new[] { "InventoryAudit", "ShortageResolution", "CatalogueQuery", "DemandForecast" },
            RequiredFields: new[] { "message" },
            RequiredPermissions: new[] { "StoreOfficer", "FacilityManager", "SupplierOfficer", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "LLMProvider" },
            TimeoutSeconds: 30.0,
            MaxRetries: 1,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));

        // 12. Reporting & Insights (Partially Implemented in Phase 1)
        Register(new CapabilityDefinition(
            Id: "reporting.insights",
            Name: "Executive Reporting & Export Engine",
            Description: "Tabular report generation (CSV, PDF) and scheduled periodic supply digests.",
            Owner: "ReportingService",
            SupportedIntents: new[] { "ReportGeneration" },
            RequiredFields: new[] { "report_type" },
            RequiredPermissions: new[] { "FacilityManager", "Admin" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "Aserona.Api/ReportsController" },
            TimeoutSeconds: 60.0,
            MaxRetries: 1,
            Status: CapabilityStatus.PartiallyImplemented,
            Version: "0.5.0"));

        // 13. Adaptive Boundary Handling
        Register(new CapabilityDefinition(
            Id: "safety.boundary_handling",
            Name: "Adaptive Boundary & Non-Clinical Refusal Gate",
            Description: "Fail-closed enforcement preventing clinical prescribing/diagnosing and prompt injection attacks.",
            Owner: "InputGuard",
            SupportedIntents: new[] { "All" },
            RequiredFields: new[] { "user_prompt" },
            RequiredPermissions: new[] { "Public" },
            Classification: CapabilityClassification.ReadOnly,
            RiskTier: CapabilityRiskTier.LowReadOnly,
            Dependencies: new[] { "InputGuard" },
            TimeoutSeconds: 5.0,
            MaxRetries: 0,
            Status: CapabilityStatus.Operational,
            Version: "1.0.0"));
    }
}
