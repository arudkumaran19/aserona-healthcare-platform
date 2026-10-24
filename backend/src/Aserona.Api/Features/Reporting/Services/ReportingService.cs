using System.Text;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Demand.Models;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Features.Redistribution.Models;
using Aserona.Api.Features.Reporting.DTOs;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Reporting.Services;

public sealed class ReportingService
{
    private readonly AseronaDbContext _db;

    public ReportingService(AseronaDbContext db)
    {
        _db = db;
    }

    public async Task<OperationalSummaryReport> GetOperationalSummaryAsync(
        Guid? facilityId,
        IReadOnlyList<Guid>? authorizedFacilityIds,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var balQuery = _db.InventoryBalances
            .AsNoTracking()
            .Include(b => b.Medicine)
            .Include(b => b.Facility)
            .Where(b => b.Facility.IsActive && b.Medicine.IsActive);

        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            balQuery = balQuery.Where(b => authorizedFacilityIds.Contains(b.FacilityId));
        }

        if (facilityId.HasValue)
        {
            balQuery = balQuery.Where(b => b.FacilityId == facilityId.Value);
        }

        var balances = await balQuery.ToListAsync(cancellationToken);

        string? facilityName = null;
        if (facilityId.HasValue)
        {
            var fac = await _db.Facilities.AsNoTracking().FirstOrDefaultAsync(f => f.Id == facilityId.Value, cancellationToken);
            facilityName = fac?.Name;
        }

        int totalMedicines = balances.Select(b => b.MedicineId).Distinct().Count();
        int totalOnHand = balances.Sum(b => b.QuantityOnHand);
        int totalReserved = balances.Sum(b => b.QuantityReserved);
        int availableStock = Math.Max(0, totalOnHand - totalReserved);
        int lowStockCount = balances.Count(b => b.QuantityOnHand < b.Medicine.MinimumStockLevel);

