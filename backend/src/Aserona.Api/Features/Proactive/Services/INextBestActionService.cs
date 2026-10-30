namespace Aserona.Api.Features.Proactive.Services;

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Proactive.DTOs;

public interface INextBestActionService
{
    Task<List<NextBestActionDto>> GetNextBestActionsAsync(
        string userRole,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default);
}

