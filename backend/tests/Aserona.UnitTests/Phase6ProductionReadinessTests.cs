using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Simulation.DTOs;
using Aserona.Api.Features.Simulation.Services;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Middleware;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

internal sealed class FakeHostEnvironment : IHostEnvironment
{
    public string EnvironmentName { get; set; } = "Production";
    public string ApplicationName { get; set; } = "Aserona.Api";
    public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
    public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
}

internal sealed class FakeTenantContext : ITenantContext
{
    public TenantType TenantType { get; set; } = TenantType.Hospital;
    public Guid? FacilityId { get; set; } = Guid.NewGuid();
    public Guid? SupplierId { get; set; } = null;
    public bool IsAuthenticated { get; set; } = true;
    public bool IsGlobalScope { get; set; } = false;
    public IReadOnlyCollection<Guid> AllowedFacilityIds => FacilityId.HasValue ? new[] { FacilityId.Value } : Array.Empty<Guid>();

    public bool IsInFacilityScope(Guid facilityId) => FacilityId.HasValue && FacilityId.Value == facilityId;
    public bool IsInSupplierScope(Guid supplierId) => SupplierId.HasValue && SupplierId.Value == supplierId;
}

public class Phase6ProductionReadinessTests
{
    private AseronaDbContext CreateInMemoryDbContext(string dbName, ITenantContext? tenantContext = null)
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: dbName)
            .Options;

        return new AseronaDbContext(options, tenantContext ?? new FakeTenantContext());
    }

    [Fact]
    public async Task CorrelationIdMiddleware_GeneratesNewId_WhenHeaderMissing()
    {
        // Arrange
        var context = new DefaultHttpContext();
        bool nextCalled = false;

        RequestDelegate next = (ctx) =>
        {
            nextCalled = true;
            return Task.CompletedTask;
        };

        var middleware = new CorrelationIdMiddleware(next, NullLogger<CorrelationIdMiddleware>.Instance);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.True(nextCalled);
        Assert.True(context.Items.ContainsKey("CorrelationId"));
        var correlationId = context.Items["CorrelationId"]?.ToString();
        Assert.False(string.IsNullOrWhiteSpace(correlationId));
        Assert.True(Guid.TryParse(correlationId, out _));
    }

    [Fact]
    public async Task CorrelationIdMiddleware_PreservesExistingId_WhenHeaderProvided()
    {
        // Arrange
        var context = new DefaultHttpContext();
        var incomingId = "custom-trace-uuid-12345";
        context.Request.Headers["X-Correlation-ID"] = incomingId;

        RequestDelegate next = (ctx) => Task.CompletedTask;
        var middleware = new CorrelationIdMiddleware(next, NullLogger<CorrelationIdMiddleware>.Instance);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal(incomingId, context.Items["CorrelationId"]);
    }

    [Fact]
    public async Task SecurityHeadersMiddleware_SetsHardenedHeaders()
    {
        // Arrange
        var context = new DefaultHttpContext();
        RequestDelegate next = (ctx) => Task.CompletedTask;
        var middleware = new SecurityHeadersMiddleware(next);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        var headers = context.Response.Headers;
        Assert.Equal("nosniff", headers["X-Content-Type-Options"]);
        Assert.Equal("DENY", headers["X-Frame-Options"]);
        Assert.Equal("strict-origin-when-cross-origin", headers["Referrer-Policy"]);
        Assert.Contains("default-src 'self'", headers["Content-Security-Policy"].ToString());
    }

    [Fact]
    public async Task GlobalExceptionMiddleware_ReturnsSanitizedProblemDetails_InProduction()
    {
        // Arrange
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        context.Items["CorrelationId"] = "trace-prod-999";

        var fakeEnv = new FakeHostEnvironment { EnvironmentName = "Production" };

        RequestDelegate next = (ctx) => throw new InvalidOperationException("Internal database timeout at 10.0.0.42:5432");
        var middleware = new GlobalExceptionMiddleware(next, NullLogger<GlobalExceptionMiddleware>.Instance, fakeEnv);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal(500, context.Response.StatusCode);
        Assert.Equal("application/problem+json", context.Response.ContentType);

        context.Response.Body.Seek(0, SeekOrigin.Begin);
        using var reader = new StreamReader(context.Response.Body);
        var json = await reader.ReadToEndAsync();
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;

        Assert.Equal(500, root.GetProperty("status").GetInt32());
        // Stack trace or sensitive internal database details MUST NOT leak in Production
        Assert.DoesNotContain("10.0.0.42", root.GetProperty("detail").GetString());
        Assert.Equal("trace-prod-999", root.GetProperty("correlationId").GetString());
    }

    [Fact]
    public async Task TenantIsolation_SupplierGlobalFilter_BlocksAccessToInternalInventory()
    {
        // Arrange
        var dbName = "Phase6_TenantIsolationDb_Supplier";
        var supplierId = Guid.NewGuid();
        var facId = Guid.NewGuid();

        var adminContext = new FakeTenantContext { TenantType = TenantType.Hospital, IsGlobalScope = true };
        using (var seedDb = CreateInMemoryDbContext(dbName, adminContext))
        {
            var med = new Medicine { Id = Guid.NewGuid(), Code = "MED-001", Name = "Amoxicillin 500mg" };
            seedDb.Medicines.Add(med);
            seedDb.InventoryBalances.Add(new InventoryBalance
            {
                Id = Guid.NewGuid(),
                FacilityId = facId,
                MedicineId = med.Id,
                QuantityOnHand = 250
            });
            await seedDb.SaveChangesAsync();
        }

        // Act: Supplier attempts to query internal inventory
        var supplierContext = new FakeTenantContext
        {
            TenantType = TenantType.Supplier,
            SupplierId = supplierId,
            IsGlobalScope = false
        };
        using (var queryDb = CreateInMemoryDbContext(dbName, supplierContext))
        {
            var visibleBalances = await queryDb.InventoryBalances.ToListAsync();

            // Assert: Global Query Filter strictly hides all hospital inventory from commercial suppliers
            Assert.Empty(visibleBalances);
        }
    }

    [Fact]
    public async Task TenantIsolation_SupplierGlobalFilter_RestrictsPurchaseOrdersToAssignedSupplier()
    {
        // Arrange
        var dbName = "Phase6_TenantIsolationDb_PO";
        var supplierAlphaId = Guid.NewGuid();
        var supplierBetaId = Guid.NewGuid();
        var hospitalFacId = Guid.NewGuid();

        var adminContext = new FakeTenantContext { TenantType = TenantType.Hospital, IsGlobalScope = true };
        using (var seedDb = CreateInMemoryDbContext(dbName, adminContext))
        {
            seedDb.PurchaseOrders.Add(new PurchaseOrder
            {
                Id = Guid.NewGuid(),
                SupplierId = supplierAlphaId,
                FacilityId = hospitalFacId
            });
            seedDb.PurchaseOrders.Add(new PurchaseOrder
            {
                Id = Guid.NewGuid(),
                SupplierId = supplierBetaId,
                FacilityId = hospitalFacId
            });
            await seedDb.SaveChangesAsync();
        }

        // Act: Supplier Alpha queries purchase orders
        var supplierAlphaContext = new FakeTenantContext
        {
            TenantType = TenantType.Supplier,
            SupplierId = supplierAlphaId,
            IsGlobalScope = false
        };
        using (var queryDb = CreateInMemoryDbContext(dbName, supplierAlphaContext))
        {
            var visibleOrders = await queryDb.PurchaseOrders.ToListAsync();

            // Assert: Supplier Alpha only sees their own POs
            Assert.Single(visibleOrders);
            Assert.Equal(supplierAlphaId, visibleOrders[0].SupplierId);
        }
    }

    [Fact]
    public async Task SupplyShockSimulator_StrictNonMutationInvariant_Verified()
    {
        // Arrange
        var facId = Guid.NewGuid();
        var medId = Guid.NewGuid();
        using var db = CreateInMemoryDbContext("Phase6_SimulationNonMutationDb");

        var initialBalance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = facId,
            MedicineId = medId,
            QuantityOnHand = 500
        };
        db.InventoryBalances.Add(initialBalance);
        await db.SaveChangesAsync();

        var simulator = new SupplyShockSimulatorService(db, NullLogger<SupplyShockSimulatorService>.Instance);

        var request = new RunSimulationRequest(
            ScenarioId: null,
            ScenarioName: "Phase 6 Production Invariant Check",
            DisruptionType: "SupplierOutage",
            TargetFacilityId: facId,
            TargetMedicineId: medId,
            TargetSupplierId: null,
            DurationDays: 30,
            DisruptionMagnitudePercent: 100.0,
            DemandSpikePercent: 10.0
        );

        // Act
        var result = await simulator.RunSimulationAsync(request, "admin-auditor");

        // Assert
        Assert.NotNull(result);
        Assert.Equal("SIMULATION ONLY - NOT LIVE OPERATIONAL DATA", result.SimulatedNotice);
        Assert.NotEmpty(result.DailyProjections);

        // Invariant Check: Live Inventory Balance must remain strictly unchanged
        var currentBalance = await db.InventoryBalances.FirstOrDefaultAsync(b => b.Id == initialBalance.Id);
        Assert.NotNull(currentBalance);
        Assert.Equal(500, currentBalance.QuantityOnHand);
    }
}
