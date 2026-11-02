using System;
using System.Threading.Tasks;
using Aserona.Api.Controllers;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Workflow.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Aserona.UnitTests;

public sealed class TelemetryMetricsControllerTests
{
    private static AseronaDbContext CreateInMemoryDb()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options);
    }

    [Fact]
    public async Task GetPrometheusMetrics_ReturnsFormattedPrometheusText()
    {
        using var db = CreateInMemoryDb();
        var controller = new TelemetryMetricsController(db);

        // Add a test workflow run and replenishment request
        db.WorkflowRuns.Add(new WorkflowRun
        {
            Id = Guid.NewGuid(),
            WorkflowType = "DynamicParetoAllocation",
            Status = WorkflowStatus.Running,
            CreatedAt = DateTime.UtcNow
        });
        db.ReplenishmentRequests.Add(new ReplenishmentRequest
        {
            Id = Guid.NewGuid(),
            RequestedQuantity = 500,
            Status = "PendingPO"
        });
        await db.SaveChangesAsync();

        var result = await controller.GetPrometheusMetrics();

        var contentResult = Assert.IsType<ContentResult>(result);
        Assert.Equal("text/plain; version=0.0.4; charset=utf-8", contentResult.ContentType);
        Assert.Contains("process_uptime_seconds", contentResult.Content);
        Assert.Contains("process_working_set_bytes", contentResult.Content);
        Assert.Contains("dotnet_total_memory_bytes", contentResult.Content);
        Assert.Contains("aserona_database_can_connect 1", contentResult.Content);
        Assert.Contains("aserona_active_workflows_total 1", contentResult.Content);
        Assert.Contains("aserona_pending_replenishments_total 1", contentResult.Content);
    }

    [Fact]
    public async Task GetTelemetryJson_ReturnsJsonDiagnostics()
    {
        using var db = CreateInMemoryDb();
        var controller = new TelemetryMetricsController(db);

        var result = await controller.GetTelemetryJson();

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }

    [Fact]
    public void Live_ReturnsLiveStatus()
    {
        using var db = CreateInMemoryDb();
        var controller = new TelemetryMetricsController(db);

        var result = controller.Live();

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }

    [Fact]
    public async Task Ready_WhenDbConnects_ReturnsReady()
    {
        using var db = CreateInMemoryDb();
        var controller = new TelemetryMetricsController(db);

        var result = await controller.Ready();

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
    }
}
