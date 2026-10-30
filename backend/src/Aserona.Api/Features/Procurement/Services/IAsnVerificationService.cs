using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Procurement.DTOs;

namespace Aserona.Api.Features.Procurement.Services;

public interface IAsnVerificationService
{
    Task<AsnVerificationResultDto> VerifyAsnShipmentAsync(
        string trackingNumber,
        IReadOnlyList<ScannedAsnItemDto>? scannedItems = null,
        CancellationToken cancellationToken = default);

    Task<ConfirmAsnReceiptResponse> ConfirmPhysicalReceivingAsync(
        ConfirmAsnReceiptRequest request,
        Guid receivingUserId,
        string role,
        CancellationToken cancellationToken = default);
}

