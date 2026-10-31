using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using Aserona.Api.Features.Interoperability.Edi.DTOs;

namespace Aserona.Api.Features.Interoperability.Edi.Parsers;

public sealed class ParsedX12Envelope
{
    public string SenderId { get; set; } = string.Empty;
    public string ReceiverId { get; set; } = string.Empty;
    public string InterchangeControlNumber { get; set; } = string.Empty;
    public string GroupControlNumber { get; set; } = string.Empty;
    public string TransactionSetId { get; set; } = string.Empty;
    public string TransactionSetControlNumber { get; set; } = string.Empty;
    public List<string[]> Segments { get; set; } = new();
}

public static class X12Parser
{
    public static List<string[]> TokenizeSegments(string rawX12)
    {
        if (string.IsNullOrWhiteSpace(rawX12))
        {
            throw new ArgumentException("EDI payload cannot be empty.", nameof(rawX12));
        }

        // Determine segment terminator (usually ~ or newline)
        char segmentTerminator = '~';
        if (!rawX12.Contains('~') && rawX12.Contains('\n'))
        {
            segmentTerminator = '\n';
        }

        char elementSeparator = '*';
        if (rawX12.Length >= 4 && rawX12.StartsWith("ISA"))
        {
            elementSeparator = rawX12[3];
        }

        var lines = rawX12.Split(segmentTerminator, StringSplitOptions.RemoveEmptyEntries);
        var result = new List<string[]>();

        foreach (var line in lines)
        {
            string clean = line.Trim();
            if (string.IsNullOrEmpty(clean)) continue;

            var elements = clean.Split(elementSeparator);
            result.Add(elements);
        }

        return result;
    }

    public static ParsedX12Envelope ParseEnvelope(List<string[]> segments)
    {
        var env = new ParsedX12Envelope { Segments = segments };

        var isa = segments.FirstOrDefault(s => s.Length > 0 && s[0] == "ISA");
        if (isa != null)
        {
            env.SenderId = isa.Length > 6 ? isa[6].Trim() : string.Empty;
            env.ReceiverId = isa.Length > 8 ? isa[8].Trim() : string.Empty;
            env.InterchangeControlNumber = isa.Length > 13 ? isa[13].Trim() : string.Empty;
        }

        var gs = segments.FirstOrDefault(s => s.Length > 0 && s[0] == "GS");
        if (gs != null)
        {
            env.GroupControlNumber = gs.Length > 6 ? gs[6].Trim() : string.Empty;
        }

        var st = segments.FirstOrDefault(s => s.Length > 0 && s[0] == "ST");
        if (st != null)
        {
            env.TransactionSetId = st.Length > 1 ? st[1].Trim() : string.Empty;
            env.TransactionSetControlNumber = st.Length > 2 ? st[2].Trim() : string.Empty;
        }

        return env;
    }

