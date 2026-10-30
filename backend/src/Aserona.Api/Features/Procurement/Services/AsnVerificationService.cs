using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Procurement.Services;

public sealed class AsnVerificationService : IAsnVerificationService
{
    private readonly AseronaDbContext _db;
    private readonly InventoryService _inventoryService;
    private readonly ILogger<AsnVerificationService> _logger;

    public AsnVerificationService(
        AseronaDbContext db,
        InventoryService inventoryService,
        ILogger<AsnVerificationService> logger)
    {
        _db = db;
        _inventoryService = inventoryService;
        _logger = logger;
    }

    public async Task<AsnVerificationResultDto> VerifyAsnShipmentAsync(
        string trackingNumber,
        IReadOnlyList<ScannedAsnItemDto>? scannedItems = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(trackingNumber))
        {
            throw new ArgumentException("Tracking number is required.", nameof(trackingNumber));
        }

        var trimmed = trackingNumber.Trim();
        var delivery = await _db.Deliveries
            .AsNoTracking()
            .Include(d => d.PurchaseOrder)
                .ThenInclude(po => po!.Items)
            .Include(d => d.DestinationFacility)
            .FirstOrDefaultAsync(d => d.TrackingNumber == trimmed || d.Id.ToString() == trimmed, cancellationToken);

        if (delivery == null)
        {
            throw new KeyNotFoundException($"No ASN delivery found matching tracking number or identifier '{trackingNumber}'.");
        }

        var po = delivery.PurchaseOrder;
        if (po == null)
        {
            throw new InvalidOperationException($"Delivery '{delivery.Id}' is not associated with an authoritative purchase order.");
        }

