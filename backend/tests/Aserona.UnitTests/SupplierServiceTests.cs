using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace Aserona.UnitTests;

public sealed class SupplierServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AseronaDbContext _dbContext;
    private readonly SupplierService _supplierService;

    public SupplierServiceTests()
    {
        _connection = new SqliteConnection("DataSource=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseSqlite(_connection)
            .Options;

        _dbContext = new AseronaDbContext(options);

        _dbContext.Database.EnsureCreated();

        _supplierService = new SupplierService(_dbContext);
    }

    [Fact]
    public async Task GetAllAsync_ReturnsSuppliersOrderedByName()
    {
        _dbContext.Suppliers.AddRange(
            new Supplier
            {
                Id = Guid.NewGuid(),
                Name = "Zeta Pharmaceuticals",
                ContactPerson = "Person Z",
                Email = "zeta@test.com",
                Phone = "0110000000",
                Address = "Colombo",
                LeadTimeDays = 5,
                IsActive = true
            },
            new Supplier
            {
                Id = Guid.NewGuid(),
                Name = "Alpha Pharmaceuticals",
                ContactPerson = "Person A",
                Email = "alpha@test.com",
                Phone = "0110000001",
                Address = "Colombo",
                LeadTimeDays = 3,
                IsActive = true
            });

        await _dbContext.SaveChangesAsync();

        var result = await _supplierService.GetAllAsync();

        Assert.Equal(2, result.Count);
        Assert.Equal("Alpha Pharmaceuticals", result[0].Name);
        Assert.Equal("Zeta Pharmaceuticals", result[1].Name);
    }

    [Fact]
    public async Task GetByIdAsync_ReturnsExistingSupplier()
    {
        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = "MediCare Pharmaceuticals",
            ContactPerson = "Kamal Perera",
            Email = "kamal@test.com",
            Phone = "0111234567",
            Address = "Colombo",
            LeadTimeDays = 7,
            IsActive = true
        };

        _dbContext.Suppliers.Add(supplier);
        await _dbContext.SaveChangesAsync();

        var result = await _supplierService.GetByIdAsync(supplier.Id);

        Assert.NotNull(result);
        Assert.Equal(supplier.Id, result.Id);
        Assert.Equal("MediCare Pharmaceuticals", result.Name);
        Assert.Equal(7, result.LeadTimeDays);
    }

    [Fact]
    public async Task GetByIdAsync_ReturnsNullForMissingSupplier()
    {
        var result = await _supplierService.GetByIdAsync(Guid.NewGuid());

        Assert.Null(result);
    }

    [Fact]
    public async Task CreateAsync_PersistsSupplier()
    {
        var request = new SupplierRequest(
            "New Supplier",
            "Supplier Contact",
            "supplier@test.com",
            "0119876543",
            "Colombo",
            10,
            true);

        var result = await _supplierService.CreateAsync(request);

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal("New Supplier", result.Name);
        Assert.Equal("Supplier Contact", result.ContactPerson);
        Assert.Equal(10, result.LeadTimeDays);

        var storedSupplier = await _dbContext.Suppliers
            .SingleAsync(supplier => supplier.Id == result.Id);

        Assert.Equal("New Supplier", storedSupplier.Name);
    }

    [Fact]
    public async Task UpdateAsync_UpdatesExistingSupplier()
    {
        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = "Original Supplier",
            ContactPerson = "Original Contact",
            Email = "original@test.com",
            Phone = "0111111111",
            Address = "Colombo",
            LeadTimeDays = 5,
            IsActive = true
        };

        _dbContext.Suppliers.Add(supplier);
        await _dbContext.SaveChangesAsync();

        var request = new SupplierRequest(
            "Updated Supplier",
            "Updated Contact",
            "updated@test.com",
            "0112222222",
            "Kandy",
            12,
            false);

        var result = await _supplierService.UpdateAsync(
            supplier.Id,
            request);

        Assert.NotNull(result);
        Assert.Equal("Updated Supplier", result.Name);
        Assert.Equal("Updated Contact", result.ContactPerson);
        Assert.Equal(12, result.LeadTimeDays);
        Assert.False(result.IsActive);

        var storedSupplier = await _dbContext.Suppliers
            .SingleAsync(item => item.Id == supplier.Id);

        Assert.Equal("Updated Supplier", storedSupplier.Name);
        Assert.Equal("Kandy", storedSupplier.Address);
    }

    [Fact]
    public async Task UpdateAsync_ReturnsNullForMissingSupplier()
    {
        var request = new SupplierRequest(
            "Updated Supplier",
            "Updated Contact",
            "updated@test.com",
            "0112222222",
            "Kandy",
            12,
            true);

        var result = await _supplierService.UpdateAsync(
            Guid.NewGuid(),
            request);

        Assert.Null(result);
    }

    [Fact]
    public async Task GetPerformanceAsync_ReturnsNull_ForMissingSupplier()
    {
        var result = await _supplierService.GetPerformanceAsync(Guid.NewGuid());
        Assert.Null(result);
    }

    [Fact]
    public async Task GetPerformanceAsync_ReturnsInsufficientData_WhenOrdersUnderThreshold()
    {
        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = "New Pharma Ltd",
            ContactPerson = "John Doe",
            Email = "john@pharma.com",
            Phone = "0112345678",
            Address = "Galle",
            LeadTimeDays = 5,
            IsActive = true
        };
        _dbContext.Suppliers.Add(supplier);
        await _dbContext.SaveChangesAsync();

        var result = await _supplierService.GetPerformanceAsync(supplier.Id);

        Assert.NotNull(result);
        Assert.Equal(supplier.Id, result.SupplierId);
        Assert.Equal("INSUFFICIENT_DATA", result.RiskTier);
        Assert.Equal(0, result.TotalOrders);
        Assert.NotEmpty(result.DataQualityCaveats);
    }

    [Fact]
    public async Task GetPerformanceAsync_CalculatesMetricsAccurately_ForHistoricalOrders()
    {
        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = "Established Supplier",
            ContactPerson = "Jane Smith",
            Email = "jane@supplier.com",
            Phone = "0119876543",
            Address = "Colombo",
            LeadTimeDays = 4,
            IsActive = true
        };
        _dbContext.Suppliers.Add(supplier);

        var facility = new Aserona.Api.Domain.Entities.Facility
        {
            Id = Guid.NewGuid(),
            Name = "Colombo General Hospital",
            Code = "FAC-COL"
        };
        _dbContext.Facilities.Add(facility);
        var facilityId = facility.Id;
        var now = DateTime.UtcNow;

        // 3 completed orders, on time
        for (int i = 0; i < 3; i++)
        {
            var po = new PurchaseOrder
            {
                Id = Guid.NewGuid(),
                SupplierId = supplier.Id,
                FacilityId = facilityId,
                Status = PurchaseOrderStatus.Received,
                RequestedAt = now.AddDays(-20 + i),
                ApprovedAt = now.AddDays(-19 + i),
                ReceivedAt = now.AddDays(-15 + i)
            };
            po.Deliveries.Add(new Delivery
            {
                Id = Guid.NewGuid(),
                PurchaseOrderId = po.Id,
                Status = DeliveryStatus.Delivered,
                ExpectedAt = now.AddDays(-15 + i),
                DeliveredAt = now.AddDays(-15 + i),
                CreatedAt = now.AddDays(-19 + i),
                UpdatedAt = now.AddDays(-15 + i)
            });
            _dbContext.PurchaseOrders.Add(po);
        }

        await _dbContext.SaveChangesAsync();

        var performance = await _supplierService.GetPerformanceAsync(supplier.Id);

        Assert.NotNull(performance);
        Assert.Equal(3, performance.TotalOrders);
        Assert.Equal(3, performance.CompletedDeliveries);
        Assert.Equal(3, performance.OnTimeDeliveries);
        Assert.Equal(1.0, performance.OnTimeDeliveryRate);
        Assert.Equal(1.0, performance.FulfillmentRate);
        Assert.Equal("LOW", performance.RiskTier);
        Assert.Equal(4.0, performance.AverageLeadTimeDays);
    }

    public void Dispose()
    {
        _dbContext.Dispose();
        _connection.Dispose();
    }
}