    public static X12_850_PoDto Parse850(List<string[]> segments)
    {
        string poNumber = "PO-UNKNOWN";
        DateTime orderDate = DateTime.UtcNow;
        string buyerGln = string.Empty;
        string supplierGln = string.Empty;
        var lines = new List<X12_850_PoLineDto>();
        decimal totalAmount = 0m;
        int lineCounter = 1;

        foreach (var seg in segments)
        {
            if (seg.Length == 0) continue;
            string tag = seg[0];

            if (tag == "BEG" && seg.Length >= 4)
            {
                poNumber = seg[3].Trim();
                if (seg.Length >= 6 && DateTime.TryParseExact(seg[5].Trim(), "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
                {
                    orderDate = d;
                }
            }
            else if (tag == "N1" && seg.Length >= 3)
            {
                string role = seg[1].Trim();
                string gln = seg.Length >= 5 ? seg[4].Trim() : seg[2].Trim();
                if (role is "BY" or "ST") buyerGln = gln;
                if (role is "SE" or "VN") supplierGln = gln;
            }
            else if (tag == "PO1" && seg.Length >= 5)
            {
                int qty = int.TryParse(seg[2].Trim(), out var q) ? q : 1;
                string uom = seg[3].Trim();
                decimal price = decimal.TryParse(seg[4].Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out var p) ? p : 0m;

                string gtin = string.Empty;
                for (int i = 5; i < seg.Length - 1; i += 2)
                {
                    string idQualifier = seg[i].Trim();
                    if (idQualifier is "UK" or "UP" or "VN" or "IN" or "GT")
                    {
                        gtin = seg[i + 1].Trim();
                        break;
                    }
                }
                if (string.IsNullOrEmpty(gtin) && seg.Length >= 7) gtin = seg[6].Trim();

                lines.Add(new X12_850_PoLineDto(lineCounter++, gtin, qty, uom, price, null));
                totalAmount += qty * price;
            }
        }

        return new X12_850_PoDto(poNumber, orderDate, buyerGln, supplierGln, lines, totalAmount);
    }

    public static X12_856_AsnDto Parse856(List<string[]> segments)
    {
        string shipmentId = "ASN-UNKNOWN";
        DateTime shippedDate = DateTime.UtcNow;
        string supplierGln = string.Empty;
        string buyerGln = string.Empty;
        var tares = new List<X12_856_TareDto>();
        var looseItems = new List<X12_856_ItemDto>();

        X12_856_TareDto? currentTare = null;
        X12_856_ItemDto? currentItem = null;
        int itemIndex = 1;

        foreach (var seg in segments)
        {
            if (seg.Length == 0) continue;
            string tag = seg[0];

            if (tag == "BSN" && seg.Length >= 4)
            {
                shipmentId = seg[2].Trim();
                if (DateTime.TryParseExact(seg[3].Trim(), "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
                {
                    shippedDate = d;
                }
            }
            else if (tag == "N1" && seg.Length >= 3)
            {
                string role = seg[1].Trim();
                string gln = seg.Length >= 5 ? seg[4].Trim() : seg[2].Trim();
                if (role is "SF" or "SE") supplierGln = gln;
                if (role is "ST" or "BY") buyerGln = gln;
            }
            else if (tag == "HL" && seg.Length >= 4)
            {
                string hlLevel = seg[3].Trim();
                if (hlLevel == "T") // Tare / Pallet Level
                {
                    currentTare = new X12_856_TareDto("UNKNOWN_SSCC", new List<X12_856_ItemDto>());
                    tares.Add(currentTare);
                }
                else if (hlLevel == "I") // Item Level
                {
                    currentItem = new X12_856_ItemDto(itemIndex++, string.Empty, null, null, 1, "EA", new List<string>());
                    if (currentTare != null)
                    {
                        currentTare.Items.Add(currentItem);
                    }
                    else
                    {
                        looseItems.Add(currentItem);
                    }
                }
            }
            else if (tag == "MAN" && seg.Length >= 3 && currentTare != null)
            {
                // Qualifier GM or CP indicates SSCC-18
                if (seg[1].Trim() is "GM" or "CP")
                {
                    var updated = currentTare with { Sscc = seg[2].Trim() };
                    int idx = tares.IndexOf(currentTare);
                    if (idx >= 0) tares[idx] = updated;
                    currentTare = updated;
                }
            }
            else if (tag == "LIN" && seg.Length >= 4 && currentItem != null)
            {
                for (int i = 2; i < seg.Length - 1; i += 2)
                {
                    if (seg[i].Trim() is "UK" or "UP" or "IN" or "GT")
                    {
                        var updated = currentItem with { Gtin = seg[i + 1].Trim() };
                        UpdateCurrentItem(currentTare, looseItems, currentItem, updated);
                        currentItem = updated;
                        break;
                    }
                }
            }
            else if (tag == "SN1" && seg.Length >= 4 && currentItem != null)
            {
                int qty = int.TryParse(seg[2].Trim(), out var q) ? q : 1;
                var updated = currentItem with { Quantity = qty, UnitOfMeasure = seg[3].Trim() };
                UpdateCurrentItem(currentTare, looseItems, currentItem, updated);
                currentItem = updated;
            }
            else if (tag == "REF" && seg.Length >= 3 && currentItem != null)
            {
                string qualifier = seg[1].Trim();
                string val = seg[2].Trim();
                if (qualifier == "LT") // Lot / Batch
                {
                    var updated = currentItem with { BatchNumber = val };
                    UpdateCurrentItem(currentTare, looseItems, currentItem, updated);
                    currentItem = updated;
                }
                else if (qualifier == "SE") // Serial Number
                {
                    currentItem.SerialNumbers.Add(val);
                }
            }
            else if (tag == "DTM" && seg.Length >= 3 && currentItem != null)
            {
                if (seg[1].Trim() == "036" && DateTime.TryParseExact(seg[2].Trim(), "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var exp))
                {
                    var updated = currentItem with { ExpiryDate = exp };
                    UpdateCurrentItem(currentTare, looseItems, currentItem, updated);
                    currentItem = updated;
                }
            }
        }

        return new X12_856_AsnDto(shipmentId, shippedDate, supplierGln, buyerGln, tares, looseItems);
    }

    public static X12_810_InvoiceDto Parse810(List<string[]> segments)
    {
        string invoiceNumber = "INV-UNKNOWN";
        DateTime invoiceDate = DateTime.UtcNow;
        string poRef = string.Empty;
        string supplierGln = string.Empty;
        decimal totalAmount = 0m;
        var lines = new List<X12_810_LineDto>();
        int lineCounter = 1;

        foreach (var seg in segments)
        {
            if (seg.Length == 0) continue;
            string tag = seg[0];

            if (tag == "BIG" && seg.Length >= 3)
            {
                invoiceNumber = seg[2].Trim();
                if (DateTime.TryParseExact(seg[1].Trim(), "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
                {
                    invoiceDate = d;
                }
                if (seg.Length >= 5) poRef = seg[4].Trim();
            }
            else if (tag == "N1" && seg.Length >= 3)
            {
                if (seg[1].Trim() is "SE" or "RE") supplierGln = seg.Length >= 5 ? seg[4].Trim() : seg[2].Trim();
            }
            else if (tag == "IT1" && seg.Length >= 5)
            {
                int qty = int.TryParse(seg[2].Trim(), out var q) ? q : 1;
                decimal price = decimal.TryParse(seg[4].Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out var p) ? p : 0m;
                string gtin = seg.Length >= 7 ? seg[6].Trim() : "ITEM";
                decimal lineTotal = qty * price;

                lines.Add(new X12_810_LineDto(lineCounter++, gtin, qty, price, lineTotal));
                totalAmount += lineTotal;
            }
            else if (tag == "TDS" && seg.Length >= 2)
            {
                if (decimal.TryParse(seg[1].Trim(), NumberStyles.Any, CultureInfo.InvariantCulture, out var tot))
                {
                    totalAmount = tot / 100m; // TDS is often represented in cents
                }
            }
        }

        return new X12_810_InvoiceDto(invoiceNumber, invoiceDate, poRef, supplierGln, totalAmount, lines);
    }

    private static void UpdateCurrentItem(X12_856_TareDto? tare, List<X12_856_ItemDto> loose, X12_856_ItemDto oldItem, X12_856_ItemDto newItem)
    {
        if (tare != null)
        {
            int idx = tare.Items.IndexOf(oldItem);
            if (idx >= 0) tare.Items[idx] = newItem;
        }
        else
        {
            int idx = loose.IndexOf(oldItem);
            if (idx >= 0) loose[idx] = newItem;
        }
    }
}