        var supplier = await _db.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == po.SupplierId, cancellationToken);
        var destination = delivery.DestinationFacility ?? await _db.Facilities.AsNoTracking().FirstOrDefaultAsync(f => f.Id == po.FacilityId, cancellationToken);

        var medicineIds = po.Items.Select(i => i.MedicineId).Distinct().ToList();
        var medicines = await _db.Medicines
            .AsNoTracking()
            .Where(m => medicineIds.Contains(m.Id))
            .ToDictionaryAsync(m => m.Id, cancellationToken);

        var discrepancies = new List<AsnDiscrepancyDto>();
        var verifiedItems = new List<AsnVerifiedItemDto>();
        var scannedList = scannedItems ?? Array.Empty<ScannedAsnItemDto>();

        // 1. Check duplicate scans
        var scanGroups = scannedList.GroupBy(s => new { s.MedicineId, Batch = s.BatchNumber.Trim().ToUpperInvariant() });
        foreach (var group in scanGroups.Where(g => g.Count() > 1))
        {
            discrepancies.Add(new AsnDiscrepancyDto(
                MedicineId: group.Key.MedicineId,
                MedicineName: medicines.TryGetValue(group.Key.MedicineId, out var m) ? m.Name : "Unknown Medicine",
                DiscrepancyType: AsnDiscrepancyType.DuplicateScan,
                Expected: "Single unique batch scan entry",
                Actual: $"{group.Count()} scans for batch {group.Key.Batch}",
                Severity: "WARNING",
                Description: $"Batch {group.Key.Batch} was scanned {group.Count()} times. Quantities will be aggregated."));
        }

        // Aggregate scanned quantities by medicine and batch
        var aggregatedScans = scannedList
            .GroupBy(s => new { s.MedicineId, Batch = s.BatchNumber.Trim().ToUpperInvariant() })
            .Select(g => new
            {
                g.Key.MedicineId,
                BatchNumber = g.Key.Batch,
                TotalScanned = g.Sum(x => x.ScannedQuantity),
                ExpiryDateUtc = g.First().ExpiryDateUtc,
                ManufacturingDateUtc = g.First().ManufacturingDateUtc
            })
            .ToList();

        // 2. Check for unexpected items in scans that are NOT on the Purchase Order
        foreach (var scan in aggregatedScans)
        {
            var poItem = po.Items.FirstOrDefault(i => i.MedicineId == scan.MedicineId);
            if (poItem == null)
            {
                discrepancies.Add(new AsnDiscrepancyDto(
                    MedicineId: scan.MedicineId,
                    MedicineName: medicines.TryGetValue(scan.MedicineId, out var med) ? med.Name : "Unlisted Item",
                    DiscrepancyType: AsnDiscrepancyType.UnexpectedItem,
                    Expected: "0 units on PO",
                    Actual: $"{scan.TotalScanned} units scanned (Batch {scan.BatchNumber})",
                    Severity: "CRITICAL",
                    Description: "Scanned item was not ordered on this purchase order. Must not be received into inventory without authorization."));
            }

            // Check expiry date
            if (scan.ExpiryDateUtc <= DateTime.UtcNow)
            {
                discrepancies.Add(new AsnDiscrepancyDto(
                    MedicineId: scan.MedicineId,
                    MedicineName: medicines.TryGetValue(scan.MedicineId, out var med) ? med.Name : "Item",
                    DiscrepancyType: AsnDiscrepancyType.ExpiredBatch,
                    Expected: "Valid future expiry date",
                    Actual: $"Expired on {scan.ExpiryDateUtc:yyyy-MM-dd}",
                    Severity: "CRITICAL",
                    Description: $"Batch {scan.BatchNumber} is already expired and cannot be accepted."));
            }
        }

        // 3. Compare each PO item against scanned items
        foreach (var poItem in po.Items)
        {
            medicines.TryGetValue(poItem.MedicineId, out var med);
            var medName = med?.Name ?? "Medicine";
            var medCode = med?.Code ?? "MED";

            var itemScans = aggregatedScans.Where(s => s.MedicineId == poItem.MedicineId).ToList();
            var totalScanned = itemScans.Sum(s => s.TotalScanned);

            bool itemHasDiscrepancy = false;

            if (scannedList.Count > 0)
            {
                if (totalScanned == 0)
                {
                    itemHasDiscrepancy = true;
                    discrepancies.Add(new AsnDiscrepancyDto(
                        MedicineId: poItem.MedicineId,
                        MedicineName: medName,
                        DiscrepancyType: AsnDiscrepancyType.MissingItem,
                        Expected: $"{poItem.RequestedQuantity} units",
                        Actual: "0 units scanned",
                        Severity: "CRITICAL",
                        Description: $"Item '{medName}' is ordered on the PO but missing from the physical shipment scans."));
                }
                else if (totalScanned != poItem.RequestedQuantity)
                {
                    itemHasDiscrepancy = true;
                    discrepancies.Add(new AsnDiscrepancyDto(
                        MedicineId: poItem.MedicineId,
                        MedicineName: medName,
                        DiscrepancyType: AsnDiscrepancyType.QuantityMismatch,
                        Expected: $"{poItem.RequestedQuantity} units",
                        Actual: $"{totalScanned} units",
                        Severity: totalScanned < poItem.RequestedQuantity ? "WARNING" : "CRITICAL",
                        Description: totalScanned < poItem.RequestedQuantity
                            ? $"Short shipment: Scanned {totalScanned} units of {poItem.RequestedQuantity} ordered."
                            : $"Over shipment: Scanned {totalScanned} units exceeds {poItem.RequestedQuantity} ordered."));
                }
            }

            foreach (var scan in itemScans)
            {
                verifiedItems.Add(new AsnVerifiedItemDto(
                    MedicineId: poItem.MedicineId,
                    MedicineCode: medCode,
                    MedicineName: medName,
                    BatchNumber: scan.BatchNumber,
                    ExpiryDateUtc: scan.ExpiryDateUtc,
                    ManufacturingDateUtc: scan.ManufacturingDateUtc,
                    ExpectedQuantity: poItem.RequestedQuantity,
                    ScannedQuantity: scan.TotalScanned,
                    HasDiscrepancy: itemHasDiscrepancy));
            }

            if (itemScans.Count == 0)
            {
                verifiedItems.Add(new AsnVerifiedItemDto(
                    MedicineId: poItem.MedicineId,
                    MedicineCode: medCode,
                    MedicineName: medName,
                    BatchNumber: "AWAITING_SCAN",
                    ExpiryDateUtc: DateTime.UtcNow.AddMonths(12),
                    ManufacturingDateUtc: DateTime.UtcNow,
                    ExpectedQuantity: poItem.RequestedQuantity,
                    ScannedQuantity: 0,
                    HasDiscrepancy: scannedList.Count > 0));
            }
        }

        var isMatching = discrepancies.Count(d => d.Severity == "CRITICAL") == 0;
        var canReceive = isMatching && scannedList.Count > 0;

        return new AsnVerificationResultDto(
            DeliveryId: delivery.Id,
            PurchaseOrderId: po.Id,
            TrackingNumber: delivery.TrackingNumber ?? string.Empty,
            SupplierId: supplier?.Id ?? Guid.Empty,
            SupplierName: supplier?.Name ?? "Healthcare Supplier",
            FacilityId: destination?.Id ?? Guid.Empty,
            FacilityName: destination?.Name ?? "Healthcare Facility",
            DeliveryStatus: delivery.Status.ToString(),
            IsMatching: isMatching,
            CanReceive: canReceive,
            Discrepancies: discrepancies,
            Items: verifiedItems,
            VerifiedAtUtc: DateTime.UtcNow);
    }

    public async Task<ConfirmAsnReceiptResponse> ConfirmPhysicalReceivingAsync(
        ConfirmAsnReceiptRequest request,
        Guid receivingUserId,
        string role,
        CancellationToken cancellationToken = default)
    {
        // Governance rule: Supplier cannot confirm physical receiving on hospital inventory!
        var isSupplier = role is "Supplier" or "SupplierOfficer" or "SUPPLIER_OFFICER";
        if (isSupplier)
        {
            throw new UnauthorizedAccessException("Forbidden: Suppliers cannot confirm physical goods receipt into hospital inventory. Physical receiving must be confirmed by authorized hospital staff.");
        }

        var delivery = await _db.Deliveries
            .Include(d => d.PurchaseOrder)
                .ThenInclude(po => po!.Items)
            .FirstOrDefaultAsync(d => d.Id == request.DeliveryId, cancellationToken);

        if (delivery == null)
        {
            throw new KeyNotFoundException($"Delivery '{request.DeliveryId}' not found.");
        }

        var po = delivery.PurchaseOrder;
        if (po == null)
        {
            throw new InvalidOperationException("Delivery is not linked to an active purchase order.");
        }

        if (delivery.Status == DeliveryStatus.Delivered)
        {
            throw new InvalidOperationException($"Shipment under tracking '{delivery.TrackingNumber}' has already been received and confirmed.");
        }

        if (request.ReceivedItems == null || request.ReceivedItems.Count == 0)
        {
            throw new ArgumentException("At least one physical item must be confirmed for receiving.", nameof(request.ReceivedItems));
        }

        int totalUnits = 0;
        int batchCount = 0;

        // Process each verified physical item through the authoritative InventoryService
        foreach (var item in request.ReceivedItems)
        {
            if (item.ScannedQuantity <= 0)
            {
                continue;
            }

            if (item.ExpiryDateUtc <= DateTime.UtcNow)
            {
                throw new InvalidOperationException($"Cannot receive expired batch '{item.BatchNumber}'.");
            }

            var receiveReq = new ReceiveStockRequest(
                MedicineId: item.MedicineId,
                FacilityId: po.FacilityId,
                BatchNumber: item.BatchNumber.Trim().ToUpperInvariant(),
                Quantity: item.ScannedQuantity,
                ExpiryDateUtc: item.ExpiryDateUtc,
                ManufacturingDateUtc: item.ManufacturingDateUtc);

            await _inventoryService.ReceiveAsync(receiveReq, cancellationToken);

            totalUnits += item.ScannedQuantity;
            batchCount++;
        }

        // Update Delivery and PO authoritative lifecycle
        delivery.Status = DeliveryStatus.Delivered;
        delivery.DeliveredAt = DateTime.UtcNow;
        delivery.Notes = $"[Physical Receiving Confirmed] {request.InspectionNotes}";

        po.Status = PurchaseOrderStatus.Received;
        po.ReceivedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Physical ASN receipt confirmed for Delivery {DeliveryId}, PO {POId}. Received {Units} units across {Batches} batches by user {User}.",
            delivery.Id, po.Id, totalUnits, batchCount, receivingUserId);

        return new ConfirmAsnReceiptResponse(
            DeliveryId: delivery.Id,
            PurchaseOrderId: po.Id,
            Status: "DELIVERED",
            ReceivedBatchesCount: batchCount,
            TotalUnitsReceived: totalUnits,
            Message: $"Physical receiving confirmed successfully. {totalUnits} units booked into hospital inventory across {batchCount} batches.",
            ReceivedAtUtc: DateTime.UtcNow);
    }
}
