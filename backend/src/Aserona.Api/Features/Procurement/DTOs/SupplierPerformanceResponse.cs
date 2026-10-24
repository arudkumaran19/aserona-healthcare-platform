namespace Aserona.Api.Features.Procurement.DTOs;

using System;
using System.Collections.Generic;

/// <summary>
/// Deterministic evaluation metrics and risk assessment for a registered supplier.
/// </summary>
public sealed record SupplierPerformanceResponse(
    Guid SupplierId,
    string SupplierName,
    int StatedLeadTimeDays,
    int TotalOrders,
    int CompletedDeliveries,
    int OnTimeDeliveries,
    double OnTimeDeliveryRate,
    double AverageLeadTimeDays,
    double LeadTimeVarianceDays,
    double FulfillmentRate,
    int CancelledOrders,
    string RiskTier, // "LOW", "MEDIUM", "HIGH", "INSUFFICIENT_DATA"
    IReadOnlyList<string> DataQualityCaveats,
    DateTime? LastOrderDateUtc,
    DateTime CalculatedAtUtc
);
