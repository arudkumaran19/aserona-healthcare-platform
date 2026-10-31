using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Traceability.Enums;
using Aserona.Api.Features.Traceability.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Traceability.Services;

public sealed class TraceabilityService(AseronaDbContext db) : ITraceabilityService
{
    public async Task<TradeItem> CreateTradeItemAsync(
        Guid medicineId,
        string gtin,
        string packagingLevel,
        int unitsPerPackage,
        bool isSerialized,
        string? description,
        CancellationToken ct = default)
    {
        string canonicalGtin = Gs1Validator.ToGtin14(gtin);

        var medicine = await db.Medicines.FindAsync([medicineId], ct)
            ?? throw new InvalidOperationException($"Medicine with ID '{medicineId}' was not found.");

        var existing = await db.TradeItems.FirstOrDefaultAsync(x => x.Gtin == canonicalGtin, ct);
        if (existing is not null)
        {
            throw new InvalidOperationException($"A trade item with GTIN '{canonicalGtin}' is already registered.");
        }

        var tradeItem = new TradeItem
        {
            Id = Guid.NewGuid(),
            MedicineId = medicineId,
            Gtin = canonicalGtin,
            PackagingLevel = string.IsNullOrWhiteSpace(packagingLevel) ? "Unit" : packagingLevel,
            UnitsPerPackage = unitsPerPackage > 0 ? unitsPerPackage : 1,
            IsSerialized = isSerialized,
            Description = description,
            CreatedAtUtc = DateTime.UtcNow
        };

        db.TradeItems.Add(tradeItem);
        await db.SaveChangesAsync(ct);
        return tradeItem;
    }

    public async Task<List<SerializedProduct>> CommissionSerialsAsync(
        Guid tradeItemId,
        Guid medicineBatchId,
        List<string> serialNumbers,
        Guid facilityId,
        CancellationToken ct = default)
    {
        if (serialNumbers == null || serialNumbers.Count == 0)
        {
            throw new ArgumentException("At least one serial number must be provided for commissioning.", nameof(serialNumbers));
        }

        var tradeItem = await db.TradeItems.FindAsync([tradeItemId], ct)
            ?? throw new InvalidOperationException($"Trade item with ID '{tradeItemId}' was not found.");

        var batch = await db.MedicineBatches.FindAsync([medicineBatchId], ct)
            ?? throw new InvalidOperationException($"Medicine batch with ID '{medicineBatchId}' was not found.");

        var facility = await db.Facilities.FindAsync([facilityId], ct)
            ?? throw new InvalidOperationException($"Facility with ID '{facilityId}' was not found.");

        // Check for duplicates within incoming request
        var distinctSerials = serialNumbers.Select(s => s.Trim()).Where(s => !string.IsNullOrEmpty(s)).Distinct().ToList();
        if (distinctSerials.Count != serialNumbers.Count)
        {
            throw new InvalidOperationException("Duplicate serial numbers detected in the commissioning batch.");
        }

        // Verify serials do not already exist for this GTIN
        var existingSerials = await db.SerializedProducts
            .Where(x => x.TradeItemId == tradeItemId && distinctSerials.Contains(x.SerialNumber))
            .Select(x => x.SerialNumber)
            .ToListAsync(ct);

        if (existingSerials.Count > 0)
        {
            throw new InvalidOperationException($"The following serial numbers are already commissioned for GTIN '{tradeItem.Gtin}': {string.Join(", ", existingSerials)}");
        }

        var result = new List<SerializedProduct>();
        var now = DateTime.UtcNow;

        foreach (var sn in distinctSerials)
        {
            var serialized = new SerializedProduct
            {
                Id = Guid.NewGuid(),
                TradeItemId = tradeItemId,
                MedicineBatchId = medicineBatchId,
                SerialNumber = sn,
                SgtinUrn = Gs1Validator.GenerateSgtinUrn(tradeItem.Gtin, sn),
                LifecycleState = SerializationLifecycleState.Commissioned,
                CurrentFacilityId = facilityId,
                CommissionedAtUtc = now,
                LastStateChangeUtc = now
            };
            db.SerializedProducts.Add(serialized);
            result.Add(serialized);
        }

        await db.SaveChangesAsync(ct);
        return result;
    }

