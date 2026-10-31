using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Compliance.Governance.DTOs;

namespace Aserona.Api.Features.Compliance.Governance.Services;

public interface ICompliancePolicyService
{
    Task<PolicyResponse> GetEffectivePolicyAsync(string? jurisdictionCode, Guid? tenantId, CancellationToken ct = default);
    Task<PolicyResponse> CreateOrUpdatePolicyAsync(CreatePolicyRequest request, Guid? tenantId, CancellationToken ct = default);
    Task<ComplianceEvaluationResponse> EvaluateOperationAsync(ComplianceEvaluationRequest request, CancellationToken ct = default);
    Task<RegulatoryReadinessReport> GetDscsaReadinessAssessmentAsync(Guid? tenantId, CancellationToken ct = default);
    Task<RegulatoryReadinessReport> GetPart11ReadinessAssessmentAsync(Guid? tenantId, CancellationToken ct = default);
}

