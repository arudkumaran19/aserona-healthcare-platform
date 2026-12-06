using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.SupplyIntelligence.DTOs;
using Aserona.Api.Features.SupplyIntelligence.Services;
using Aserona.Api.Security;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/supply-intelligence")]
[Authorize]
public sealed class SupplyIntelligenceWorkflowController : ControllerBase
{
    private readonly ISupplyIntelligenceWorkflowService _workflowService;
    private readonly ISupplyKpiService _kpiService;
    private readonly CurrentUserService _currentUser;

    public SupplyIntelligenceWorkflowController(
        ISupplyIntelligenceWorkflowService workflowService,
        ISupplyKpiService kpiService,
        CurrentUserService currentUser)
    {
        _workflowService = workflowService;
        _kpiService = kpiService;
        _currentUser = currentUser;
    }

    private Guid CurrentUserId => _currentUser.UserId ?? Guid.Empty;
    private string CurrentRole => _currentUser.Roles.FirstOrDefault() ?? "OperationalStaff";

    // ---------------------------------------------------------------------------
    // Workflow A: Cold-Chain Incident Management
    // ---------------------------------------------------------------------------
    [HttpPost("workflows/cold-chain/telemetry")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ColdChainIncidentResponse>>> IngestColdChainTelemetry(
        [FromBody] ProcessColdChainTelemetryRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.ProcessColdChainTelemetryAsync(request, CurrentUserId, ct);
        return Ok(new ApiResponse<ColdChainIncidentResponse>(result));
    }

    [HttpPost("workflows/cold-chain/incidents/{incidentId:guid}/disposition")]
    [Authorize(Roles = "FacilityManager,Administrator,ChiefPharmacist")]
    public async Task<ActionResult<ApiResponse<ColdChainIncidentResponse>>> ResolveColdChainDisposition(
        Guid incidentId,
        [FromBody] ResolveColdChainDispositionRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.ResolveColdChainDispositionAsync(incidentId, request, CurrentUserId, CurrentRole, ct);
        return Ok(new ApiResponse<ColdChainIncidentResponse>(result));
    }

    // ---------------------------------------------------------------------------
    // Workflow B: Recall Containment
    // ---------------------------------------------------------------------------
    [HttpPost("workflows/recalls/assess")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<RecallImpactAssessmentResponse>>> AssessRecallImpact(
        [FromBody] IngestRecallNoticeRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.AssessRecallImpactAsync(request, ct);
        return Ok(new ApiResponse<RecallImpactAssessmentResponse>(result));
    }

    [HttpPost("workflows/recalls/contain")]
    [Authorize(Roles = "Administrator,FacilityManager,ChiefComplianceOfficer")]
    public async Task<ActionResult<ApiResponse<RecallContainmentResponse>>> ExecuteRecallContainment(
        [FromBody] ExecuteRecallContainmentRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.ExecuteRecallContainmentAsync(request, CurrentUserId, CurrentRole, ct);
        return Ok(new ApiResponse<RecallContainmentResponse>(result));
    }

    [HttpPost("workflows/recalls/{recallRecordId:guid}/acknowledge")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<bool>>> AcknowledgeRecall(
        Guid recallRecordId,
        [FromBody] AcknowledgeRecallRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.AcknowledgeRecallAsync(recallRecordId, request, CurrentUserId, CurrentRole, ct);
        return Ok(new ApiResponse<bool>(result));
    }

    // ---------------------------------------------------------------------------
    // Workflow C: Epidemic Surge Prepositioning
    // ---------------------------------------------------------------------------
    [HttpPost("workflows/surge/simulate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<SurgePrepositionPlanResponse>>> SimulateSurgePreposition(
        [FromBody] SimulateSurgePrepositionRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.SimulateSurgePrepositionAsync(request, ct);
        return Ok(new ApiResponse<SurgePrepositionPlanResponse>(result));
    }

    [HttpPost("workflows/surge/preposition/execute")]
    [Authorize(Roles = "FacilityManager,Administrator,NationalLogisticsCoordinator")]
    public async Task<ActionResult<ApiResponse<Guid>>> ExecuteSurgePreposition(
        [FromBody] ExecuteSurgePrepositionRequest request,
        CancellationToken ct)
    {
        var transferId = await _workflowService.ExecuteSurgePrepositionAsync(request, CurrentUserId, ct);
        return Ok(new ApiResponse<Guid>(transferId));
    }

    // ---------------------------------------------------------------------------
    // Workflow D: Supplier Risk & Dual Sourcing
    // ---------------------------------------------------------------------------
    [HttpPost("workflows/dual-sourcing/evaluate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<DualSourcingPlanResponse>>> EvaluateDualSourcing(
        [FromBody] EvaluateDualSourcingRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.EvaluateDualSourcingAsync(request, ct);
        return Ok(new ApiResponse<DualSourcingPlanResponse>(result));
    }

    [HttpPost("workflows/dual-sourcing/execute")]
    [Authorize(Roles = "Administrator,ProcurementManager,FacilityManager")]
    public async Task<ActionResult<ApiResponse<DualSourcingExecutionResponse>>> ExecuteDualSourcing(
        [FromBody] ExecuteDualSourcingRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.ExecuteDualSourcingAsync(request, CurrentUserId, ct);
        return Ok(new ApiResponse<DualSourcingExecutionResponse>(result));
    }

    // ---------------------------------------------------------------------------
    // Workflow E: Formulary Availability
    // ---------------------------------------------------------------------------
    [HttpGet("workflows/formulary/availability")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<List<FormularyItemDto>>>> CheckFormularyAvailability(
        [FromQuery] string? genericName,
        [FromQuery] string? atcCode,
        [FromQuery] Guid? medicineId,
        [FromQuery] Guid? facilityId,
        CancellationToken ct)
    {
        var query = new FormularyAvailabilityQuery(genericName, atcCode, medicineId, facilityId);
        var result = await _workflowService.CheckFormularyAvailabilityAsync(query, ct);
        return Ok(new ApiResponse<List<FormularyItemDto>>(result));
    }

    // ---------------------------------------------------------------------------
    // Workflow F: Sustainable Redistribution
    // ---------------------------------------------------------------------------
    [HttpPost("workflows/sustainable-redistribution/evaluate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<SustainableRedistributionPlanResponse>>> EvaluateSustainableRedistribution(
        [FromBody] EvaluateSustainableRedistributionRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.EvaluateSustainableRedistributionAsync(request, ct);
        return Ok(new ApiResponse<SustainableRedistributionPlanResponse>(result));
    }

    [HttpPost("workflows/sustainable-redistribution/execute")]
    [Authorize(Roles = "FacilityManager,Administrator")]
    public async Task<ActionResult<ApiResponse<Guid>>> ExecuteSustainableTransfer(
        [FromBody] ExecuteSustainableTransferRequest request,
        CancellationToken ct)
    {
        var transferId = await _workflowService.ExecuteSustainableTransferAsync(request, CurrentUserId, ct);
        return Ok(new ApiResponse<Guid>(transferId));
    }

    // ---------------------------------------------------------------------------
    // Recommendation-to-Execution Lifecycle State Machine
    // ---------------------------------------------------------------------------
    [HttpPost("lifecycle/transition")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<LifecycleTransitionResponse>>> TransitionLifecycle(
        [FromBody] LifecycleTransitionRequest request,
        CancellationToken ct)
    {
        var result = await _workflowService.TransitionLifecycleStateAsync(request, CurrentUserId, CurrentRole, ct);
        return Ok(new ApiResponse<LifecycleTransitionResponse>(result));
    }

    // ---------------------------------------------------------------------------
    // Business KPI Framework
    // ---------------------------------------------------------------------------
    [HttpGet("kpis")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<SupplyIntelligenceKpiSummaryResponse>>> GetSupplyIntelligenceKpis(
        [FromQuery] string period = "CurrentQuarter",
        CancellationToken ct = default)
    {
        var result = await _kpiService.GetSupplyIntelligenceKpiSummaryAsync(period, ct);
        return Ok(new ApiResponse<SupplyIntelligenceKpiSummaryResponse>(result));
    }
}

