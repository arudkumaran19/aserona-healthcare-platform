using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Interoperability.Edi.DTOs;
using Aserona.Api.Features.Interoperability.Edi.Generators;
using Aserona.Api.Features.Interoperability.Edi.Models;
using Aserona.Api.Features.Interoperability.Edi.Parsers;
using Aserona.Api.Features.Procurement.Models;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Features.Interoperability.Edi.Services;

public sealed class EdiGatewayService(AseronaDbContext db) : IEdiGatewayService
{
    public async Task<EdiProcessResultDto> ProcessInboundEdiAsync(
        string rawX12,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(rawX12))
        {
            throw new ArgumentException("Inbound EDI payload cannot be empty.", nameof(rawX12));
        }

        var segments = X12Parser.TokenizeSegments(rawX12);
        var envelope = X12Parser.ParseEnvelope(segments);

        string sender = envelope.SenderId;
        string receiver = envelope.ReceiverId;
        string icn = envelope.InterchangeControlNumber;
        string gcn = envelope.GroupControlNumber;
        string txSetId = envelope.TransactionSetId;
        string stControl = envelope.TransactionSetControlNumber;

        // Idempotency: Duplicate check
        var existingTx = await db.EdiTransactions
            .FirstOrDefaultAsync(t => t.InterchangeControlNumber == icn && t.TransactionSetControlNumber == stControl, ct);

        if (existingTx != null)
        {
            string duplicateAck = X12Generator.Generate997Acknowledgement(
                sender, receiver, icn, gcn, txSetId, stControl, isAccepted: false, errorCode: "3"); // 3 = Duplicate Transaction

            return new EdiProcessResultDto(
                Success: false,
                TransactionType: txSetId,
                ControlNumber: stControl,
                BusinessReferenceId: existingTx.BusinessReferenceId,
                Status: "DUPLICATE_REJECTED",
                ErrorMessage: $"Interchange '{icn}' and Transaction Control '{stControl}' already processed.",
                FunctionalAcknowledgementX12: duplicateAck
            );
        }

        string? businessRef = null;
        string? errorMessage = null;
        bool isSuccess = true;

        try
        {
            switch (txSetId)
            {
                case "856":
                    var asn = X12Parser.Parse856(segments);
                    businessRef = asn.ShipmentId;
                    // Invariant: An accepted ASN does NOT confirm physical goods receipt.
                    // We record the ASN details and wait for receiving bay scan verification.
                    break;

                case "850":
                    var po = X12Parser.Parse850(segments);
                    businessRef = po.PoNumber;
                    break;

                case "810":
                    var invoice = X12Parser.Parse810(segments);
                    businessRef = invoice.InvoiceNumber;
                    break;

                case "997":
                    businessRef = $"ACK-{stControl}";
                    break;

                default:
                    isSuccess = false;
                    errorMessage = $"Unsupported X12 transaction set '{txSetId}'.";
                    break;
            }
        }
        catch (Exception ex)
        {
            isSuccess = false;
            errorMessage = $"EDI Parsing error: {ex.Message}";
        }

        string ack997 = X12Generator.Generate997Acknowledgement(
            sender, receiver, icn, gcn, txSetId, stControl, isAccepted: isSuccess, errorCode: isSuccess ? null : "5");

        var record = new EdiTransaction
        {
            Id = Guid.NewGuid(),
            InterchangeControlNumber = icn,
            GroupControlNumber = gcn,
            TransactionSetControlNumber = stControl,
            TransactionType = txSetId,
            Direction = EdiDirection.Inbound,
            PartnerCode = sender,
            Status = isSuccess ? EdiStatus.Processed : EdiStatus.Rejected,
            ErrorMessage = errorMessage,
            RawPayload = rawX12,
            AcknowledgementPayload = ack997,
            BusinessReferenceId = businessRef,
            CreatedAtUtc = DateTime.UtcNow,
            ProcessedAtUtc = DateTime.UtcNow,
            TenantId = tenantId
        };

        db.EdiTransactions.Add(record);
        await db.SaveChangesAsync(ct);

