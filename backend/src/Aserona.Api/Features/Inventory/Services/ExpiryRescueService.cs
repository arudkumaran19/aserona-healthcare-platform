using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Infrastructure.Persistence;

namespace Aserona.Api.Features.Inventory.Services;

public sealed class ExpiryRescueService : IExpiryRescueService
{
    private readonly AseronaDbContext _db;
    private readonly IRoutingService _routingService;
    private readonly ITransferService _transferService;
    private readonly ILogger<ExpiryRescueService> _logger;

    public ExpiryRescueService(
        AseronaDbContext db,
        IRoutingService routingService,
        ITransferService transferService,
        ILogger<ExpiryRescueService> logger)
    {
        _db = db;
        _routingService = routingService;
        _transferService = transferService;
        _logger = logger;
    }

    public async Task<IReadOnlyList<ExpiryRescueRecommendationDto>> GetRescueRecommendationsAsync(
        ExpiryRescueQueryParameters parameters,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var maxHorizonDays = parameters.ModerateThresholdDays > 0 ? parameters.ModerateThresholdDays : 90;
        var horizonLimit = now.AddDays(maxHorizonDays);

        // 1. Fetch batches approaching expiry within horizon that are not yet expired
        var batchQuery = _db.MedicineBatches
            .AsNoTracking()
            .Include(b => b.Medicine)
            .Include(b => b.Facility)
            .Where(b => b.ExpiryDateUtc > now && b.ExpiryDateUtc <= horizonLimit && b.QuantityOnHand > 0);

        if (parameters.FacilityId.HasValue)
        {
            batchQuery = batchQuery.Where(b => b.FacilityId == parameters.FacilityId.Value);
        }

        if (parameters.MedicineId.HasValue)
        {
            batchQuery = batchQuery.Where(b => b.MedicineId == parameters.MedicineId.Value);
        }

        var atRiskBatches = await batchQuery.ToListAsync(cancellationToken);
        if (atRiskBatches.Count == 0)
        {
            return Array.Empty<ExpiryRescueRecommendationDto>();
        }

        // 2. Load inventory balances, active facilities, and shortage alerts for candidate evaluation
        var medicineIds = atRiskBatches.Select(b => b.MedicineId).Distinct().ToList();
        var balances = await _db.InventoryBalances
            .AsNoTracking()
            .Where(ib => medicineIds.Contains(ib.MedicineId))
            .ToListAsync(cancellationToken);

        var activeFacilities = await _db.Facilities
            .AsNoTracking()
            .Where(f => f.IsActive)
            .ToListAsync(cancellationToken);

        var activeShortages = await _db.ShortageAlerts
            .AsNoTracking()
            .Where(s => medicineIds.Contains(s.MedicineId) && s.Status == "Active")
            .ToListAsync(cancellationToken);

        var recommendations = new List<ExpiryRescueRecommendationDto>();

        foreach (var batch in atRiskBatches)
        {
            var donorFacility = batch.Facility;
            if (donorFacility == null || !donorFacility.IsActive)
            {
                continue;
            }

            // Exclude batches from facilities with invalid coordinates for route safety
            if ((donorFacility.Latitude == 0 && donorFacility.Longitude == 0) ||
                double.IsNaN(donorFacility.Latitude) || double.IsNaN(donorFacility.Longitude))
            {
                continue;
            }

            var donorBalance = balances.FirstOrDefault(b => b.MedicineId == batch.MedicineId && b.FacilityId == batch.FacilityId);
            var donorAvailable = donorBalance != null ? donorBalance.AvailableQuantity : batch.QuantityOnHand;
            if (donorAvailable <= 0)
            {
                continue; // Reserved or exhausted
            }

            var daysUntilExpiry = (int)Math.Max(0, (batch.ExpiryDateUtc - now).TotalDays);
            var riskCategory = CategorizeRisk(daysUntilExpiry, parameters);

            // Find candidate recipient facilities:
            // Must be different facility, active, with valid coordinates, and exhibiting demand / low stock / shortage
            var candidateFacilities = activeFacilities
                .Where(f => f.Id != donorFacility.Id &&
                            (f.Latitude != 0 || f.Longitude != 0) &&
                            !double.IsNaN(f.Latitude) && !double.IsNaN(f.Longitude))
                .ToList();

            foreach (var recipient in candidateFacilities)
            {
                var recipientBalance = balances.FirstOrDefault(b => b.MedicineId == batch.MedicineId && b.FacilityId == recipient.Id);
                var recipientStock = recipientBalance?.QuantityOnHand ?? 0;
                var hasActiveShortage = activeShortages.Any(s => s.MedicineId == batch.MedicineId && s.FacilityId == recipient.Id);

                // Priority: facility with shortage or low stock (< 100 units or recipient stock < donor available)
                if (!hasActiveShortage && recipientStock > 500)
                {
                    continue; // Recipient is already well-stocked
                }

                // Compute route feasibility and transit duration
                decimal transitHours = 2.0m; // Conservative fallback: 2 hours
                try
                {
                    var route = await _routingService.CalculateRouteAsync(donorFacility, recipient, cancellationToken);
                    if (route.DurationMinutes > 0)
                    {
                        transitHours = Math.Round(route.DurationMinutes / 60.0m, 1);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to compute real-time route between {Donor} and {Recipient}. Using fallback transit hours.", donorFacility.Name, recipient.Name);
                }

                var transitDays = (double)transitHours / 24.0;
                var remainingShelfLifeAfterDelivery = (decimal)(daysUntilExpiry - transitDays);

                if (remainingShelfLifeAfterDelivery < parameters.MinRemainingShelfLifeDays)
                {
                    continue; // Ineligible: expires too quickly to be safely dispensed
                }

                // Recommended transfer quantity
                var suggestedQty = Math.Min(donorAvailable, batch.QuantityOnHand);
                if (suggestedQty <= 0)
                {
                    continue;
                }

                var rationale = hasActiveShortage
                    ? $"Critical Expiry Rescue: Batch expires in {daysUntilExpiry} days. Recipient '{recipient.Name}' has an active shortage alert."
                    : $"Preventative Expiry Rescue: Batch expires in {daysUntilExpiry} days. Donor surplus of {donorAvailable} units can avert expiry waste by serving '{recipient.Name}'.";

                var confidenceScore = hasActiveShortage ? 0.95m : 0.85m;

                recommendations.Add(new ExpiryRescueRecommendationDto(
                    RecommendationId: Guid.NewGuid(),
                    MedicineId: batch.MedicineId,
                    MedicineCode: batch.Medicine.Code,
                    MedicineName: batch.Medicine.Name,
                    BatchId: batch.Id,
                    BatchNumber: batch.BatchNumber,
                    ExpiryDateUtc: batch.ExpiryDateUtc,
                    DaysUntilExpiry: daysUntilExpiry,
                    RiskCategory: riskCategory,
                    SourceFacilityId: donorFacility.Id,
                    SourceFacilityName: donorFacility.Name,
                    DestinationFacilityId: recipient.Id,
                    DestinationFacilityName: recipient.Name,
                    RecommendedQuantity: suggestedQty,
                    SourceAvailableStock: donorAvailable,
                    DestinationCurrentStock: recipientStock,
                    EstimatedTransitHours: transitHours,
                    RemainingShelfLifeDaysAfterDelivery: Math.Round(remainingShelfLifeAfterDelivery, 1),
                    EstimatedWastageUnitsAvoided: suggestedQty,
                    Rationale: rationale,
                    ConfidenceScore: confidenceScore,
                    GeneratedAtUtc: now));

                // Up to 2 best recommendations per batch to avoid flooding
                if (recommendations.Count(r => r.BatchId == batch.Id) >= 2)
                {
                    break;
                }
            }
        }

        return recommendations
            .OrderBy(r => (int)r.RiskCategory * -1)
            .ThenBy(r => r.DaysUntilExpiry)
            .ToList();
    }

    public async Task<ExpiryRescueTransferResponse> ProposeRescueTransferAsync(
        ProposeExpiryRescueTransferRequest request,
        Guid requestingUserId,
        CancellationToken cancellationToken = default)
    {
        if (request.Quantity <= 0)
        {
            throw new ArgumentException("Transfer quantity must be greater than zero.", nameof(request.Quantity));
        }

        var batch = await _db.MedicineBatches
            .Include(b => b.Medicine)
            .FirstOrDefaultAsync(b => b.Id == request.BatchId, cancellationToken);

        if (batch == null)
        {
            throw new InvalidOperationException("Medicine batch not found.");
        }

        if (batch.ExpiryDateUtc <= DateTime.UtcNow)
        {
            throw new InvalidOperationException("Cannot propose redistribution of an expired batch.");
        }

        var createTransferReq = new CreateTransferRequest
        {
            SourceFacilityId = request.SourceFacilityId,
            DestinationFacilityId = request.DestinationFacilityId,
            Priority = TransferPriority.High,
            RequestedByUserId = requestingUserId,
            Notes = $"[AI Expiry Rescue] Proposed redistribution of batch {batch.BatchNumber} ({request.Quantity} units). Notes: {request.Notes}",
            MedicineId = request.MedicineId,
            MedicineName = batch.Medicine.Name,
            RequestedQuantity = request.Quantity,
            Items = new List<CreateTransferItemDto>
            {
                new()
                {
                    MedicineId = request.MedicineId,
                    MedicineName = batch.Medicine.Name,
                    RequestedQuantity = request.Quantity,
                    UnitOfMeasure = "units"
                }
            }
        };

        var transferResult = await _transferService.CreateTransferAsync(createTransferReq, requestingUserId, cancellationToken);
        if (!transferResult.Success || transferResult.Data == null)
        {
            throw new InvalidOperationException(transferResult.Message ?? "Failed to create transfer request.");
        }

        return new ExpiryRescueTransferResponse(
            TransferRequestId: transferResult.Data.Id,
            Status: transferResult.Data.Status.ToString(),
            Message: "Expiry rescue transfer successfully proposed in Draft status. Human review and dual approval required before dispatch.",
            CreatedAtUtc: DateTime.UtcNow);
    }

    private static ExpiryRiskCategory CategorizeRisk(int daysUntilExpiry, ExpiryRescueQueryParameters parameters)
    {
        if (daysUntilExpiry <= parameters.CriticalThresholdDays)
        {
            return ExpiryRiskCategory.Critical;
        }

        if (daysUntilExpiry <= parameters.HighThresholdDays)
        {
            return ExpiryRiskCategory.High;
        }

        if (daysUntilExpiry <= parameters.ModerateThresholdDays)
        {
            return ExpiryRiskCategory.Moderate;
        }

        return ExpiryRiskCategory.Normal;
    }
}
