using System;
using System.ComponentModel.DataAnnotations;
using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Features.Redistribution.DTOs;

public class UpdateTransferRequest
{
    [Range(1, int.MaxValue)]
    public int? Quantity { get; set; }

    public TransferPriority? Priority { get; set; }

    public string? Notes { get; set; }
}
