using Aserona.Api.Common.Audit;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/supplier")]
[Authorize(Policy = "SupplierPortalAccess")]
public sealed class SupplierPortalController : ControllerBase
{
    private readonly AseronaDbContext _dbContext;
    private readonly CurrentUserService _currentUserService;
    private readonly IAuditService? _auditService;

    public SupplierPortalController(
        AseronaDbContext dbContext,
        CurrentUserService currentUserService,
        IAuditService? auditService = null)
    {
        _dbContext = dbContext;
        _currentUserService = currentUserService;
        _auditService = auditService;
    }

    private Guid? ResolveAuthorizedSupplierId()
    {
        if (_currentUserService.IsGlobalScope)
        {
            return _currentUserService.SupplierId;
        }

        if (_currentUserService.TenantType != TenantType.Supplier)
        {
            return null;
        }

        return _currentUserService.SupplierId;
    }

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var targetId = supplierId ?? _dbContext.Suppliers.Select(s => s.Id).FirstOrDefault();
        if (targetId == Guid.Empty)
        {
            return NotFound(new { error = "SUPPLIER_NOT_CONFIGURED", message = "No supplier profile linked to this account." });
        }

        var supplier = await _dbContext.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == targetId, cancellationToken);

        if (supplier == null)
        {
            return NotFound(new { error = "SUPPLIER_NOT_FOUND", message = "Supplier record not found." });
        }

        return Ok(supplier);
    }

    [HttpGet("purchase-orders")]
    public async Task<ActionResult<IReadOnlyList<SupplierPurchaseOrderSummaryResponse>>> GetPurchaseOrders(
        CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var query = _dbContext.PurchaseOrders
            .AsNoTracking()
            .Include(po => po.Items)
            .Include(po => po.Deliveries)
            .AsQueryable();

        if (supplierId.HasValue)
        {
            query = query.Where(po => po.SupplierId == supplierId.Value);
        }

        var orders = await query
            .OrderByDescending(po => po.RequestedAt)
            .ToListAsync(cancellationToken);

        var facilityIds = orders.Select(o => o.FacilityId).Distinct().ToList();
        var facilities = await _dbContext.Facilities
            .AsNoTracking()
            .Where(f => facilityIds.Contains(f.Id))
            .ToDictionaryAsync(f => f.Id, cancellationToken);

        var response = orders.Select(po =>
        {
            facilities.TryGetValue(po.FacilityId, out var fac);
            var facName = fac?.Name ?? "Healthcare Facility";
            var facAddr = fac?.Address ?? string.Empty;
            var totalAmt = po.Items.Sum(i => i.RequestedQuantity * i.UnitPrice);
            var delivs = po.Deliveries
                .OrderByDescending(d => d.CreatedAt)
                .Select(d => new SupplierDeliverySummaryResponse(
                    d.Id,
                    d.TrackingNumber,
                    d.RoutingProvider,
                    d.Status.ToString(),
                    d.DispatchedAt,
                    d.ExpectedAt,
                    d.DeliveredAt,
                    d.Notes))
                .ToList();

            var expectedAt = po.Deliveries.OrderByDescending(d => d.CreatedAt).FirstOrDefault()?.ExpectedAt;

            return new SupplierPurchaseOrderSummaryResponse(
                po.Id,
                po.FacilityId,
                facName,
                facAddr,
                po.Status.ToString(),
                po.RequestedAt,
                po.ApprovedAt,
                expectedAt,
                po.Items.Count,
                totalAmt,
                delivs);
        }).ToList();

        return Ok(response);
    }

    [HttpGet("purchase-orders/{id:guid}")]
    public async Task<ActionResult<SupplierPurchaseOrderDetailResponse>> GetPurchaseOrderById(
        Guid id,
        CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var po = await _dbContext.PurchaseOrders
            .AsNoTracking()
            .Include(x => x.Items)
            .Include(x => x.Deliveries)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (po == null)
        {
            return NotFound(new { error = "PO_NOT_FOUND", message = "Purchase order not found." });
        }

        // Authoritative cross-tenant ownership check
        if (!_currentUserService.IsGlobalScope && (!supplierId.HasValue || po.SupplierId != supplierId.Value))
        {
            return Forbid();
        }

        var facility = await _dbContext.Facilities
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == po.FacilityId, cancellationToken);

        var medIds = po.Items.Select(i => i.MedicineId).Distinct().ToList();
        var medicines = await _dbContext.Medicines
            .AsNoTracking()
            .Where(m => medIds.Contains(m.Id))
            .ToDictionaryAsync(m => m.Id, cancellationToken);

        var items = po.Items.Select(i =>
        {
            medicines.TryGetValue(i.MedicineId, out var med);
            return new SupplierPurchaseOrderItemResponse(
                i.Id,
                i.MedicineId,
                med?.Code ?? "UNKNOWN",
                med?.Name ?? "Medicine",
                med?.Unit ?? "unit",
                i.RequestedQuantity,
                i.UnitPrice,
                i.RequestedQuantity * i.UnitPrice);
        }).ToList();

        var deliveries = po.Deliveries
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => new SupplierDeliverySummaryResponse(
                d.Id,
                d.TrackingNumber,
                d.RoutingProvider,
                d.Status.ToString(),
                d.DispatchedAt,
                d.ExpectedAt,
                d.DeliveredAt,
                d.Notes))
            .ToList();

        var expectedAt = po.Deliveries.OrderByDescending(d => d.CreatedAt).FirstOrDefault()?.ExpectedAt;

        var response = new SupplierPurchaseOrderDetailResponse(
            po.Id,
            po.FacilityId,
            facility?.Name ?? "Healthcare Facility",
            facility?.Address ?? string.Empty,
            po.Status.ToString(),
            po.RequestedAt,
            po.ApprovedAt,
            expectedAt,
            items,
            deliveries);

        return Ok(response);
    }

    [HttpPut("purchase-orders/{id:guid}/delivery-date")]
    public async Task<IActionResult> UpdateDeliveryDate(
        Guid id,
        [FromBody] UpdateDeliveryDateRequest request,
        CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var po = await _dbContext.PurchaseOrders
            .Include(x => x.Deliveries)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (po == null)
        {
            return NotFound(new { error = "PO_NOT_FOUND", message = "Purchase order not found." });
        }

        if (!_currentUserService.IsGlobalScope && (!supplierId.HasValue || po.SupplierId != supplierId.Value))
        {
            return Forbid();
        }

        if (request.ExpectedDeliveryDate.Date < DateTime.UtcNow.Date)
        {
            return BadRequest(new { error = "INVALID_DATE", message = "Expected delivery date cannot be in the past." });
        }

        if (po.Status is PurchaseOrderStatus.Draft or PurchaseOrderStatus.PendingApproval or PurchaseOrderStatus.Rejected)
        {
            return BadRequest(new { error = "INVALID_PO_STATUS", message = $"Cannot update delivery date for purchase order in '{po.Status}' status." });
        }

        var activeDelivery = po.Deliveries
            .OrderByDescending(d => d.CreatedAt)
            .FirstOrDefault(d => d.Status != DeliveryStatus.Delivered && d.Status != DeliveryStatus.Cancelled);

        if (activeDelivery == null)
        {
            activeDelivery = new Delivery
            {
                Id = Guid.NewGuid(),
                SourceType = DeliverySourceType.Procurement,
                PurchaseOrderId = po.Id,
                DestinationFacilityId = po.FacilityId,
                Status = DeliveryStatus.Pending,
                ExpectedAt = request.ExpectedDeliveryDate,
                Notes = request.Notes,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };
            _dbContext.Deliveries.Add(activeDelivery);
        }
        else
        {
            activeDelivery.ExpectedAt = request.ExpectedDeliveryDate;
            if (!string.IsNullOrWhiteSpace(request.Notes))
            {
                activeDelivery.Notes = request.Notes;
            }
            activeDelivery.UpdatedAt = DateTime.UtcNow;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "SUPPLIER_PO_DELIVERY_DATE_UPDATED",
                resourceType: "PurchaseOrder",
                resourceId: po.Id.ToString(),
                outcome: "SUCCESS",
                details: new { po.Id, request.ExpectedDeliveryDate, DeliveryId = activeDelivery.Id },
                actorEmail: _currentUserService.Email,
                actorRole: "SupplierOfficer",
                cancellationToken: cancellationToken);
        }

        return Ok(new
        {
            success = true,
            purchaseOrderId = po.Id,
            deliveryId = activeDelivery.Id,
            expectedDeliveryDate = request.ExpectedDeliveryDate,
            message = "Expected delivery date successfully updated."
        });
    }

    [HttpPost("purchase-orders/{id:guid}/asn")]
    public async Task<ActionResult<AsnSubmissionResponse>> SubmitAdvanceShippingNotice(
        Guid id,
        [FromBody] AdvanceShippingNoticeRequest request,
        CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var po = await _dbContext.PurchaseOrders
            .Include(x => x.Items)
            .Include(x => x.Deliveries)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (po == null)
        {
            return NotFound(new { error = "PO_NOT_FOUND", message = "Purchase order not found." });
        }

        if (!_currentUserService.IsGlobalScope && (!supplierId.HasValue || po.SupplierId != supplierId.Value))
        {
            return Forbid();
        }

        // PO lifecycle validation
        if (po.Status != PurchaseOrderStatus.Approved)
        {
            return BadRequest(new
            {
                error = "INVALID_PO_STATUS",
                message = $"Advance Shipping Notice can only be submitted for Approved purchase orders. Current status: '{po.Status}'."
            });
        }

        // Required field validation
        if (string.IsNullOrWhiteSpace(request.TrackingNumber))
        {
            return BadRequest(new { error = "TRACKING_NUMBER_REQUIRED", message = "Shipment tracking number is required." });
        }

        if (string.IsNullOrWhiteSpace(request.CarrierName))
        {
            return BadRequest(new { error = "CARRIER_NAME_REQUIRED", message = "Carrier / logistics provider name is required." });
        }

        if (request.EstimatedDeliveryDate <= DateTime.UtcNow)
        {
            return BadRequest(new { error = "INVALID_ESTIMATED_DATE", message = "Estimated delivery date must be in the future." });
        }

        if (request.Items == null || request.Items.Count == 0)
        {
            return BadRequest(new { error = "ITEMS_REQUIRED", message = "At least one item must be included in the Advance Shipping Notice." });
        }

        // Idempotency / duplicate check
        var trimmedTracking = request.TrackingNumber.Trim();
        var duplicateExists = await _dbContext.Deliveries
            .AsNoTracking()
            .AnyAsync(d => d.TrackingNumber == trimmedTracking && d.Status == DeliveryStatus.Dispatched, cancellationToken);

        if (duplicateExists)
        {
            return Conflict(new
            {
                error = "DUPLICATE_ASN",
                message = $"An active shipment with tracking number '{trimmedTracking}' has already been submitted."
            });
        }

        // Item level validation against PO items
        var poItemsMap = po.Items.ToDictionary(i => i.MedicineId);
        foreach (var item in request.Items)
        {
            if (!poItemsMap.TryGetValue(item.MedicineId, out var poItem))
            {
                return BadRequest(new
                {
                    error = "INVALID_MEDICINE",
                    message = $"Medicine with ID '{item.MedicineId}' does not belong to purchase order {po.Id}."
                });
            }

            if (item.Quantity <= 0)
            {
                return BadRequest(new { error = "INVALID_QUANTITY", message = "Item quantity must be greater than zero." });
            }

            if (item.Quantity > poItem.RequestedQuantity)
            {
                return BadRequest(new
                {
                    error = "QUANTITY_EXCEEDED",
                    message = $"Quantity ({item.Quantity}) exceeds ordered quantity ({poItem.RequestedQuantity}) for item {poItem.Id}."
                });
            }

            if (string.IsNullOrWhiteSpace(item.BatchNumber))
            {
                return BadRequest(new { error = "BATCH_REQUIRED", message = "Batch number is mandatory for all shipped medicines." });
            }

            if (item.ExpiryDate <= DateTime.UtcNow.AddDays(30))
            {
                return BadRequest(new
                {
                    error = "EXPIRY_TOO_SHORT",
                    message = $"Batch '{item.BatchNumber}' expiry date must be at least 30 days in the future for clinical safety."
                });
            }

            if (item.ManufacturingDate.HasValue && item.ManufacturingDate.Value > DateTime.UtcNow)
            {
                return BadRequest(new
                {
                    error = "INVALID_MANUFACTURING_DATE",
                    message = $"Batch '{item.BatchNumber}' manufacturing date cannot be in the future."
                });
            }
        }

        // Create authoritative Delivery in Dispatched state
        // INVARIANT: Inventory is NOT increased, and goods are NOT marked Received!
        var delivery = new Delivery
        {
            Id = Guid.NewGuid(),
            SourceType = DeliverySourceType.Procurement,
            PurchaseOrderId = po.Id,
            DestinationFacilityId = po.FacilityId,
            Status = DeliveryStatus.Dispatched,
            TrackingNumber = trimmedTracking,
            RoutingProvider = request.CarrierName.Trim(),
            DispatchedAt = DateTime.UtcNow,
            ExpectedAt = request.EstimatedDeliveryDate,
            Notes = $"ASN submitted by supplier: Carrier={request.CarrierName.Trim()}. Batches={string.Join(", ", request.Items.Select(i => i.BatchNumber))}. {request.Notes}".Trim(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _dbContext.Deliveries.Add(delivery);
        await _dbContext.SaveChangesAsync(cancellationToken);

        if (_auditService != null)
        {
            await _auditService.LogAsync(
                action: "SUPPLIER_ASN_SUBMITTED",
                resourceType: "Delivery",
                resourceId: delivery.Id.ToString(),
                outcome: "SUCCESS",
                details: new
                {
                    PurchaseOrderId = po.Id,
                    DeliveryId = delivery.Id,
                    TrackingNumber = delivery.TrackingNumber,
                    Carrier = delivery.RoutingProvider,
                    EstimatedDelivery = delivery.ExpectedAt,
                    ItemsCount = request.Items.Count,
                    Batches = request.Items.Select(i => new { i.MedicineId, i.BatchNumber, i.Quantity, i.ExpiryDate })
                },
                actorEmail: _currentUserService.Email,
                actorRole: "SupplierOfficer",
                cancellationToken: cancellationToken);
        }

        var response = new AsnSubmissionResponse(
            delivery.Id,
            po.Id,
            delivery.TrackingNumber!,
            delivery.RoutingProvider!,
            delivery.Status.ToString(),
            delivery.DispatchedAt!.Value,
            delivery.ExpectedAt!.Value,
            request.Items.Count,
            "Advance Shipping Notice submitted successfully. Goods will await physical receiving and inspection upon arrival.");

        return Ok(response);
    }

    [HttpGet("deliveries")]
    public async Task<ActionResult<IReadOnlyList<SupplierDeliverySummaryResponse>>> GetDeliveries(
        CancellationToken cancellationToken)
    {
        var supplierId = ResolveAuthorizedSupplierId();
        if (!supplierId.HasValue && !_currentUserService.IsGlobalScope)
        {
            return Forbid();
        }

        var query = _dbContext.Deliveries
            .AsNoTracking()
            .Include(d => d.PurchaseOrder)
            .Where(d => d.PurchaseOrderId != null && d.SourceType == DeliverySourceType.Procurement);

        if (supplierId.HasValue)
        {
            query = query.Where(d => d.PurchaseOrder!.SupplierId == supplierId.Value);
        }

        var deliveries = await query
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => new SupplierDeliverySummaryResponse(
                d.Id,
                d.TrackingNumber,
                d.RoutingProvider,
                d.Status.ToString(),
                d.DispatchedAt,
                d.ExpectedAt,
                d.DeliveredAt,
                d.Notes))
            .ToListAsync(cancellationToken);

        return Ok(deliveries);
    }
}
