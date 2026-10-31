using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Traceability.Enums;
using Aserona.Api.Features.Traceability.Models;

namespace Aserona.Api.Features.Traceability.Services;

public record ProductVerificationResult(
    bool IsAuthenticAndValid,
    string Status,
    string? MedicineName,
    string? Gtin,
    string? BatchNumber,
    DateTime? ExpiryDate,
    string? SerialNumber,
    SerializationLifecycleState? LifecycleState,
    string? CurrentFacilityName,
    string? Message
);

public interface ITraceabilityService
{
    Task<TradeItem> CreateTradeItemAsync(
        Guid medicineId,
        string gtin,
        string packagingLevel,
        int unitsPerPackage,
        bool isSerialized,
        string? description,
        CancellationToken ct = default);

    Task<List<SerializedProduct>> CommissionSerialsAsync(
        Guid tradeItemId,
        Guid medicineBatchId,
        List<string> serialNumbers,
        Guid facilityId,
        CancellationToken ct = default);

    Task<LogisticsUnit> AggregateSerialsAsync(
        string sscc,
        string containerType,
        List<string> serialNumbers,
        Guid? parentLogisticsUnitId,
        Guid facilityId,
        CancellationToken ct = default);

    Task<LogisticsUnit> DisaggregateLogisticsUnitAsync(
        string sscc,
        Guid facilityId,
        CancellationToken ct = default);

    Task<SerializedProduct> TransitionLifecycleStateAsync(
        string gtin,
        string serialNumber,
        SerializationLifecycleState newState,
        Guid? facilityId,
        string? reason,
        CancellationToken ct = default);

    Task<SerializedProduct?> GetSerializedProductTraceAsync(
        string gtin,
        string serialNumber,
        CancellationToken ct = default);

    Task<LogisticsUnit?> GetLogisticsUnitContentsAsync(
        string sscc,
        CancellationToken ct = default);

    Task<ProductVerificationResult> VerifyProductAsync(
        string gtin,
        string? batchNumber,
        DateTime? expiryDate,
        string? serialNumber,
        CancellationToken ct = default);
}

