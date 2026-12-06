using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Common;
using Aserona.Api.Controllers;
using Aserona.Api.Features.Subscriptions.Models;
using Aserona.Api.Features.Subscriptions.Services;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Aserona.UnitTests;

public sealed class SubscriptionControllerTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AseronaDbContext _dbContext;
    private readonly SubscriptionController _controller;

    public SubscriptionControllerTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseSqlite(_connection)
            .Options;

        _dbContext = new AseronaDbContext(options);
        _dbContext.Database.EnsureCreated();

        _controller = new SubscriptionController(_dbContext)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity(
                    [
                        new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
                        new Claim(ClaimTypes.Role, "Administrator")
                    ], "TestAuth"))
                }
            }
        };
    }

    [Fact]
    public async Task GetCurrentSubscription_ReturnsValidTierAndEntitlements()
    {
        var actionResult = await _controller.GetCurrentSubscription(CancellationToken.None);
        var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<ApiResponse<CurrentSubscriptionDto>>(okResult.Value);

        Assert.NotNull(response.Data);
        Assert.NotEmpty(response.Data.OrganizationName);
        Assert.NotNull(response.Data.Entitlements);
        Assert.True(response.Data.Entitlements.MaxFacilities >= 1);
    }

    [Fact]
    public void GetPlans_ReturnsAllFourMarketTiers()
    {
        var actionResult = _controller.GetAvailablePlans();
        var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<ApiResponse<IReadOnlyList<PlanComparisonItemDto>>>(okResult.Value);

        Assert.Equal(4, response.Data.Count);
    }

    [Fact]
    public async Task GetEnterpriseRoiReport_CalculatesEmpiricalSavingsAndPayback()
    {
        var actionResult = await _controller.GetEnterpriseRoiReport(CancellationToken.None);
        var okResult = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<ApiResponse<EnterpriseRoiReportDto>>(okResult.Value);

        var report = response.Data;
        Assert.NotNull(report);
        Assert.True(report.TotalAnnualSavingsUsd > 100000m);
        Assert.True(report.NetAnnualBenefitUsd > 0m);
        Assert.True(report.ReturnOnInvestmentMultiple > 1.0m);
        Assert.Equal(4, report.ValueDrivers.Count);
    }

    [Fact]
    public async Task EntitlementGateService_EnforcesPlanTierFeatureRestrictions()
    {
        var gate = new EntitlementGateService(_dbContext, NullLogger<EntitlementGateService>.Instance);

        // 1. BasicFree tier restrictions
        EntitlementGateService.SetRuntimeTier(SubscriptionTier.BasicFree);
        var redistCheckFree = await gate.CanInitiateRedistributionAsync();
        Assert.False(redistCheckFree.IsAllowed);
        Assert.Equal(SubscriptionTier.Essential, redistCheckFree.RequiredTier);

        var ediCheckFree = await gate.CanUseEdiAsync();
        Assert.False(ediCheckFree.IsAllowed);
        Assert.Equal(SubscriptionTier.Enterprise, ediCheckFree.RequiredTier);

        // 2. Professional tier capabilities
        EntitlementGateService.SetRuntimeTier(SubscriptionTier.Professional);
        var redistCheckPro = await gate.CanInitiateRedistributionAsync();
        Assert.True(redistCheckPro.IsAllowed);

        var dualApprovalCheckPro = await gate.CanUseDualApprovalAsync();
        Assert.True(dualApprovalCheckPro.IsAllowed);

        var ediCheckPro = await gate.CanUseEdiAsync();
        Assert.False(ediCheckPro.IsAllowed);
        Assert.Equal(SubscriptionTier.Enterprise, ediCheckPro.RequiredTier);

        // 3. Enterprise tier capabilities
        EntitlementGateService.SetRuntimeTier(SubscriptionTier.Enterprise);
        var ediCheckEnt = await gate.CanUseEdiAsync();
        Assert.True(ediCheckEnt.IsAllowed);
    }

    public void Dispose()
    {
        _connection.Close();
        _connection.Dispose();
        _dbContext.Dispose();
    }
}
