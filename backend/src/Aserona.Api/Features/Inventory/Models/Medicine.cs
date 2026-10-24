namespace Aserona.Api.Features.Inventory.Models;

public sealed class Medicine
{
	public Guid Id { get; set; }
	public string Code { get; set; } = string.Empty;
	public string Sku { get => Code; set => Code = value; }
	public string Name { get; set; } = string.Empty;
	public string GenericName { get; set; } = string.Empty;
	public string Unit { get; set; } = "unit";
	public string UnitOfMeasure { get => Unit; set => Unit = value; }
	public string Category { get; set; } = "General";
	public bool RequiresRefrigeration { get; set; } = false;
	public int MinimumStockLevel { get; set; }
	public bool IsActive { get; set; } = true;
	public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
	public ICollection<MedicineBatch> Batches { get; set; } = new List<MedicineBatch>();
	public ICollection<InventoryBalance> InventoryBalances { get; set; } = new List<InventoryBalance>();
}
