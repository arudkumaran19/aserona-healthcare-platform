namespace Aserona.Api.Features.Procurement.DTOs;

public sealed record UpdateDeliveryDateRequest(
    DateTime ExpectedDeliveryDate,
    string? Notes = null);

public sealed record AdvanceShippingNoticeRequest(
    string TrackingNumber,
    string CarrierName,
    DateTime EstimatedDeliveryDate,
    string? Notes,
    IReadOnlyList<AsnItemDto> Items);

public sealed record AsnItemDto(
    Guid MedicineId,
    string BatchNumber,
    DateTime ExpiryDate,
    DateTime? ManufacturingDate,
    int Quantity);

public sealed record AsnSubmissionResponse(
    Guid DeliveryId,
    Guid PurchaseOrderId,
    string TrackingNumber,
    string CarrierName,
    string Status,
    DateTime DispatchedAt,
    DateTime EstimatedDeliveryDate,
    int TotalItemsCount,
    string Message);

public sealed record SupplierPurchaseOrderSummaryResponse(
    Guid Id,
    Guid FacilityId,
    string FacilityName,
    string FacilityAddress,
    string Status,
    DateTime RequestedAt,
    DateTime? ApprovedAt,
    DateTime? ExpectedAt,
    int ItemsCount,
    decimal TotalAmount,
    IReadOnlyList<SupplierDeliverySummaryResponse> Deliveries);

public sealed record SupplierPurchaseOrderDetailResponse(
    Guid Id,
    Guid FacilityId,
    string FacilityName,
    string FacilityAddress,
    string Status,
    DateTime RequestedAt,
    DateTime? ApprovedAt,
    DateTime? ExpectedAt,
    IReadOnlyList<SupplierPurchaseOrderItemResponse> Items,
    IReadOnlyList<SupplierDeliverySummaryResponse> Deliveries);

public sealed record SupplierPurchaseOrderItemResponse(
    Guid Id,
    Guid MedicineId,
    string MedicineCode,
    string MedicineName,
    string Unit,
    int RequestedQuantity,
    decimal UnitPrice,
    decimal TotalPrice);

public sealed record SupplierDeliverySummaryResponse(
    Guid Id,
    string? TrackingNumber,
    string? CarrierName,
    string Status,
    DateTime? DispatchedAt,
    DateTime? ExpectedAt,
    DateTime? DeliveredAt,
    string? Notes);
