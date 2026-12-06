using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.SupplyIntelligence.DTOs;

namespace Aserona.Api.Features.SupplyIntelligence.Services;

public interface ISupplyIntelligenceWorkflowService
{
    // Workflow A: Cold-Chain Incident Management
    Task<ColdChainIncidentResponse> ProcessColdChainTelemetryAsync(
        ProcessColdChainTelemetryRequest request,
        Guid? userId,
        CancellationToken ct = default);

    Task<ColdChainIncidentResponse> ResolveColdChainDispositionAsync(
        Guid incidentId,
        ResolveColdChainDispositionRequest request,
        Guid reviewerUserId,
        string reviewerRole,
        CancellationToken ct = default);

    // Workflow B: Recall Containment
    Task<RecallImpactAssessmentResponse> AssessRecallImpactAsync(
        IngestRecallNoticeRequest request,
        CancellationToken ct = default);

    Task<RecallContainmentResponse> ExecuteRecallContainmentAsync(
        ExecuteRecallContainmentRequest request,
        Guid authorizedByUserId,
        string authorizedByRole,
        CancellationToken ct = default);

    Task<bool> AcknowledgeRecallAsync(
        Guid recallRecordId,
        AcknowledgeRecallRequest request,
        Guid acknowledgedByUserId,
        string acknowledgedByUserRole,
        CancellationToken ct = default);

    // Workflow C: Epidemic Surge Prepositioning
    Task<SurgePrepositionPlanResponse> SimulateSurgePrepositionAsync(
        SimulateSurgePrepositionRequest request,
        CancellationToken ct = default);

    Task<Guid> ExecuteSurgePrepositionAsync(
        ExecuteSurgePrepositionRequest request,
        Guid authorizedByUserId,
        CancellationToken ct = default);

    // Workflow D: Supplier Risk & Dual Sourcing
    Task<DualSourcingPlanResponse> EvaluateDualSourcingAsync(
        EvaluateDualSourcingRequest request,
        CancellationToken ct = default);

    Task<DualSourcingExecutionResponse> ExecuteDualSourcingAsync(
        ExecuteDualSourcingRequest request,
        Guid firstApproverUserId,
        CancellationToken ct = default);

    // Workflow E: Formulary Availability
    Task<List<FormularyItemDto>> CheckFormularyAvailabilityAsync(
        FormularyAvailabilityQuery query,
        CancellationToken ct = default);

    // Workflow F: Sustainable Redistribution
    Task<SustainableRedistributionPlanResponse> EvaluateSustainableRedistributionAsync(
        EvaluateSustainableRedistributionRequest request,
        CancellationToken ct = default);

    Task<Guid> ExecuteSustainableTransferAsync(
        ExecuteSustainableTransferRequest request,
        Guid authorizedByUserId,
        CancellationToken ct = default);

    // Recommendation-to-Execution Lifecycle
    Task<LifecycleTransitionResponse> TransitionLifecycleStateAsync(
        LifecycleTransitionRequest request,
        Guid actorUserId,
        string actorRole,
        CancellationToken ct = default);
}

