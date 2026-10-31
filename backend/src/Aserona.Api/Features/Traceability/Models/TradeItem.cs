using System;
using System.Collections.Generic;
using Aserona.Api.Features.Inventory.Models;

namespace Aserona.Api.Features.Traceability.Models;

/// <summary>
/// GS1 Global Trade Item representation mapping a medical catalog product to packaging levels and GTINs.
/// </summary>
public sealed class TradeItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid MedicineId { get; set; }
    public string Gtin { get; set; } = string.Empty; // 14-digit GTIN
    public string PackagingLevel { get; set; } = "Unit"; // Unit, InnerPack, Case, Pallet
    public int UnitsPerPackage { get; set; } = 1;
    public bool IsSerialized { get; set; } = true;
    public string? Description { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public Medicine Medicine { get; set; } = null!;
    public ICollection<SerializedProduct> SerializedProducts { get; set; } = new List<SerializedProduct>();
}

