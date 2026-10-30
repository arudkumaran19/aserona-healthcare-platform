using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.Procurement.DTOs;

public enum AsnDiscrepancyType
{
    QuantityMismatch,
    UnexpectedItem,
    MissingItem,
    ExpiredBatch,
    ExpiryMismatch,
    DuplicateScan,
    InvalidBatchFormat
}

public sealed record AsnDiscrepancyDto(
    Guid MedicineId,
    string MedicineName,
    AsnDiscrepancyType DiscrepancyType,
    string Expected,
    string Actual,
    string Severity, // "CRITICAL", "WARNING", "INFO"
    string Description);

public sealed record ScannedAsnItemDto(
    Guid MedicineId,
    string? MedicineCode,
    string BatchNumber,
    DateTime ExpiryDateUtc,
    DateTime ManufacturingDateUtc,
    int ScannedQuantity);

public sealed record AsnVerificationResultDto(
    Guid DeliveryId,
    Guid PurchaseOrderId,
    string TrackingNumber,
    Guid SupplierId,
    string SupplierName,
    Guid FacilityId,
    string FacilityName,
    string DeliveryStatus,
    bool IsMatching,
    bool CanReceive,
    IReadOnlyList<AsnDiscrepancyDto> Discrepancies,
    IReadOnlyList<AsnVerifiedItemDto> Items,
    DateTime VerifiedAtUtc);

public sealed record AsnVerifiedItemDto(
    Guid MedicineId,
    string MedicineCode,
    string MedicineName,
    string BatchNumber,
    DateTime ExpiryDateUtc,
    DateTime ManufacturingDateUtc,
    int ExpectedQuantity,
    int ScannedQuantity,
    bool HasDiscrepancy);

public sealed record ConfirmAsnReceiptRequest(
    Guid DeliveryId,
    IReadOnlyList<ScannedAsnItemDto> ReceivedItems,
    string? InspectionNotes = null);

public sealed record ConfirmAsnReceiptResponse(
    Guid DeliveryId,
    Guid PurchaseOrderId,
    string Status,
    int ReceivedBatchesCount,
    int TotalUnitsReceived,
    string Message,
    DateTime ReceivedAtUtc);

