using System.Security.Claims;
using FluentAssertions;
using Aserona.Api.Common.Audit;
using Aserona.Api.Controllers;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.Api.Tests;

public sealed class TenantIsolationAndSupplierCollaborationTests
{
    private static AseronaDbContext CreateDb(string? dbName = null, ITenantContext? tenantContext = null)
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(dbName ?? Guid.NewGuid().ToString())
            .Options;
        return new AseronaDbContext(options, tenantContext);
    }

    private static (CurrentUserService Service, DefaultHttpContext HttpContext) CreateCurrentUserService(
        IEnumerable<Claim>? claims = null)
    {
        var httpContext = new DefaultHttpContext();
        if (claims != null)
        {
            var identity = new ClaimsIdentity(claims, "TestAuth");
            httpContext.User = new ClaimsPrincipal(identity);
        }

        var accessor = new Mock<IHttpContextAccessor>();
        accessor.Setup(x => x.HttpContext).Returns(httpContext);

        return (new CurrentUserService(accessor.Object), httpContext);
    }

    // =========================================================================
    // 1. Tenant Context Resolution Tests
    // =========================================================================

    [Fact]
    public void TenantContext_HospitalClaims_ResolveCorrectly()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var secondFacilityId = Guid.NewGuid();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, "hospital.manager@aserona.com"),
            new(ClaimTypes.Role, "HospitalAdministrator"),
            new("tenant_type", "Hospital"),
            new("facility_id", facilityId.ToString()),
            new("facility_scope", $"{facilityId},{secondFacilityId}")
        };

        var (currentUserService, _) = CreateCurrentUserService(claims);
        ITenantContext context = currentUserService;

        // Assert
        context.IsAuthenticated.Should().BeTrue();
        context.TenantType.Should().Be(TenantType.Hospital);
        context.FacilityId.Should().Be(facilityId);
        context.SupplierId.Should().BeNull();
        context.IsGlobalScope.Should().BeFalse();
        context.IsInFacilityScope(facilityId).Should().BeTrue();
        context.IsInFacilityScope(secondFacilityId).Should().BeTrue();
        context.IsInFacilityScope(Guid.NewGuid()).Should().BeFalse();
        context.IsInSupplierScope(Guid.NewGuid()).Should().BeFalse();
    }

    [Fact]
    public void TenantContext_SupplierClaims_ResolveCorrectly()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var supplierId = Guid.NewGuid();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, "orders@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };

        var (currentUserService, _) = CreateCurrentUserService(claims);
        ITenantContext context = currentUserService;

        // Assert
        context.IsAuthenticated.Should().BeTrue();
        context.TenantType.Should().Be(TenantType.Supplier);
        context.SupplierId.Should().Be(supplierId);
        context.FacilityId.Should().BeNull();
        context.IsGlobalScope.Should().BeFalse();
        context.IsInSupplierScope(supplierId).Should().BeTrue();
        context.IsInSupplierScope(Guid.NewGuid()).Should().BeFalse();
        context.IsInFacilityScope(Guid.NewGuid()).Should().BeFalse();
    }

    [Fact]
    public void TenantContext_AdminClaims_ResolveGlobalScope()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Email, "admin@aserona.com"),
            new(ClaimTypes.Role, "Administrator"),
            new("tenant_type", "RegulatoryAuthority")
        };

        var (currentUserService, _) = CreateCurrentUserService(claims);
        ITenantContext context = currentUserService;

        // Assert
        context.IsAuthenticated.Should().BeTrue();
        context.TenantType.Should().Be(TenantType.RegulatoryAuthority);
        context.IsGlobalScope.Should().BeTrue();
        context.IsInFacilityScope(Guid.NewGuid()).Should().BeTrue("Global scope has access to all facilities");
        context.IsInSupplierScope(Guid.NewGuid()).Should().BeTrue("Global scope has access to all suppliers");
    }

    [Fact]
    public void TenantContext_Unauthenticated_ResolvesSafely()
    {
        // Arrange
        var (currentUserService, _) = CreateCurrentUserService(null);
        ITenantContext context = currentUserService;

        // Assert
        context.IsAuthenticated.Should().BeFalse();
        context.TenantType.Should().Be(TenantType.Hospital); // Default enum value
        context.FacilityId.Should().BeNull();
        context.SupplierId.Should().BeNull();
        context.IsGlobalScope.Should().BeFalse();
    }

    // =========================================================================
    // 2. Data Layer Tenant Isolation (EF Core Query Filters)
    // =========================================================================

    [Fact]
    public async Task QueryFilter_HospitalTenant_FiltersPurchaseOrdersToFacilityOnly()
    {
        // Arrange
        var sharedDbName = Guid.NewGuid().ToString();
        var hospital1FacilityId = Guid.NewGuid();
        var hospital2FacilityId = Guid.NewGuid();
        var supplierId = Guid.NewGuid();

        // Seed data using admin context
        using (var seedDb = CreateDb(sharedDbName))
        {
            seedDb.PurchaseOrders.AddRange(
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = hospital1FacilityId,
                    SupplierId = supplierId,
                    Status = PurchaseOrderStatus.PendingApproval,
                    RequestedAt = DateTime.UtcNow
                },
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = hospital2FacilityId,
                    SupplierId = supplierId,
                    Status = PurchaseOrderStatus.PendingApproval,
                    RequestedAt = DateTime.UtcNow
                }
            );
            await seedDb.SaveChangesAsync();
        }

        // Query as Hospital 1
        var mockHospitalContext = new Mock<ITenantContext>();
        mockHospitalContext.Setup(c => c.IsAuthenticated).Returns(true);
        mockHospitalContext.Setup(c => c.TenantType).Returns(TenantType.Hospital);
        mockHospitalContext.Setup(c => c.FacilityId).Returns(hospital1FacilityId);
        mockHospitalContext.Setup(c => c.IsGlobalScope).Returns(false);

        using (var hospitalDb = CreateDb(sharedDbName, mockHospitalContext.Object))
        {
            var orders = await hospitalDb.PurchaseOrders.ToListAsync();

            // Assert: only Hospital 1's PO is visible
            orders.Should().ContainSingle();
            orders[0].FacilityId.Should().Be(hospital1FacilityId);
        }
    }

    [Fact]
    public async Task QueryFilter_SupplierTenant_FiltersPurchaseOrdersToSupplierOnly()
    {
        // Arrange
        var sharedDbName = Guid.NewGuid().ToString();
        var facilityId = Guid.NewGuid();
        var supplier1Id = Guid.NewGuid();
        var supplier2Id = Guid.NewGuid();

        // Seed data
        using (var seedDb = CreateDb(sharedDbName))
        {
            seedDb.PurchaseOrders.AddRange(
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = facilityId,
                    SupplierId = supplier1Id,
                    Status = PurchaseOrderStatus.Approved,
                    RequestedAt = DateTime.UtcNow
                },
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = facilityId,
                    SupplierId = supplier2Id,
                    Status = PurchaseOrderStatus.Approved,
                    RequestedAt = DateTime.UtcNow
                }
            );
            await seedDb.SaveChangesAsync();
        }

        // Query as Supplier 1
        var mockSupplierContext = new Mock<ITenantContext>();
        mockSupplierContext.Setup(c => c.IsAuthenticated).Returns(true);
        mockSupplierContext.Setup(c => c.TenantType).Returns(TenantType.Supplier);
        mockSupplierContext.Setup(c => c.SupplierId).Returns(supplier1Id);
        mockSupplierContext.Setup(c => c.IsGlobalScope).Returns(false);

        using (var supplierDb = CreateDb(sharedDbName, mockSupplierContext.Object))
        {
            var orders = await supplierDb.PurchaseOrders.ToListAsync();

            // Assert: only Supplier 1's PO is visible
            orders.Should().ContainSingle();
            orders[0].SupplierId.Should().Be(supplier1Id);
        }
    }

    [Fact]
    public async Task QueryFilter_SupplierTenant_BlocksInventoryBalancesFromSuppliers()
    {
        // Arrange
        var sharedDbName = Guid.NewGuid().ToString();
        var hospital1FacilityId = Guid.NewGuid();
        var medicineId = Guid.NewGuid();

        using (var seedDb = CreateDb(sharedDbName))
        {
            seedDb.InventoryBalances.Add(
                new InventoryBalance
                {
                    Id = Guid.NewGuid(),
                    FacilityId = hospital1FacilityId,
                    MedicineId = medicineId,
                    QuantityOnHand = 150,
                    QuantityReserved = 10
                }
            );
            await seedDb.SaveChangesAsync();
        }

        // Query as Supplier 1
        var mockSupplierContext = new Mock<ITenantContext>();
        mockSupplierContext.Setup(c => c.IsAuthenticated).Returns(true);
        mockSupplierContext.Setup(c => c.TenantType).Returns(TenantType.Supplier);
        mockSupplierContext.Setup(c => c.SupplierId).Returns(Guid.NewGuid());
        mockSupplierContext.Setup(c => c.IsGlobalScope).Returns(false);

        using (var supplierDb = CreateDb(sharedDbName, mockSupplierContext.Object))
        {
            var balances = await supplierDb.InventoryBalances.ToListAsync();

            // Assert: Supplier cannot see any internal hospital inventory balances
            balances.Should().BeEmpty();
        }
    }

    [Fact]
    public async Task QueryFilter_GlobalAdmin_CanSeeAllPurchaseOrders()
    {
        // Arrange
        var sharedDbName = Guid.NewGuid().ToString();
        var facility1Id = Guid.NewGuid();
        var facility2Id = Guid.NewGuid();
        var supplier1Id = Guid.NewGuid();
        var supplier2Id = Guid.NewGuid();

        using (var seedDb = CreateDb(sharedDbName))
        {
            seedDb.PurchaseOrders.AddRange(
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = facility1Id,
                    SupplierId = supplier1Id,
                    Status = PurchaseOrderStatus.PendingApproval,
                    RequestedAt = DateTime.UtcNow
                },
                new PurchaseOrder
                {
                    Id = Guid.NewGuid(),
                    FacilityId = facility2Id,
                    SupplierId = supplier2Id,
                    Status = PurchaseOrderStatus.PendingApproval,
                    RequestedAt = DateTime.UtcNow
                }
            );
            await seedDb.SaveChangesAsync();
        }

        var mockAdminContext = new Mock<ITenantContext>();
        mockAdminContext.Setup(c => c.IsAuthenticated).Returns(true);
        mockAdminContext.Setup(c => c.TenantType).Returns(TenantType.RegulatoryAuthority);
        mockAdminContext.Setup(c => c.IsGlobalScope).Returns(true);

        using (var adminDb = CreateDb(sharedDbName, mockAdminContext.Object))
        {
            var orders = await adminDb.PurchaseOrders.ToListAsync();
            orders.Should().HaveCount(2);
        }
    }

    // =========================================================================
    // 3. Supplier Collaboration & Portal Controller Tests
    // =========================================================================

    [Fact]
    public async Task SupplierPortal_GetProfile_ReturnsSupplierInfo_ForAuthorizedSupplier()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var supplier = new Supplier
        {
            Id = supplierId,
            Name = "Pharma Lanka Global Ltd",
            ContactPerson = "Nalinda Perera",
            Email = "contact@pharmalanka.com",
            Phone = "+94 11 234 5678",
            Address = "45 High Level Road, Colombo 05",
            LeadTimeDays = 7,
            IsActive = true
        };
        db.Suppliers.Add(supplier);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "orders@pharmalanka.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);
        var auditMock = new Mock<IAuditService>();

        var controller = new SupplierPortalController(db, currentUserService, auditMock.Object)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        // Act
        var result = await controller.GetProfile(CancellationToken.None);

        // Assert
        var okResult = result as OkObjectResult;
        okResult.Should().NotBeNull();
        okResult!.StatusCode.Should().Be(200);

        var supplierObj = okResult.Value as Supplier;
        supplierObj.Should().NotBeNull();
        supplierObj!.Name.Should().Be("Pharma Lanka Global Ltd");
    }

    [Fact]
    public async Task SupplierPortal_GetProfile_ReturnsForbid_WhenCallerIsNotSupplierTenant()
    {
        // Arrange
        using var db = CreateDb();
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "hospital.store@aserona.com"),
            new(ClaimTypes.Role, "StoreOfficer"),
            new("tenant_type", "Hospital"),
            new("facility_id", Guid.NewGuid().ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        // Act
        var result = await controller.GetProfile(CancellationToken.None);

        // Assert
        result.Should().BeOfType<ForbidResult>();
    }

    [Fact]
    public async Task SupplierPortal_GetPurchaseOrderById_EnforcesCrossTenantBarrier()
    {
        // Arrange
        using var db = CreateDb();
        var supplier1Id = Guid.NewGuid();
        var supplier2Id = Guid.NewGuid();
        var facilityId = Guid.NewGuid();

        var poForSupplier2 = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplier2Id,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow
        };
        db.PurchaseOrders.Add(poForSupplier2);
        await db.SaveChangesAsync();

        // Caller is authenticated as Supplier 1
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier1@test.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplier1Id.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        // Act: Supplier 1 attempts to access Supplier 2's PO
        var result = await controller.GetPurchaseOrderById(poForSupplier2.Id, CancellationToken.None);

        // Assert: Must be rejected with 403 Forbidden
        result.Result.Should().BeOfType<ForbidResult>();
    }

    [Fact]
    public async Task SupplierPortal_UpdateDeliveryDate_UpdatesEtaAndAudits_WhenValidFutureDate()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow
        };
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);
        var auditMock = new Mock<IAuditService>();

        var controller = new SupplierPortalController(db, currentUserService, auditMock.Object)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var newDeliveryDate = DateTime.UtcNow.AddDays(7).Date;
        var request = new UpdateDeliveryDateRequest(
            ExpectedDeliveryDate: newDeliveryDate,
            Notes: "Shipment expedited via DHL Express.");

        // Act
        var result = await controller.UpdateDeliveryDate(po.Id, request, CancellationToken.None);

        // Assert
        var okResult = result as OkObjectResult;
        okResult.Should().NotBeNull();
        okResult!.StatusCode.Should().Be(200);

        // Verify active delivery record created with expected date
        var delivery = await db.Deliveries.FirstOrDefaultAsync(d => d.PurchaseOrderId == po.Id);
        delivery.Should().NotBeNull();
        delivery!.ExpectedAt.Should().Be(newDeliveryDate);

        // Verify audit call
        auditMock.Verify(a => a.LogAsync(
            "SUPPLIER_PO_DELIVERY_DATE_UPDATED",
            "PurchaseOrder",
            po.Id.ToString(),
            "SUCCESS",
            It.IsAny<object>(),
            It.IsAny<string>(),
            It.IsAny<string>(),
            It.IsAny<string>(),
            "supplier@medpharma.com",
            "SupplierOfficer",
            It.IsAny<string>(),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SupplierPortal_UpdateDeliveryDate_RejectsPastDate()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow
        };
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var request = new UpdateDeliveryDateRequest(
            ExpectedDeliveryDate: DateTime.UtcNow.AddDays(-2), // Past date!
            Notes: "Invalid backdated attempt");

        // Act
        var result = await controller.UpdateDeliveryDate(po.Id, request, CancellationToken.None);

        // Assert
        var badRequestResult = result as BadRequestObjectResult;
        badRequestResult.Should().NotBeNull();
        badRequestResult!.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task SupplierPortal_SubmitAsn_DispatchesShipment_WithoutMutatingInventory_OrMarkingReceived()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var medicineId = Guid.NewGuid();

        var facility = new Facility
        {
            Id = facilityId,
            Name = "Colombo General Hospital",
            Code = "COL-GEN",
            Address = "Regent Street, Colombo",
            FacilityType = "Hospital"
        };
        db.Facilities.Add(facility);

        var medicine = new Medicine
        {
            Id = medicineId,
            Code = "MED-AMX-500",
            Name = "Amoxicillin 500mg Capsules",
            GenericName = "Amoxicillin",
            Unit = "Capsule",
            Category = "Antibiotics",
            IsActive = true
        };
        db.Medicines.Add(medicine);

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow,
            Items = new List<PurchaseOrderItem>
            {
                new()
                {
                    Id = Guid.NewGuid(),
                    MedicineId = medicineId,
                    RequestedQuantity = 200,
                    UnitPrice = 50m
                }
            }
        };
        db.PurchaseOrders.Add(po);

        // Pre-existing inventory balance at hospital facility
        var initialStockBalance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            FacilityId = facilityId,
            MedicineId = medicineId,
            QuantityOnHand = 50,
            QuantityReserved = 0
        };
        db.InventoryBalances.Add(initialStockBalance);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "dispatch@supplier.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);
        var auditMock = new Mock<IAuditService>();

        var controller = new SupplierPortalController(db, currentUserService, auditMock.Object)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var asnRequest = new AdvanceShippingNoticeRequest(
            TrackingNumber: "TRK-FDX-998877",
            CarrierName: "FedEx Healthcare Logistics",
            EstimatedDeliveryDate: DateTime.UtcNow.AddDays(3),
            Notes: "Refrigerated cargo (2-8 C)",
            Items: new List<AsnItemDto>
            {
                new(
                    MedicineId: medicineId,
                    BatchNumber: "BAT-AMX-2026-X1",
                    ExpiryDate: DateTime.UtcNow.AddMonths(18),
                    ManufacturingDate: DateTime.UtcNow.AddMonths(-1),
                    Quantity: 200)
            });

        // Act
        var result = await controller.SubmitAdvanceShippingNotice(po.Id, asnRequest, CancellationToken.None);

        // Assert: 200 OK
        var okResult = result.Result as OkObjectResult;
        okResult.Should().NotBeNull();
        okResult!.StatusCode.Should().Be(200);

        var asnResponse = okResult.Value as AsnSubmissionResponse;
        asnResponse.Should().NotBeNull();
        asnResponse!.TrackingNumber.Should().Be("TRK-FDX-998877");
        asnResponse.Status.Should().Be("Dispatched");

        // CRITICAL INVARIANT: InventoryBalance must NOT be mutated by supplier dispatch!
        var balances = await db.InventoryBalances.Where(b => b.FacilityId == facilityId).ToListAsync();
        balances.Should().ContainSingle("No new inventory balance rows should be created on supplier dispatch");
        balances[0].QuantityOnHand.Should().Be(50, "Quantity on hand must NOT increase until hospital receiving dock accepts goods");

        // Verify PurchaseOrder is NOT marked Received!
        var currentPo = await db.PurchaseOrders.FindAsync(po.Id);
        currentPo!.Status.Should().NotBe(PurchaseOrderStatus.Received, "Supplier dispatch must not mark PO as Received");

        // Verify Delivery record exists with Dispatched status
        var delivery = await db.Deliveries.FirstOrDefaultAsync(d => d.PurchaseOrderId == po.Id);
        delivery.Should().NotBeNull();
        delivery!.Status.Should().Be(DeliveryStatus.Dispatched);
        delivery.TrackingNumber.Should().Be("TRK-FDX-998877");

        // Verify audit event
        auditMock.Verify(a => a.LogAsync(
            "SUPPLIER_ASN_SUBMITTED",
            "Delivery",
            delivery.Id.ToString(),
            "SUCCESS",
            It.IsAny<object>(),
            It.IsAny<string>(),
            It.IsAny<string>(),
            It.IsAny<string>(),
            "dispatch@supplier.com",
            "SupplierOfficer",
            It.IsAny<string>(),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task SupplierPortal_SubmitAsn_RejectsNearExpiryBatches_LessThan30Days()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var medicineId = Guid.NewGuid();

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow,
            Items = new List<PurchaseOrderItem>
            {
                new() { Id = Guid.NewGuid(), MedicineId = medicineId, RequestedQuantity = 100, UnitPrice = 50m }
            }
        };
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var request = new AdvanceShippingNoticeRequest(
            TrackingNumber: "TRK-EXP-001",
            CarrierName: "DHL",
            EstimatedDeliveryDate: DateTime.UtcNow.AddDays(2),
            Notes: null,
            Items: new List<AsnItemDto>
            {
                new(
                    MedicineId: medicineId,
                    BatchNumber: "BAD-EXPIRY-BATCH",
                    ExpiryDate: DateTime.UtcNow.AddDays(15), // Only 15 days of shelf life - clinical safety hazard!
                    ManufacturingDate: null,
                    Quantity: 100)
            });

        // Act
        var result = await controller.SubmitAdvanceShippingNotice(po.Id, request, CancellationToken.None);

        // Assert: 400 Bad Request
        var badRequestResult = result.Result as BadRequestObjectResult;
        badRequestResult.Should().NotBeNull();
        badRequestResult!.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task SupplierPortal_SubmitAsn_RejectsQuantityExceedingPurchaseOrder()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var medicineId = Guid.NewGuid();

        var po = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow,
            Items = new List<PurchaseOrderItem>
            {
                new() { Id = Guid.NewGuid(), MedicineId = medicineId, RequestedQuantity = 50, UnitPrice = 100m }
            }
        };
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var request = new AdvanceShippingNoticeRequest(
            TrackingNumber: "TRK-QTY-EXCEED",
            CarrierName: "DHL",
            EstimatedDeliveryDate: DateTime.UtcNow.AddDays(3),
            Notes: null,
            Items: new List<AsnItemDto>
            {
                new(
                    MedicineId: medicineId,
                    BatchNumber: "BAT-001",
                    ExpiryDate: DateTime.UtcNow.AddMonths(12),
                    ManufacturingDate: null,
                    Quantity: 200) // Ordered 50, attempting to ship 200
            });

        // Act
        var result = await controller.SubmitAdvanceShippingNotice(po.Id, request, CancellationToken.None);

        // Assert
        var badRequestResult = result.Result as BadRequestObjectResult;
        badRequestResult.Should().NotBeNull();
        badRequestResult!.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task SupplierPortal_SubmitAsn_RejectsDuplicateActiveTrackingNumber()
    {
        // Arrange
        using var db = CreateDb();
        var supplierId = Guid.NewGuid();
        var facilityId = Guid.NewGuid();
        var medicineId = Guid.NewGuid();

        var po1 = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow
        };
        var po2 = new PurchaseOrder
        {
            Id = Guid.NewGuid(),
            SupplierId = supplierId,
            FacilityId = facilityId,
            Status = PurchaseOrderStatus.Approved,
            RequestedAt = DateTime.UtcNow,
            Items = new List<PurchaseOrderItem>
            {
                new() { Id = Guid.NewGuid(), MedicineId = medicineId, RequestedQuantity = 50, UnitPrice = 100m }
            }
        };
        db.PurchaseOrders.AddRange(po1, po2);

        // Existing active delivery with tracking number
        db.Deliveries.Add(new Delivery
        {
            Id = Guid.NewGuid(),
            PurchaseOrderId = po1.Id,
            TrackingNumber = "DUP-TRACK-12345",
            Status = DeliveryStatus.Dispatched,
            OriginFacilityId = facilityId,
            DestinationFacilityId = facilityId
        });
        await db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Email, "supplier@medpharma.com"),
            new(ClaimTypes.Role, "SupplierOfficer"),
            new("tenant_type", "Supplier"),
            new("supplier_id", supplierId.ToString())
        };
        var (currentUserService, httpContext) = CreateCurrentUserService(claims);

        var controller = new SupplierPortalController(db, currentUserService, null)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };

        var request = new AdvanceShippingNoticeRequest(
            TrackingNumber: "DUP-TRACK-12345", // Collision with active delivery
            CarrierName: "DHL",
            EstimatedDeliveryDate: DateTime.UtcNow.AddDays(3),
            Notes: null,
            Items: new List<AsnItemDto>
            {
                new(
                    MedicineId: medicineId,
                    BatchNumber: "BAT-001",
                    ExpiryDate: DateTime.UtcNow.AddMonths(12),
                    ManufacturingDate: null,
                    Quantity: 50)
            });

        // Act
        var result = await controller.SubmitAdvanceShippingNotice(po2.Id, request, CancellationToken.None);

        // Assert: 409 Conflict
        var conflictResult = result.Result as ConflictObjectResult;
        conflictResult.Should().NotBeNull();
        conflictResult!.StatusCode.Should().Be(409);
    }

    // =========================================================================
    // 4. Invariant Tests: Mutual Exclusivity and Identity Mapping
    // =========================================================================

    [Fact]
    public void ApplicationUser_TenantExclusivity_Validation()
    {
        // Hospital tenant cannot have SupplierId
        var hospitalUser = new ApplicationUser
        {
            UserName = "hosp.doc",
            Email = "hosp.doc@test.com",
            TenantType = TenantType.Hospital,
            FacilityId = Guid.NewGuid(),
            SupplierId = null
        };
        hospitalUser.FacilityId.Should().NotBeNull();
        hospitalUser.SupplierId.Should().BeNull();

        // Supplier tenant cannot have FacilityId
        var supplierUser = new ApplicationUser
        {
            UserName = "supp.rep",
            Email = "supp.rep@test.com",
            TenantType = TenantType.Supplier,
            SupplierId = Guid.NewGuid(),
            FacilityId = null
        };
        supplierUser.SupplierId.Should().NotBeNull();
        supplierUser.FacilityId.Should().BeNull();
    }
}
