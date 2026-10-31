using System;
using System.Collections.Generic;
using Aserona.Api.Features.Interoperability.Edi.Models;

namespace Aserona.Api.Features.Interoperability.Edi.DTOs;

public record X12_850_PoLineDto(
    int LineNumber,
    string GtinOrSku,
    int Quantity,
    string UnitOfMeasure,
    decimal UnitPrice,
    string? Description
);

public record X12_850_PoDto(
    string PoNumber,
    DateTime OrderDate,
    string BuyerGln,
    string SupplierGln,
    List<X12_850_PoLineDto> Lines,
    decimal TotalAmount
);

public record X12_856_ItemDto(
    int LineNumber,
    string Gtin,
    string? BatchNumber,
    DateTime? ExpiryDate,
    int Quantity,
    string UnitOfMeasure,
    List<string> SerialNumbers
);

public record X12_856_TareDto(
    string Sscc,
    List<X12_856_ItemDto> Items
);

public record X12_856_AsnDto(
    string ShipmentId,
    DateTime ShippedDate,
    string SupplierGln,
    string BuyerGln,
    List<X12_856_TareDto> LogisticsUnits,
    List<X12_856_ItemDto> LooseItems
);

public record X12_810_LineDto(
    int LineNumber,
    string GtinOrSku,
    int InvoicedQuantity,
    decimal UnitPrice,
    decimal LineTotal
);

public record X12_810_InvoiceDto(
    string InvoiceNumber,
    DateTime InvoiceDate,
    string PoReference,
    string SupplierGln,
    decimal TotalAmount,
    List<X12_810_LineDto> Lines
);

public record EdiProcessResultDto(
    bool Success,
    string TransactionType,
    string ControlNumber,
    string? BusinessReferenceId,
    string Status,
    string? ErrorMessage,
    string FunctionalAcknowledgementX12
);

public record EdiTransactionQuery(
    string? TransactionType = null,
    EdiDirection? Direction = null,
    EdiStatus? Status = null,
    string? PartnerCode = null,
    string? BusinessReferenceId = null,
    DateTime? FromUtc = null,
    DateTime? ToUtc = null,
    int PageNumber = 1,
    int PageSize = 50
);

