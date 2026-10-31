using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Aserona.Api.Common;
using Aserona.Api.Features.Compliance.Governance.DTOs;
using Aserona.Api.Features.Compliance.Governance.Services;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/compliance")]
[Authorize]
public sealed class ComplianceGovernanceController(
    ICompliancePolicyService compliancePolicyService) : ControllerBase
{
    private Guid? CurrentTenantId
    {
        get
        {
            var claim = User.FindFirst("tenant_id")?.Value;
            return Guid.TryParse(claim, out var id) ? id : null;
        }
    }

    /// <summary>
    /// Retrieves the effective compliance policy governing the current tenant and jurisdiction.
    /// </summary>
    [HttpGet("policies/effective")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<PolicyResponse>>> GetEffectivePolicy(
        [FromQuery] string? jurisdictionCode,
        CancellationToken ct)
    {
        var policy = await compliancePolicyService.GetEffectivePolicyAsync(jurisdictionCode, CurrentTenantId, ct);
        return Ok(new ApiResponse<PolicyResponse>(policy));
    }

    /// <summary>
    /// Creates or updates a jurisdiction/tenant compliance policy profile.
    /// Requires administrative authorization.
    /// </summary>
    [HttpPost("policies")]
    [Authorize(Policy = "RequireAdministrator")]
    public async Task<ActionResult<ApiResponse<PolicyResponse>>> CreateOrUpdatePolicy(
        [FromBody] CreatePolicyRequest request,
        CancellationToken ct)
    {
        var policy = await compliancePolicyService.CreateOrUpdatePolicyAsync(request, CurrentTenantId, ct);
        return Ok(new ApiResponse<PolicyResponse>(policy));
    }

    /// <summary>
    /// Deterministically evaluates an operational event against active compliance controls.
    /// </summary>
    [HttpPost("evaluate")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<ComplianceEvaluationResponse>>> EvaluateOperation(
        [FromBody] ComplianceEvaluationRequest request,
        CancellationToken ct)
    {
        var effectiveTenantId = request.TenantId ?? CurrentTenantId;
        var reqWithTenant = request with { TenantId = effectiveTenantId };
        var response = await compliancePolicyService.EvaluateOperationAsync(reqWithTenant, ct);
        return Ok(new ApiResponse<ComplianceEvaluationResponse>(response));
    }

    /// <summary>
    /// Generates a technical readiness evaluation against the US Drug Supply Chain Security Act (DSCSA).
    /// Note: This is an interoperability readiness assessment, not a legal regulatory certification.
    /// </summary>
    [HttpGet("assessments/dscsa")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<RegulatoryReadinessReport>>> GetDscsaAssessment(CancellationToken ct)
    {
        var assessment = await compliancePolicyService.GetDscsaReadinessAssessmentAsync(CurrentTenantId, ct);
        return Ok(new ApiResponse<RegulatoryReadinessReport>(assessment));
    }

    /// <summary>
    /// Generates a technical readiness evaluation against FDA 21 CFR Part 11 requirements.
    /// Note: This is a software capability assessment, not an autonomous certification.
    /// </summary>
    [HttpGet("assessments/part11")]
    [Authorize(Policy = "FacilityInventoryAccess")]
    public async Task<ActionResult<ApiResponse<RegulatoryReadinessReport>>> GetPart11Assessment(CancellationToken ct)
    {
        var assessment = await compliancePolicyService.GetPart11ReadinessAssessmentAsync(CurrentTenantId, ct);
        return Ok(new ApiResponse<RegulatoryReadinessReport>(assessment));
    }
}