        var shortageQuery = _db.ShortageAlerts
            .AsNoTracking()
            .Where(s => s.RiskLevel == "HIGH" && s.Status != "RESOLVED" && s.Status != "DISMISSED");

        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            shortageQuery = shortageQuery.Where(s => authorizedFacilityIds.Contains(s.FacilityId));
        }
        if (facilityId.HasValue)
        {
            shortageQuery = shortageQuery.Where(s => s.FacilityId == facilityId.Value);
        }
        int criticalShortages = await shortageQuery.CountAsync(cancellationToken);

        var batchQuery = _db.MedicineBatches
            .AsNoTracking()
            .Where(b => b.ExpiryDateUtc <= now.AddDays(90) && b.QuantityOnHand > 0);

        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            batchQuery = batchQuery.Where(b => authorizedFacilityIds.Contains(b.FacilityId));
        }
        if (facilityId.HasValue)
        {
            batchQuery = batchQuery.Where(b => b.FacilityId == facilityId.Value);
        }
        int expiringBatches = await batchQuery.CountAsync(cancellationToken);

        var transferQuery = _db.TransferRequests.AsNoTracking();
        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            transferQuery = transferQuery.Where(t => 
                (t.SourceFacilityId.HasValue && authorizedFacilityIds.Contains(t.SourceFacilityId.Value)) ||
                authorizedFacilityIds.Contains(t.DestinationFacilityId));
        }
        if (facilityId.HasValue)
        {
            transferQuery = transferQuery.Where(t => 
                (t.SourceFacilityId.HasValue && t.SourceFacilityId.Value == facilityId.Value) ||
                t.DestinationFacilityId == facilityId.Value);
        }

        var transfers = await transferQuery.ToListAsync(cancellationToken);
        int activeTransfers = transfers.Count(t => 
            t.Status != TransferStatus.Received && 
            t.Status != TransferStatus.Cancelled && 
            t.Status != TransferStatus.Rejected);
        int completedTransfers = transfers.Count(t => t.Status == TransferStatus.Received);

        var poQuery = _db.PurchaseOrders.AsNoTracking();
        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            poQuery = poQuery.Where(p => authorizedFacilityIds.Contains(p.FacilityId));
        }
        if (facilityId.HasValue)
        {
            poQuery = poQuery.Where(p => p.FacilityId == facilityId.Value);
        }
        var purchaseOrders = await poQuery.ToListAsync(cancellationToken);
        int pendingPOs = purchaseOrders.Count(p => 
            p.Status == PurchaseOrderStatus.Draft || 
            p.Status == PurchaseOrderStatus.PendingApproval || 
            p.Status == PurchaseOrderStatus.Approved);

        var caveats = new List<string>
        {
            "Inventory aggregates derived from verified operational balance records.",
            "Expiry risk reflects active non-zero batches expiring within 90 days.",
            "Shortage risks exclude resolved or dismissed alerts."
        };

        return new OperationalSummaryReport(
            FacilityId: facilityId,
            FacilityName: facilityName,
            GeneratedAtUtc: DateTimeOffset.UtcNow,
            ReportingPeriod: "Current Operational State",
            TotalMedicinesTracked: totalMedicines,
            TotalStockOnHand: totalOnHand,
            TotalStockReserved: totalReserved,
            AvailableStock: availableStock,
            CriticalShortagesCount: criticalShortages,
            LowStockCount: lowStockCount,
            ExpiringBatchesCount: expiringBatches,
            ActiveTransferRequests: activeTransfers,
            CompletedTransferRequests: completedTransfers,
            PendingProcurementOrders: pendingPOs,
            DataFreshness: "Real-time authoritative backend snapshot",
            Caveats: caveats);
    }

    public async Task<IReadOnlyList<InventoryReportRow>> GetInventoryReportRowsAsync(
        ReportFilter filter,
        IReadOnlyList<Guid>? authorizedFacilityIds,
        CancellationToken cancellationToken = default)
    {
        var query = _db.InventoryBalances
            .AsNoTracking()
            .Include(b => b.Medicine)
            .Include(b => b.Facility)
            .Where(b => b.Facility.IsActive && b.Medicine.IsActive);

        if (authorizedFacilityIds != null && authorizedFacilityIds.Count > 0)
        {
            query = query.Where(b => authorizedFacilityIds.Contains(b.FacilityId));
        }

        if (filter.FacilityId.HasValue)
        {
            query = query.Where(b => b.FacilityId == filter.FacilityId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim().ToLower();
            query = query.Where(b => b.Medicine.Name.ToLower().Contains(search) || b.Facility.Name.ToLower().Contains(search));
        }

        int limit = Math.Clamp(filter.Limit, 1, 5000);
        var balances = await query.OrderBy(b => b.Medicine.Name).Take(limit).ToListAsync(cancellationToken);

        var medicineIds = balances.Select(b => b.MedicineId).Distinct().ToList();
        var facilityIds = balances.Select(b => b.FacilityId).Distinct().ToList();

        var batches = await _db.MedicineBatches
            .AsNoTracking()
            .Where(b => medicineIds.Contains(b.MedicineId) && facilityIds.Contains(b.FacilityId) && b.QuantityOnHand > 0)
            .Select(b => new { b.MedicineId, b.FacilityId })
            .ToListAsync(cancellationToken);

        var batchCountLookup = batches
            .GroupBy(b => (b.MedicineId, b.FacilityId))
            .ToDictionary(g => g.Key, g => g.Count());

        var rows = new List<InventoryReportRow>();
        foreach (var b in balances)
        {
            int avail = Math.Max(0, b.QuantityOnHand - b.QuantityReserved);
            string status;
            if (b.QuantityOnHand <= 0)
                status = "STOCKOUT";
            else if (b.QuantityOnHand < b.Medicine.MinimumStockLevel / 2)
                status = "CRITICAL";
            else if (b.QuantityOnHand < b.Medicine.MinimumStockLevel)
                status = "LOW";
            else if (b.QuantityOnHand > b.Medicine.MinimumStockLevel * 3)
                status = "SURPLUS";
            else
                status = "ADEQUATE";

            if (!string.IsNullOrWhiteSpace(filter.Status) && 
                !string.Equals(status, filter.Status, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            int batchCount = batchCountLookup.TryGetValue((b.MedicineId, b.FacilityId), out var bc) ? bc : 0;

            rows.Add(new InventoryReportRow(
                MedicineId: b.MedicineId,
                MedicineName: b.Medicine.Name,
                FacilityId: b.FacilityId,
                FacilityName: b.Facility.Name,
                QuantityOnHand: b.QuantityOnHand,
                QuantityReserved: b.QuantityReserved,
                AvailableQuantity: avail,
                MinimumStockLevel: b.Medicine.MinimumStockLevel,
                Status: status,
                ActiveBatchCount: batchCount));
        }

        return rows;
    }

    public async Task<byte[]> ExportInventoryCsvAsync(
        ReportFilter filter,
        IReadOnlyList<Guid>? authorizedFacilityIds,
        CancellationToken cancellationToken = default)
    {
        var rows = await GetInventoryReportRowsAsync(filter, authorizedFacilityIds, cancellationToken);

        var sb = new StringBuilder();
        sb.AppendLine("MedicineName,FacilityName,QuantityOnHand,QuantityReserved,AvailableQuantity,MinimumStockLevel,Status,ActiveBatchCount");

        foreach (var r in rows)
        {
            sb.AppendLine($"\"{EscapeCsvField(r.MedicineName)}\",\"{EscapeCsvField(r.FacilityName)}\",{r.QuantityOnHand},{r.QuantityReserved},{r.AvailableQuantity},{r.MinimumStockLevel},\"{EscapeCsvField(r.Status)}\",{r.ActiveBatchCount}");
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }

    public static string EscapeCsvField(string? val)
    {
        if (string.IsNullOrEmpty(val)) return "";
        var s = val;
        if (s.StartsWith('=') || s.StartsWith('+') || s.StartsWith('-') || s.StartsWith('@') || s.StartsWith('\t') || s.StartsWith('\r'))
        {
            s = "'" + s;
        }
        return s.Replace("\"", "\"\"");
    }
}
