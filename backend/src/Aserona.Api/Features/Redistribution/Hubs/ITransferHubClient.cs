using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Demand.DTOs;

namespace Aserona.Api.Features.Redistribution.Hubs;

/// <summary>
/// Strongly-typed client callback contract for TransferHub
/// </summary>
public interface ITransferHubClient
{
    /// <summary>
    /// Broadcast when any transfer request status changes or route/inventory is updated.
    /// </summary>
    Task TransferStatusChanged(TransferResponse transfer);

    /// <summary>
    /// Broadcast when a live GPS location update is received for an in-transit transfer.
    /// </summary>
    Task TransferLocationUpdated(TransferLocationUpdateDto location);

    /// <summary>
    /// Broadcast when a new in-app notification is created for a transfer.
    /// </summary>
    Task NotificationCreated(TransferNotificationResponse notification);

    /// <summary>
    /// Broadcast when a transfer assignment is pushed to a specific field officer.
    /// </summary>
    Task TaskAssigned(TransferResponse transfer);

    /// <summary>
    /// Broadcast when a shortage alert is raised for a facility.
    /// </summary>
    Task ShortageAlertCreated(ShortageResponse shortage);

    /// <summary>
    /// Broadcast when a shortage alert is dismissed as a false positive.
    /// </summary>
    Task ShortageAlertDismissed(ShortageResponse shortage);

    /// <summary>
    /// Broadcast when a transfer rejection creates a replenishment request for procurement.
    /// </summary>
    Task ReplenishmentRequested(Aserona.Api.Features.Procurement.DTOs.ReplenishmentRequestDto request);

    /// <summary>
    /// Broadcast when any delivery status changes (Procurement or Redistribution).
    /// </summary>
    Task DeliveryStatusChanged(Aserona.Api.Features.Procurement.DTOs.DeliveryResponse delivery);

    /// <summary>
    /// Broadcast when a live GPS location update is received for an in-transit delivery.
    /// </summary>
    Task DeliveryLocationUpdated(TransferLocationUpdateDto location);
}
