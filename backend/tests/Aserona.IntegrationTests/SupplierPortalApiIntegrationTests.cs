namespace Aserona.IntegrationTests;

using System.Net;
using System.Security.Claims;
using FluentAssertions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.Models;
using Xunit;

public class SupplierPortalApiIntegrationTests : IClassFixture<DemandApiFactory>
{
    private readonly DemandApiFactory _factory;

    public SupplierPortalApiIntegrationTests(DemandApiFactory factory) => _factory = factory;

    [Theory]
    [InlineData("/api/supplier/profile")]
    [InlineData("/api/supplier/purchase-orders")]
    [InlineData("/api/supplier/deliveries")]
    public async Task SupplierEndpoints_RejectUnauthenticatedCallers(string url)
    {
        var client = _factory.CreateClient();

        var response = await client.GetAsync(url);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task SupplierEndpoints_RejectHospitalStoreOfficers()
    {
        var client = _factory.CreateClientAs("StoreOfficer");

        var response = await client.GetAsync("/api/supplier/profile");

        // Rejected by SupplierPortalAccess policy
        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task InventoryEndpoints_RejectSupplierTenants()
    {
        var supplierId = Guid.NewGuid();
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Email, "orders@supplier.com"),
            new Claim(ClaimTypes.Role, "SupplierOfficer"),
            new Claim("tenant_type", "Supplier"),
            new Claim("supplier_id", supplierId.ToString())
        };

        var client = _factory.CreateClientWithClaims(claims);

        var response = await client.GetAsync("/api/inventory");

        // Rejected by FacilityInventoryAccess policy which strictly denies tenant_type == "Supplier"
        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task SupplierProfile_IsAccessibleBySupplierTenant()
    {
        var supplierId = Guid.NewGuid();

        await _factory.WithDbAsync(async db =>
        {
            if (!db.Suppliers.Any(s => s.Id == supplierId))
            {
                db.Suppliers.Add(new Supplier
                {
                    Id = supplierId,
                    Name = "Apex Pharma Ceylon",
                    ContactPerson = "Sunil Silva",
                    Email = "apex@ceylon.com",
                    Phone = "+94 77 123 4567",
                    Address = "Colombo Port City",
                    LeadTimeDays = 5,
                    IsActive = true
                });
                await db.SaveChangesAsync();
            }
        });

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Email, "orders@apex.com"),
            new Claim(ClaimTypes.Role, "SupplierOfficer"),
            new Claim("tenant_type", "Supplier"),
            new Claim("supplier_id", supplierId.ToString())
        };

        var client = _factory.CreateClientWithClaims(claims);

        var response = await client.GetAsync("/api/supplier/profile");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task SupplierPurchaseOrders_IsAccessibleBySupplierTenant()
    {
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();

        await _factory.WithDbAsync(async db =>
        {
            db.PurchaseOrders.Add(new PurchaseOrder
            {
                Id = Guid.NewGuid(),
                SupplierId = supplierId,
                FacilityId = facilityId,
                Status = PurchaseOrderStatus.Approved,
                RequestedAt = DateTime.UtcNow
            });
            await db.SaveChangesAsync();
        });

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Email, "orders@apex.com"),
            new Claim(ClaimTypes.Role, "SupplierOfficer"),
            new Claim("tenant_type", "Supplier"),
            new Claim("supplier_id", supplierId.ToString())
        };

        var client = _factory.CreateClientWithClaims(claims);

        var response = await client.GetAsync("/api/supplier/purchase-orders");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