    public async Task<LogisticsUnit> AggregateSerialsAsync(
        string sscc,
        string containerType,
        List<string> serialNumbers,
        Guid? parentLogisticsUnitId,
        Guid facilityId,
        CancellationToken ct = default)
    {
        if (!Gs1Validator.IsValidSscc(sscc))
        {
            throw new ArgumentException($"Invalid GS1 SSCC-18 identifier '{sscc}'.", nameof(sscc));
        }

        var facility = await db.Facilities.FindAsync([facilityId], ct)
            ?? throw new InvalidOperationException($"Facility with ID '{facilityId}' was not found.");

        var unit = await db.LogisticsUnits
            .Include(u => u.SerializedProducts)
            .FirstOrDefaultAsync(u => u.Sscc == sscc.Trim(), ct);

        if (unit is null)
        {
            unit = new LogisticsUnit
            {
                Id = Guid.NewGuid(),
                Sscc = sscc.Trim(),
                ContainerType = string.IsNullOrWhiteSpace(containerType) ? "Pallet" : containerType,
                Status = "Active",
                CurrentFacilityId = facilityId,
                ParentLogisticsUnitId = parentLogisticsUnitId,
                CreatedAtUtc = DateTime.UtcNow
            };
            db.LogisticsUnits.Add(unit);
        }
        else
        {
            if (unit.Status == "Disaggregated" || unit.Status == "Decommissioned")
            {
                throw new InvalidOperationException($"Logistics unit '{sscc}' is in status '{unit.Status}' and cannot receive aggregated items.");
            }
        }

        if (serialNumbers != null && serialNumbers.Count > 0)
        {
            var cleaned = serialNumbers.Select(s => s.Trim()).Distinct().ToList();
            var items = await db.SerializedProducts
                .Where(s => cleaned.Contains(s.SerialNumber))
                .ToListAsync(ct);

            foreach (var item in items)
            {
                item.CurrentLogisticsUnitId = unit.Id;
                item.LifecycleState = SerializationLifecycleState.Aggregated;
                item.LastStateChangeUtc = DateTime.UtcNow;
            }
        }

        await db.SaveChangesAsync(ct);
        return unit;
    }

    public async Task<LogisticsUnit> DisaggregateLogisticsUnitAsync(
        string sscc,
        Guid facilityId,
        CancellationToken ct = default)
    {
        var unit = await db.LogisticsUnits
            .Include(u => u.SerializedProducts)
            .Include(u => u.ChildUnits)
            .FirstOrDefaultAsync(u => u.Sscc == sscc.Trim(), ct)
            ?? throw new InvalidOperationException($"Logistics unit with SSCC '{sscc}' was not found.");

        unit.Status = "Disaggregated";
        unit.DisaggregatedAtUtc = DateTime.UtcNow;

        foreach (var item in unit.SerializedProducts)
        {
            item.CurrentLogisticsUnitId = null;
            item.LifecycleState = SerializationLifecycleState.Disaggregated;
            item.LastStateChangeUtc = DateTime.UtcNow;
        }

        foreach (var child in unit.ChildUnits)
        {
            child.ParentLogisticsUnitId = null;
        }

        await db.SaveChangesAsync(ct);
        return unit;
    }

    public async Task<SerializedProduct> TransitionLifecycleStateAsync(
        string gtin,
        string serialNumber,
        SerializationLifecycleState newState,
        Guid? facilityId,
        string? reason,
        CancellationToken ct = default)
    {
        string canonicalGtin = Gs1Validator.ToGtin14(gtin);
        var product = await db.SerializedProducts
            .Include(p => p.TradeItem)
            .FirstOrDefaultAsync(p => p.TradeItem.Gtin == canonicalGtin && p.SerialNumber == serialNumber.Trim(), ct)
            ?? throw new InvalidOperationException($"Serialized product GTIN '{canonicalGtin}' Serial '{serialNumber}' was not found.");

        if (product.LifecycleState == SerializationLifecycleState.Decommissioned && newState != SerializationLifecycleState.Decommissioned)
        {
            throw new InvalidOperationException("Decommissioned products cannot transition to active lifecycle states.");
        }

        product.LifecycleState = newState;
        product.LastStateChangeUtc = DateTime.UtcNow;
        if (facilityId.HasValue)
        {
            product.CurrentFacilityId = facilityId.Value;
        }

        if (newState == SerializationLifecycleState.Decommissioned)
        {
            product.DecommissionReason = reason ?? "Decommissioned per authorized request";
        }
        else if (newState == SerializationLifecycleState.Quarantined)
        {
            product.DecommissionReason = reason ?? "Quarantined for investigation";
        }

        await db.SaveChangesAsync(ct);
        return product;
    }

    public async Task<SerializedProduct?> GetSerializedProductTraceAsync(
        string gtin,
        string serialNumber,
        CancellationToken ct = default)
    {
        if (!Gs1Validator.IsValidGtin(gtin)) return null;
        string canonicalGtin = Gs1Validator.ToGtin14(gtin);

        return await db.SerializedProducts
            .AsNoTracking()
            .Include(p => p.TradeItem)
                .ThenInclude(t => t.Medicine)
            .Include(p => p.MedicineBatch)
            .Include(p => p.CurrentFacility)
            .Include(p => p.CurrentLogisticsUnit)
            .FirstOrDefaultAsync(p => p.TradeItem.Gtin == canonicalGtin && p.SerialNumber == serialNumber.Trim(), ct);
    }

