using Aserona.Api.Features.Procurement.DTOs;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Procurement.Services;

public sealed class SupplierService
{
    private readonly AseronaDbContext _dbContext;

    public SupplierService(AseronaDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<SupplierResponse>> GetAllAsync(
        string? search = null,
        bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.Suppliers.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var trimmedSearch = search.Trim();
            query = query.Where(s =>
                EF.Functions.Like(s.Name, $"%{trimmedSearch}%") ||
                EF.Functions.Like(s.ContactPerson, $"%{trimmedSearch}%") ||
                EF.Functions.Like(s.Email, $"%{trimmedSearch}%"));
        }

        if (isActive.HasValue)
        {
            query = query.Where(s => s.IsActive == isActive.Value);
        }

        return await query
            .OrderBy(supplier => supplier.Name)
            .Select(supplier => new SupplierResponse(
                supplier.Id,
                supplier.Name,
                supplier.ContactPerson,
                supplier.Email,
                supplier.Phone,
                supplier.Address,
                supplier.LeadTimeDays,
                supplier.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<SupplierResponse?> GetByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        return await _dbContext.Suppliers
            .AsNoTracking()
            .Where(supplier => supplier.Id == id)
            .Select(supplier => new SupplierResponse(
                supplier.Id,
                supplier.Name,
                supplier.ContactPerson,
                supplier.Email,
                supplier.Phone,
                supplier.Address,
                supplier.LeadTimeDays,
                supplier.IsActive))
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<SupplierResponse> CreateAsync(
        SupplierRequest request,
        CancellationToken cancellationToken = default)
    {
        Validators.ProcurementValidator.ValidateSupplier(request);

        var supplier = new Supplier
        {
            Id = Guid.NewGuid(),
            Name = request.Name.Trim(),
            ContactPerson = request.ContactPerson.Trim(),
            Email = request.Email.Trim(),
            Phone = request.Phone.Trim(),
            Address = request.Address.Trim(),
            LeadTimeDays = request.LeadTimeDays,
            IsActive = request.IsActive
        };

        _dbContext.Suppliers.Add(supplier);

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new SupplierResponse(
            supplier.Id,
            supplier.Name,
            supplier.ContactPerson,
            supplier.Email,
            supplier.Phone,
            supplier.Address,
            supplier.LeadTimeDays,
            supplier.IsActive);
    }

    public async Task<SupplierResponse?> UpdateAsync(
        Guid id,
        SupplierRequest request,
        CancellationToken cancellationToken = default)
    {
        Validators.ProcurementValidator.ValidateSupplier(request);

        var supplier = await _dbContext.Suppliers
            .SingleOrDefaultAsync(
                supplier => supplier.Id == id,
                cancellationToken);

        if (supplier is null)
        {
            return null;
        }

        supplier.Name = request.Name.Trim();
        supplier.ContactPerson = request.ContactPerson.Trim();
        supplier.Email = request.Email.Trim();
        supplier.Phone = request.Phone.Trim();
        supplier.Address = request.Address.Trim();
        supplier.LeadTimeDays = request.LeadTimeDays;
        supplier.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new SupplierResponse(
            supplier.Id,
            supplier.Name,
            supplier.ContactPerson,
            supplier.Email,
            supplier.Phone,
            supplier.Address,
            supplier.LeadTimeDays,
            supplier.IsActive);
    }

    public async Task<SupplierPerformanceResponse?> GetPerformanceAsync(
        Guid supplierId,
        CancellationToken cancellationToken = default)
    {
        var supplier = await _dbContext.Suppliers
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == supplierId, cancellationToken);

        if (supplier is null)
        {
            return null;
        }

        var orders = await _dbContext.PurchaseOrders
            .AsNoTracking()
            .Include(po => po.Deliveries)
            .Where(po => po.SupplierId == supplierId)
            .ToListAsync(cancellationToken);

        int totalOrders = orders.Count;
        int cancelledOrders = orders.Count(o => o.Status == Domain.Enums.PurchaseOrderStatus.Rejected);
        int receivedOrders = orders.Count(o => o.Status == Domain.Enums.PurchaseOrderStatus.Received);

        var deliveredDeliveries = orders
            .SelectMany(o => o.Deliveries)
            .Where(d => d.Status == Domain.Enums.DeliveryStatus.Delivered && d.DeliveredAt.HasValue)
            .ToList();

        int completedDeliveries = deliveredDeliveries.Count;
        int onTimeDeliveries = 0;
        var leadTimes = new List<double>();

        foreach (var delivery in deliveredDeliveries)
        {
            var po = orders.First(o => o.Id == delivery.PurchaseOrderId);
            DateTime? baselineExpected = delivery.ExpectedAt;
            if (!baselineExpected.HasValue && po.ApprovedAt.HasValue)
            {
                baselineExpected = po.ApprovedAt.Value.AddDays(supplier.LeadTimeDays);
            }

            if (baselineExpected.HasValue && delivery.DeliveredAt.HasValue)
            {
                if (delivery.DeliveredAt.Value <= baselineExpected.Value.AddHours(4)) // 4h grace period
                {
                    onTimeDeliveries++;
                }
            }
            else
            {
                onTimeDeliveries++;
            }

            if (po.ApprovedAt.HasValue && delivery.DeliveredAt.HasValue)
            {
                double days = (delivery.DeliveredAt.Value - po.ApprovedAt.Value).TotalDays;
                if (days >= 0)
                {
                    leadTimes.Add(days);
                }
            }
        }

        double onTimeRate = completedDeliveries > 0
            ? Math.Round((double)onTimeDeliveries / completedDeliveries, 4)
            : (totalOrders == 0 ? 1.0 : 0.0);

        double fulfillmentRate = totalOrders > 0
            ? Math.Round((double)receivedOrders / totalOrders, 4)
            : 1.0;

        double avgLeadTime = leadTimes.Count > 0
            ? Math.Round(leadTimes.Average(), 2)
            : supplier.LeadTimeDays;

        double leadTimeVariance = leadTimes.Count > 1
            ? Math.Round(leadTimes.Select(val => Math.Pow(val - avgLeadTime, 2)).Average(), 2)
            : 0.0;

        var caveats = new List<string>();
        string riskTier;

        if (totalOrders < 3 || completedDeliveries < 2)
        {
            riskTier = "INSUFFICIENT_DATA";
            caveats.Add($"Limited observation history: {totalOrders} total purchase orders and {completedDeliveries} completed deliveries recorded (minimum 3 required for statistical significance).");
        }
        else if (onTimeRate >= 0.90 && fulfillmentRate >= 0.90 && leadTimeVariance <= 4.0)
        {
            riskTier = "LOW";
        }
        else if (onTimeRate >= 0.75 && fulfillmentRate >= 0.75)
        {
            riskTier = "MEDIUM";
            if (onTimeRate < 0.90)
            {
                caveats.Add($"On-time delivery performance is {onTimeRate:P1}, below the 90% preferred target.");
            }
            if (leadTimeVariance > 4.0)
            {
                caveats.Add($"Elevated lead-time variance of {leadTimeVariance:F1} days indicates delivery unpredictability.");
            }
        }
        else
        {
            riskTier = "HIGH";
            caveats.Add($"Critical risk profile: on-time delivery rate is {onTimeRate:P1} and order fulfillment is {fulfillmentRate:P1}.");
            if (cancelledOrders > 0)
            {
                caveats.Add($"{cancelledOrders} purchase order(s) were cancelled or rejected.");
            }
        }

        if (completedDeliveries > 0 && avgLeadTime > supplier.LeadTimeDays * 1.25)
        {
            caveats.Add($"Actual average lead time ({avgLeadTime:F1} days) exceeds contracted lead time ({supplier.LeadTimeDays} days) by more than 25%.");
        }

        DateTime? lastOrderDate = orders.OrderByDescending(o => o.RequestedAt).FirstOrDefault()?.RequestedAt;

        return new SupplierPerformanceResponse(
            SupplierId: supplier.Id,
            SupplierName: supplier.Name,
            StatedLeadTimeDays: supplier.LeadTimeDays,
            TotalOrders: totalOrders,
            CompletedDeliveries: completedDeliveries,
            OnTimeDeliveries: onTimeDeliveries,
            OnTimeDeliveryRate: onTimeRate,
            AverageLeadTimeDays: avgLeadTime,
            LeadTimeVarianceDays: leadTimeVariance,
            FulfillmentRate: fulfillmentRate,
            CancelledOrders: cancelledOrders,
            RiskTier: riskTier,
            DataQualityCaveats: caveats,
            LastOrderDateUtc: lastOrderDate,
            CalculatedAtUtc: DateTime.UtcNow
        );
    }
}