using System;
using System.Text;
using Aserona.Api.Features.Interoperability.Edi.DTOs;

namespace Aserona.Api.Features.Interoperability.Edi.Generators;

public static class X12Generator
{
    public static string Generate997Acknowledgement(
        string senderId,
        string receiverId,
        string interchangeControlNumber,
        string groupControlNumber,
        string transactionSetId,
        string transactionSetControlNumber,
        bool isAccepted,
        string? errorCode = null)
    {
        string nowUtc = DateTime.UtcNow.ToString("yyyyMMdd");
        string timeUtc = DateTime.UtcNow.ToString("HHmm");
        string ackCode = isAccepted ? "A" : "R";
        string ackControlNumber = interchangeControlNumber.PadLeft(9, '0');

        var sb = new StringBuilder();

        // ISA Header
        sb.Append($"ISA*00*          *00*          *ZZ*{receiverId.PadRight(15)}*ZZ*{senderId.PadRight(15)}*{nowUtc.Substring(2)}*{timeUtc}*U*00401*{ackControlNumber}*0*P*>~");

        // GS Header
        sb.Append($"GS*FA*{receiverId.Trim()}*{senderId.Trim()}*{nowUtc}*{timeUtc}*{groupControlNumber}*X*004010~");

        // ST Header
        sb.Append($"ST*997*{transactionSetControlNumber}~");

        // AK1 Functional Group Response Header
        sb.Append($"AK1*{(transactionSetId == "850" ? "PO" : transactionSetId == "856" ? "SH" : "IN")}*{groupControlNumber}~");

        // AK2 Transaction Set Response Header
        sb.Append($"AK2*{transactionSetId}*{transactionSetControlNumber}~");

        // AK5 Transaction Set Response Trailer
        if (isAccepted)
        {
            sb.Append("AK5*A~");
        }
        else
        {
            sb.Append($"AK5*R*{errorCode ?? "5"}~"); // 5 = One or more segments in error
        }

        // AK9 Functional Group Response Trailer
        sb.Append($"AK9*{ackCode}*1*1*{(isAccepted ? 1 : 0)}~");

        // SE Trailer (6 segments: ST, AK1, AK2, AK5, AK9, SE)
        sb.Append($"SE*6*{transactionSetControlNumber}~");

        // GE Trailer
        sb.Append($"GE*1*{groupControlNumber}~");

        // IEA Trailer
        sb.Append($"IEA*1*{ackControlNumber}~");

        return sb.ToString();
    }

    public static string Generate850PurchaseOrder(
        X12_850_PoDto po,
        string senderId,
        string receiverId,
        string controlNumber)
    {
        string nowUtc = DateTime.UtcNow.ToString("yyyyMMdd");
        string timeUtc = DateTime.UtcNow.ToString("HHmm");
        string ctrl = controlNumber.PadLeft(9, '0');

        var sb = new StringBuilder();

        // ISA & GS
        sb.Append($"ISA*00*          *00*          *ZZ*{senderId.PadRight(15)}*ZZ*{receiverId.PadRight(15)}*{nowUtc.Substring(2)}*{timeUtc}*U*00401*{ctrl}*0*P*>~");
        sb.Append($"GS*PO*{senderId.Trim()}*{receiverId.Trim()}*{nowUtc}*{timeUtc}*{ctrl}*X*004010~");

        // ST
        sb.Append($"ST*850*{ctrl}~");
        int segmentCount = 1;

        // BEG
        sb.Append($"BEG*00*NE*{po.PoNumber}**{po.OrderDate:yyyyMMdd}~");
        segmentCount++;

        // N1*BY (Buyer)
        if (!string.IsNullOrEmpty(po.BuyerGln))
        {
            sb.Append($"N1*BY*Hospital Store*UL*{po.BuyerGln}~");
            segmentCount++;
        }

        // N1*SE (Supplier)
        if (!string.IsNullOrEmpty(po.SupplierGln))
        {
            sb.Append($"N1*SE*Pharmaceutical Supplier*UL*{po.SupplierGln}~");
            segmentCount++;
        }

        // PO1 Line Items
        foreach (var line in po.Lines)
        {
            sb.Append($"PO1*{line.LineNumber}*{line.Quantity}*{line.UnitOfMeasure}*{line.UnitPrice:F2}*PE*UK*{line.GtinOrSku}~");
            segmentCount++;
        }

        // CTT
        sb.Append($"CTT*{po.Lines.Count}~");
        segmentCount++;

        // SE (including SE itself)
        segmentCount++;
        sb.Append($"SE*{segmentCount}*{ctrl}~");

        // GE & IEA
        sb.Append($"GE*1*{ctrl}~");
        sb.Append($"IEA*1*{ctrl}~");

        return sb.ToString();
    }
}

