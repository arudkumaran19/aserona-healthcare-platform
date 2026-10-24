namespace Aserona.Api.Features.Reporting.DTOs;

public sealed record OperationalSummaryReport(
    Guid? FacilityId,
    string? FacilityName,
    DateTimeOffset GeneratedAtUtc,
    string ReportingPeriod,
    int TotalMedicinesTracked,
    int TotalStockOnHand,
    int TotalStockReserved,
    int AvailableStock,
    int CriticalShortagesCount,
    int LowStockCount,
    int ExpiringBatchesCount,
    int ActiveTransferRequests,
    int CompletedTransferRequests,
    int PendingProcurementOrders,
    string DataFreshness,
    IReadOnlyList<string> Caveats);

public sealed record InventoryReportRow(
    Guid MedicineId,
    string MedicineName,
    Guid FacilityId,
    string FacilityName,
    int QuantityOnHand,
    int QuantityReserved,
    int AvailableQuantity,
    int MinimumStockLevel,
    string Status,
    int ActiveBatchCount);

public sealed record ReportFilter(
    Guid? FacilityId = null,
    string? Search = null,
    string? Status = null,
    DateTimeOffset? FromUtc = null,
    DateTimeOffset? ToUtc = null,
    int Limit = 1000);
