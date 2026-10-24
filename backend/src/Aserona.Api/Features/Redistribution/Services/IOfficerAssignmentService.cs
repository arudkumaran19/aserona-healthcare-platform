using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Features.Redistribution.DTOs;

namespace Aserona.Api.Features.Redistribution.Services;

public interface IOfficerAssignmentService
{
    Task<ApiResponse<TransferResponse>> AssignOfficerAsync(Guid transferId, Guid? preferredOfficerId = null, CancellationToken ct = default);
}
