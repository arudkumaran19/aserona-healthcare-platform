namespace Aserona.Api.Features.Proactive.Services;

using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Aserona.Api.Features.Proactive.DTOs;
using Aserona.Api.Infrastructure.Persistence;

public class NextBestActionService : INextBestActionService
{
    private readonly AseronaDbContext _db;

    public NextBestActionService(AseronaDbContext db)
    {
        _db = db;
    }

    public async Task<List<NextBestActionDto>> GetNextBestActionsAsync(
        string userRole,
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var actions = new List<NextBestActionDto>();

        // Query active risks and pending recommendations
        var query = _db.OperationalRisks
            .Where(r => r.Status != "Resolved" && r.Status != "Dismissed");

        if (facilityId.HasValue && userRole != "Administrator")
        {
            query = query.Where(r => r.FacilityId == null || r.FacilityId == facilityId);
        }

        var activeRisks = await query
            .OrderByDescending(r => r.Severity == "Critical")
            .ThenByDescending(r => r.Severity == "High")
            .Take(20)
            .ToListAsync(cancellationToken);

        var riskIds = activeRisks.Select(r => r.Id).ToList();
        var pendingRecs = await _db.ProactiveRecommendations
            .Where(rc => riskIds.Contains(rc.RiskId) && rc.Status == "AwaitingReview")
            .ToListAsync(cancellationToken);

        // Filter and prioritize based on role authorization
        foreach (var risk in activeRisks)
        {
            var rec = pendingRecs.FirstOrDefault(rc => rc.RiskId == risk.Id);

            if (risk.RiskCategory == "InventoryRisk" && (userRole == "FacilityManager" || userRole == "Administrator" || userRole == "StoreOfficer"))
            {
                var urgency = risk.Severity == "Critical" ? "Immediate" : "Urgent";
                var score = risk.Severity == "Critical" ? 95.0 : 80.0;
                actions.Add(new NextBestActionDto(
                    ActionId: $"ACT-{risk.Id.ToString()[..8].ToUpper()}",
                    Title: risk.Severity == "Critical" ? "Authorize Emergency Redistribution" : "Review Stock Deficit",
                    Category: "Inventory",
                    Urgency: urgency,
                    ActionType: "StockRedistribution",
                    Description: risk.Title,
                    RequiredRole: "FacilityManager",
                    TargetUrl: "/transfers",
                    RelatedEntityId: risk.Id,
                    PriorityScore: score
                ));
            }
            else if (risk.RiskCategory == "ExpiryRisk" && (userRole == "FacilityManager" || userRole == "Pharmacist" || userRole == "Administrator"))
            {
                var score = risk.Severity == "Critical" ? 90.0 : 75.0;
                actions.Add(new NextBestActionDto(
                    ActionId: $"ACT-{risk.Id.ToString()[..8].ToUpper()}",
                    Title: "Approve Expiry Rescue Transfer",
                    Category: "ExpiryPrevention",
                    Urgency: risk.Severity == "Critical" ? "Immediate" : "Urgent",
                    ActionType: "ExpiryRescue",
                    Description: risk.Title,
                    RequiredRole: "FacilityManager",
                    TargetUrl: "/inventory",
                    RelatedEntityId: risk.Id,
                    PriorityScore: score
                ));
            }
            else if (risk.RiskCategory == "ColdChainRisk" && (userRole == "FacilityManager" || userRole == "Pharmacist" || userRole == "Administrator"))
            {
                actions.Add(new NextBestActionDto(
                    ActionId: $"ACT-{risk.Id.ToString()[..8].ToUpper()}",
                    Title: "Quarantine Investigation & Disposition",
                    Category: "ColdChain",
                    Urgency: "Immediate",
                    ActionType: "ColdChainDisposition",
                    Description: risk.Title,
                    RequiredRole: "FacilityManager",
                    TargetUrl: "/inventory",
                    RelatedEntityId: risk.Id,
                    PriorityScore: 99.0
                ));
            }
            else if (risk.RiskCategory == "ProcurementRisk" && (userRole == "ProcurementOfficer" || userRole == "Administrator"))
            {
                actions.Add(new NextBestActionDto(
                    ActionId: $"ACT-{risk.Id.ToString()[..8].ToUpper()}",
                    Title: "Expedite Overdue Purchase Order",
                    Category: "Procurement",
                    Urgency: "Urgent",
                    ActionType: "ExpeditePO",
                    Description: risk.Title,
                    RequiredRole: "ProcurementOfficer",
                    TargetUrl: "/procurement/approvals",
                    RelatedEntityId: risk.Id,
                    PriorityScore: 85.0
                ));
            }
        }

        return actions.OrderByDescending(a => a.PriorityScore).Take(5).ToList();
    }
}

