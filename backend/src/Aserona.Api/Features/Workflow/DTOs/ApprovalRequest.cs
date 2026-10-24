using System.ComponentModel.DataAnnotations;
using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Features.Workflow.DTOs;

public sealed class ApprovalRequest
{
    [Required]
    public ApprovalDecision Decision { get; set; } = ApprovalDecision.Approved;

    public string? Comments { get; set; }
}
