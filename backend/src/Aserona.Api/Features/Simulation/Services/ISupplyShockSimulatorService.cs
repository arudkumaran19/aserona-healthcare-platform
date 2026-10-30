namespace Aserona.Api.Features.Simulation.Services;

using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Simulation.DTOs;

public interface ISupplyShockSimulatorService
{
    Task<SimulationRunResultDto> RunSimulationAsync(
        RunSimulationRequest request,
        string userId,
        CancellationToken cancellationToken = default);

    Task<List<SupplyShockScenarioDto>> GetScenariosAsync(CancellationToken cancellationToken = default);

    Task<SupplyShockScenarioDto> CreateScenarioAsync(
        CreateSupplyShockScenarioRequest request,
        string userId,
        CancellationToken cancellationToken = default);

    Task<List<SimulationRunResultDto>> GetRecentRunsAsync(CancellationToken cancellationToken = default);
}

