namespace Aserona.Api.Features.Redistribution.DTOs;

public class TransferSummaryResponse
{
    public int PendingApproval { get; set; }
    public int ApprovedOrReserved { get; set; }
    public int InTransit { get; set; }
    public int Delivered { get; set; }
    public int TotalTransfers { get; set; }
}
