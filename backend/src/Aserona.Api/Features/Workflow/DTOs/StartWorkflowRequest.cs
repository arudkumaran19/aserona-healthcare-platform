using System.ComponentModel.DataAnnotations;

namespace Aserona.Api.Features.Workflow.DTOs;

/// <summary>Phase 02 Stage E – active screen context forwarded from the React frontend.</summary>
public sealed class ViewportContextDto
{
    public string CurrentRoute { get; set; } = string.Empty;
    public string PageCategory { get; set; } = string.Empty;
    public string? FocusedEntityId { get; set; }
    public string? FocusedEntityName { get; set; }
    public string? FocusedEntityType { get; set; }
    public string? SelectedFacilityId { get; set; }
    public string? SelectedFacilityName { get; set; }
}

public sealed class StartWorkflowRequest
{
    [Required]
    public string Objective { get; set; } = string.Empty;

    public string WorkflowType { get; set; } = string.Empty;

    public Guid? FacilityId { get; set; }

    public Guid? MedicineId { get; set; }

    public Dictionary<string, object>? Parameters { get; set; }

    /// <summary>Frontend chat session ID – used to group workflow runs by conversation.</summary>
    public string? SessionId { get; set; }

    /// <summary>Frontend message ID that triggered this workflow – links the workflow to a specific chat turn.</summary>
    public string? MessageId { get; set; }

    /// <summary>Correlation / Request identifier.</summary>
    public string? RequestId { get; set; }

    /// <summary>Locale preference, default en-US.</summary>
    public string Locale { get; set; } = "en-US";

    /// <summary>Phase 02 Stage E – active screen context forwarded to the agent coordinator.</summary>
    public ViewportContextDto? ViewportContext { get; set; }


    // Compatibility fields for redistribution TransferService
    public Guid? TransferRequestId { get; set; }
    public Guid? DestinationFacilityId { get => FacilityId; set => FacilityId = value; }
    public int? ShortageQuantity { get; set; }
    public Guid? InitiatorUserId { get; set; }
    public string? AdditionalContext { get; set; }
}