        return new EdiProcessResultDto(
            Success: isSuccess,
            TransactionType: txSetId,
            ControlNumber: stControl,
            BusinessReferenceId: businessRef,
            Status: isSuccess ? "ACCEPTED" : "REJECTED",
            ErrorMessage: errorMessage,
            FunctionalAcknowledgementX12: ack997
        );
    }

    public async Task<string> GenerateOutboundPo850Async(
        Guid purchaseOrderId,
        string partnerCode,
        CancellationToken ct = default)
    {
        var po = await db.PurchaseOrders
            .Include(p => p.Items)
            .Include(p => p.Deliveries)
            .FirstOrDefaultAsync(p => p.Id == purchaseOrderId, ct)
            ?? throw new InvalidOperationException($"Purchase Order '{purchaseOrderId}' was not found.");

        var medIds = po.Items.Select(i => i.MedicineId).Distinct().ToList();
        var medicines = await db.Medicines
            .Where(m => medIds.Contains(m.Id))
            .ToDictionaryAsync(m => m.Id, ct);

        var facility = await db.Facilities.FindAsync([po.FacilityId], ct);
        var supplier = await db.Suppliers.FindAsync([po.SupplierId], ct);

        string buyerGln = facility?.Gln ?? "0000000000000";
        string supplierGln = supplier?.Gln ?? "0000000000000";
        string poNumber = $"PO-{po.Id.ToString()[..8].ToUpperInvariant()}";

        var lines = new List<X12_850_PoLineDto>();
        int lineNum = 1;
        decimal totalAmount = 0m;

        foreach (var item in po.Items)
        {
            medicines.TryGetValue(item.MedicineId, out var med);
            string gtin = med?.Code ?? "MED-ITEM";
            decimal price = item.UnitPrice > 0 ? item.UnitPrice : 25.00m;
            int qty = item.RequestedQuantity > 0 ? item.RequestedQuantity : 1;
            lines.Add(new X12_850_PoLineDto(
                lineNum++,
                gtin,
                qty,
                "EA",
                price,
                med?.Name
            ));
            totalAmount += qty * price;
        }

        var dto = new X12_850_PoDto(poNumber, po.RequestedAt, buyerGln, supplierGln, lines, totalAmount);

        string controlNumber = Math.Abs(po.Id.GetHashCode() % 1000000000).ToString().PadLeft(9, '0');
        string ediPayload = X12Generator.Generate850PurchaseOrder(dto, "ASERONAHOSP", partnerCode.PadRight(15), controlNumber);

        var record = new EdiTransaction
        {
            Id = Guid.NewGuid(),
            InterchangeControlNumber = controlNumber,
            GroupControlNumber = controlNumber,
            TransactionSetControlNumber = controlNumber,
            TransactionType = "850",
            Direction = EdiDirection.Outbound,
            PartnerCode = partnerCode,
            Status = EdiStatus.Validated,
            RawPayload = ediPayload,
            BusinessReferenceId = poNumber,
            CreatedAtUtc = DateTime.UtcNow,
            ProcessedAtUtc = DateTime.UtcNow,
            TenantId = null
        };

        db.EdiTransactions.Add(record);
        await db.SaveChangesAsync(ct);

        return ediPayload;
    }

    public async Task<List<EdiTransaction>> QueryTransactionsAsync(
        EdiTransactionQuery query,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        var q = db.EdiTransactions.AsNoTracking().AsQueryable();

        if (tenantId.HasValue)
        {
            q = q.Where(t => t.TenantId == null || t.TenantId == tenantId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.TransactionType))
        {
            q = q.Where(t => t.TransactionType == query.TransactionType.Trim());
        }

        if (query.Direction.HasValue)
        {
            q = q.Where(t => t.Direction == query.Direction.Value);
        }

        if (query.Status.HasValue)
        {
            q = q.Where(t => t.Status == query.Status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.PartnerCode))
        {
            q = q.Where(t => t.PartnerCode == query.PartnerCode.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.BusinessReferenceId))
        {
            q = q.Where(t => t.BusinessReferenceId == query.BusinessReferenceId.Trim());
        }

        if (query.FromUtc.HasValue)
        {
            q = q.Where(t => t.CreatedAtUtc >= query.FromUtc.Value);
        }

        if (query.ToUtc.HasValue)
        {
            q = q.Where(t => t.CreatedAtUtc <= query.ToUtc.Value);
        }

        int pageSize = query.PageSize is > 0 and <= 200 ? query.PageSize : 50;
        int pageNumber = query.PageNumber > 0 ? query.PageNumber : 1;

        return await q
            .OrderByDescending(t => t.CreatedAtUtc)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
    }

    public async Task<EdiTransaction?> GetTransactionByIdAsync(
        Guid id,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        var q = db.EdiTransactions.AsNoTracking().Where(t => t.Id == id);
        if (tenantId.HasValue)
        {
            q = q.Where(t => t.TenantId == null || t.TenantId == tenantId.Value);
        }

        return await q.FirstOrDefaultAsync(ct);
    }
}
