namespace Aserona.Api.Tests;

using System;
using System.Collections.Generic;
using System.Security.Claims;
using System.Text;
using System.Threading.Tasks;
using FluentAssertions;
using Aserona.Api.Common;
using Aserona.Api.Controllers;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Reporting.DTOs;
using Aserona.Api.Features.Reporting.Services;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

public sealed class ReportsControllerTests : IDisposable
{
    private static readonly Guid FacilityA = Guid.Parse("f1000000-0000-0000-0000-000000000001");
    private static readonly Guid FacilityB = Guid.Parse("f2000000-0000-0000-0000-000000000002");
    private static readonly Guid MedParacetamol = Guid.Parse("a1000000-0000-0000-0000-000000000001");

    private readonly AseronaDbContext _db;
    private readonly ReportingService _reportingService;

    public ReportsControllerTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase($"aserona-reports-ctrl-{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _reportingService = new ReportingService(_db);
    }

    public void Dispose() => _db.Dispose();

    private ReportsController CreateController(Guid userId, string role, IEnumerable<Guid>? assignedFacilities = null)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, "testuser@aserona.com"),
            new(ClaimTypes.Role, role)
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        var httpContext = new DefaultHttpContext { User = principal };
        var httpContextAccessor = new Mock<IHttpContextAccessor>();
        httpContextAccessor.Setup(x => x.HttpContext).Returns(httpContext);

        var currentUserService = new CurrentUserService(httpContextAccessor.Object);

        if (assignedFacilities != null)
        {
            foreach (var fid in assignedFacilities)
            {
                _db.UserFacilities.Add(new UserFacility { UserId = userId, FacilityId = fid });
            }
            _db.SaveChanges();
        }

        return new ReportsController(_reportingService, _db, currentUserService)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };
    }

    private async Task SeedDataAsync()
    {
        _db.Facilities.AddRange(
            new Facility { Id = FacilityA, Name = "Colombo General Hospital", IsActive = true },
            new Facility { Id = FacilityB, Name = "Kandy Base Hospital", IsActive = true }
        );

        _db.Medicines.Add(
            new Medicine { Id = MedParacetamol, Name = "Paracetamol 500mg", MinimumStockLevel = 100, IsActive = true }
        );

        _db.InventoryBalances.AddRange(
            new InventoryBalance
            {
                Id = Guid.NewGuid(),
                FacilityId = FacilityA,
                MedicineId = MedParacetamol,
                QuantityOnHand = 200,
                QuantityReserved = 10,
                UpdatedAtUtc = DateTime.UtcNow
            },
            new InventoryBalance
            {
                Id = Guid.NewGuid(),
                FacilityId = FacilityB,
                MedicineId = MedParacetamol,
                QuantityOnHand = 80,
                QuantityReserved = 0,
                UpdatedAtUtc = DateTime.UtcNow
            }
        );

        await _db.SaveChangesAsync();
    }

    [Fact]
    public async Task GetSummary_Administrator_ReturnsSystemWideSummaryWithoutRestriction()
    {
        await SeedDataAsync();
        var adminId = Guid.NewGuid();
        var controller = CreateController(adminId, Constants.Roles.Admin);

        var result = await controller.GetSummary(null);

        var okResult = result as OkObjectResult;
        okResult.Should().NotBeNull();
        okResult!.StatusCode.Should().Be(200);

        var apiResp = okResult.Value as ApiResponse<OperationalSummaryReport>;
        apiResp.Should().NotBeNull();
        apiResp!.Data.TotalMedicinesTracked.Should().Be(1);
        apiResp.Data.TotalStockOnHand.Should().Be(280);
    }

    [Fact]
    public async Task GetSummary_FacilityManager_RestrictedToAssignedFacility()
    {
        await SeedDataAsync();
        var managerId = Guid.NewGuid();
        // Manager is assigned only to FacilityA
        var controller = CreateController(managerId, Constants.Roles.FacilityManager, new[] { FacilityA });

        // Requesting FacilityB (not authorized) -> 403 Forbidden
        var result = await controller.GetSummary(FacilityB);

        var objResult = result as ObjectResult;
        objResult.Should().NotBeNull();
        objResult!.StatusCode.Should().Be(StatusCodes.Status403Forbidden);
    }

    [Fact]
    public async Task ExportInventoryCsv_Administrator_ReturnsCsvFile()
    {
        await SeedDataAsync();
        var adminId = Guid.NewGuid();
        var controller = CreateController(adminId, Constants.Roles.Admin);

        var result = await controller.ExportInventoryCsv(null, null, null);

        var fileResult = result as FileContentResult;
        fileResult.Should().NotBeNull();
        fileResult!.ContentType.Should().Be("text/csv");
        fileResult.FileDownloadName.Should().StartWith("aserona-inventory-report-");

        var csv = Encoding.UTF8.GetString(fileResult.FileContents);
        csv.Should().Contain("MedicineName,FacilityName,QuantityOnHand");
        csv.Should().Contain("Paracetamol 500mg");
    }
}