    public async Task<LogisticsUnit?> GetLogisticsUnitContentsAsync(
        string sscc,
        CancellationToken ct = default)
    {
        return await db.LogisticsUnits
            .AsNoTracking()
            .Include(u => u.CurrentFacility)
            .Include(u => u.ChildUnits)
            .Include(u => u.SerializedProducts)
                .ThenInclude(p => p.TradeItem)
                    .ThenInclude(t => t.Medicine)
            .Include(u => u.SerializedProducts)
                .ThenInclude(p => p.MedicineBatch)
            .FirstOrDefaultAsync(u => u.Sscc == sscc.Trim(), ct);
    }

    public async Task<ProductVerificationResult> VerifyProductAsync(
        string gtin,
        string? batchNumber,
        DateTime? expiryDate,
        string? serialNumber,
        CancellationToken ct = default)
    {
        if (!Gs1Validator.IsValidGtin(gtin))
        {
            return new ProductVerificationResult(
                false, "INVALID_GTIN", null, gtin, batchNumber, expiryDate, serialNumber, null, null,
                "Provided GTIN fails GS1 Mod-10 check-digit validation.");
        }

        string canonicalGtin = Gs1Validator.ToGtin14(gtin);
        var tradeItem = await db.TradeItems
            .AsNoTracking()
            .Include(t => t.Medicine)
            .FirstOrDefaultAsync(t => t.Gtin == canonicalGtin, ct);

        if (tradeItem is null)
        {
            return new ProductVerificationResult(
                false, "UNKNOWN_PRODUCT", null, canonicalGtin, batchNumber, expiryDate, serialNumber, null, null,
                $"GTIN '{canonicalGtin}' is not registered in the authoritative catalog.");
        }

        // Verify Batch if supplied
        MedicineBatch? batch = null;
        if (!string.IsNullOrWhiteSpace(batchNumber))
        {
            batch = await db.MedicineBatches
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.MedicineId == tradeItem.MedicineId && b.BatchNumber == batchNumber.Trim(), ct);

            if (batch is null)
            {
                return new ProductVerificationResult(
                    false, "UNKNOWN_BATCH", tradeItem.Medicine.Name, canonicalGtin, batchNumber, expiryDate, serialNumber, null, null,
                    $"Batch '{batchNumber}' does not exist for {tradeItem.Medicine.Name}. Potential suspect product.");
            }

            if (batch.IsQuarantined)
            {
                return new ProductVerificationResult(
                    false, "BATCH_QUARANTINED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, expiryDate, serialNumber, null, null,
                    $"Batch '{batchNumber}' is under active quarantine ({batch.QuarantineReason ?? "Thermal excursion / hold"}).");
            }

            if (batch.ExpiryDateUtc < DateTime.UtcNow)
            {
                return new ProductVerificationResult(
                    false, "BATCH_EXPIRED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, batch.ExpiryDateUtc, serialNumber, null, null,
                    $"Batch '{batchNumber}' expired on {batch.ExpiryDateUtc:yyyy-MM-dd}.");
            }
        }

        // Verify Serial if supplied
        if (!string.IsNullOrWhiteSpace(serialNumber))
        {
            var serialized = await db.SerializedProducts
                .AsNoTracking()
                .Include(s => s.CurrentFacility)
                .FirstOrDefaultAsync(s => s.TradeItemId == tradeItem.Id && s.SerialNumber == serialNumber.Trim(), ct);

            if (serialized is null)
            {
                return new ProductVerificationResult(
                    false, "UNCOMMISSIONED_SERIAL", tradeItem.Medicine.Name, canonicalGtin, batchNumber, expiryDate, serialNumber, null, null,
                    $"Serial number '{serialNumber}' was not commissioned by the authorized manufacturer for GTIN '{canonicalGtin}'. Suspect counterfeit alert.");
            }

            if (serialized.LifecycleState == SerializationLifecycleState.Decommissioned)
            {
                return new ProductVerificationResult(
                    false, "DECOMMISSIONED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, expiryDate, serialNumber, serialized.LifecycleState, serialized.CurrentFacility?.Name,
                    $"Serial number '{serialNumber}' has already been decommissioned ({serialized.DecommissionReason ?? "Destroyed / dispensed"}).");
            }

            if (serialized.LifecycleState == SerializationLifecycleState.Recalled)
            {
                return new ProductVerificationResult(
                    false, "RECALLED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, expiryDate, serialNumber, serialized.LifecycleState, serialized.CurrentFacility?.Name,
                    $"Serial number '{serialNumber}' is subject to an active manufacturer recall.");
            }

            return new ProductVerificationResult(
                true, "VERIFIED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, batch?.ExpiryDateUtc ?? expiryDate, serialNumber, serialized.LifecycleState, serialized.CurrentFacility?.Name,
                "Product verification successful: Authenticated against manufacturer serialization register.");
        }

        return new ProductVerificationResult(
            true, "TRADE_ITEM_VERIFIED", tradeItem.Medicine.Name, canonicalGtin, batchNumber, batch?.ExpiryDateUtc ?? expiryDate, null, null, null,
            "Product GTIN and batch record verified in authoritative catalog.");
    }
}

