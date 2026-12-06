using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.Api.Features.Inventory.Services;

public sealed class ColdChainService : IColdChainService
{
    private readonly AseronaDbContext _db;
    private readonly ILogger<ColdChainService> _logger;

    public ColdChainService(
        AseronaDbContext db,
        ILogger<ColdChainService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<ColdChainObservationDto> RecordObservationAsync(
        RecordColdChainObservationRequest request,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var facility = await _db.Facilities
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == request.FacilityId, cancellationToken);

        if (facility == null)
        {
            throw new KeyNotFoundException($"Facility with ID '{request.FacilityId}' was not found.");
        }

        var medicine = await _db.Medicines
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Id == request.MedicineId, cancellationToken);

        if (medicine == null)
        {
            throw new KeyNotFoundException($"Medicine with ID '{request.MedicineId}' was not found.");
        }

        var isExcursion = request.RecordedTemperature < request.MinThreshold ||
                          request.RecordedTemperature > request.MaxThreshold;

        var observation = new ColdChainObservation
        {
            FacilityId = request.FacilityId,
            MedicineId = request.MedicineId,
            MedicineBatchId = request.MedicineBatchId,
            StorageZone = request.StorageZone,
            RecordedTemperature = request.RecordedTemperature,
            MinThreshold = request.MinThreshold,
            MaxThreshold = request.MaxThreshold,
            ObservationTimeUtc = DateTime.UtcNow,
            SensorId = request.SensorId,
            TelemetrySource = request.TelemetrySource,
            IsExcursion = isExcursion,
            ExcursionDurationMinutes = isExcursion ? 15.0m : null,
            Notes = request.Notes
        };

        _db.ColdChainObservations.Add(observation);

        // If an excursion is detected on an active batch, trigger automatic safety quarantine
        if (isExcursion && request.MedicineBatchId.HasValue)
        {
            var batch = await _db.MedicineBatches
                .FirstOrDefaultAsync(b => b.Id == request.MedicineBatchId.Value, cancellationToken);

            if (batch != null && !batch.IsQuarantined && batch.QuantityOnHand > 0)
            {
                batch.IsQuarantined = true;
                batch.QuarantinedAtUtc = DateTime.UtcNow;
                batch.QuarantineReason = $"Automated cold-chain excursion: {request.RecordedTemperature:F1}°C (Range: {request.MinThreshold}-{request.MaxThreshold}°C). Telemetry: {request.TelemetrySource}";

                var balance = await _db.InventoryBalances
                    .FirstOrDefaultAsync(ib => ib.FacilityId == batch.FacilityId && ib.MedicineId == batch.MedicineId, cancellationToken);

                if (balance != null)
                {
                    balance.QuantityQuarantined += batch.QuantityOnHand;
                }

                _db.QuarantineRecords.Add(new QuarantineRecord
                {
                    FacilityId = batch.FacilityId,
                    MedicineBatchId = batch.Id,
                    Reason = batch.QuarantineReason,
                    Status = QuarantineStatus.Quarantined,
                    InitiatedAtUtc = DateTime.UtcNow,
                    InitiatedByUserId = userId
                });

                _logger.LogWarning("Batch {BatchNumber} automatically quarantined due to temperature excursion of {Temp}°C.",
                    batch.BatchNumber, request.RecordedTemperature);
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        string? batchNumber = null;
        if (request.MedicineBatchId.HasValue)
        {
            batchNumber = await _db.MedicineBatches
                .AsNoTracking()
                .Where(b => b.Id == request.MedicineBatchId.Value)
                .Select(b => b.BatchNumber)
                .FirstOrDefaultAsync(cancellationToken);
        }

        return new ColdChainObservationDto(
            Id: observation.Id,
            FacilityId: facility.Id,
            FacilityName: facility.Name,
            MedicineId: medicine.Id,
            MedicineCode: medicine.Code,
            MedicineName: medicine.Name,
            MedicineBatchId: observation.MedicineBatchId,
            BatchNumber: batchNumber,
            StorageZone: observation.StorageZone,
            RecordedTemperature: observation.RecordedTemperature,
            MinThreshold: observation.MinThreshold,
            MaxThreshold: observation.MaxThreshold,
            ObservationTimeUtc: observation.ObservationTimeUtc,
            SensorId: observation.SensorId,
            TelemetrySource: observation.TelemetrySource.ToString(),
            IsExcursion: observation.IsExcursion,
            ExcursionDurationMinutes: observation.ExcursionDurationMinutes,
            Notes: observation.Notes);
    }

    public async Task<IReadOnlyList<ColdChainObservationDto>> GetObservationsAsync(
        Guid? facilityId = null,
        bool onlyExcursions = false,
        CancellationToken cancellationToken = default)
    {
        var query = _db.ColdChainObservations
            .AsNoTracking()
            .Include(o => o.Facility)
            .Include(o => o.Medicine)
            .Include(o => o.MedicineBatch)
            .AsQueryable();

        if (facilityId.HasValue)
        {
            query = query.Where(o => o.FacilityId == facilityId.Value);
        }

        if (onlyExcursions)
        {
            query = query.Where(o => o.IsExcursion);
        }

        var observations = await query
            .OrderByDescending(o => o.ObservationTimeUtc)
            .Take(100)
            .ToListAsync(cancellationToken);

        return observations.Select(o => new ColdChainObservationDto(
            Id: o.Id,
            FacilityId: o.FacilityId,
            FacilityName: o.Facility?.Name ?? "Facility",
            MedicineId: o.MedicineId,
            MedicineCode: o.Medicine?.Code ?? "MED",
            MedicineName: o.Medicine?.Name ?? "Medicine",
            MedicineBatchId: o.MedicineBatchId,
            BatchNumber: o.MedicineBatch?.BatchNumber,
            StorageZone: o.StorageZone,
            RecordedTemperature: o.RecordedTemperature,
            MinThreshold: o.MinThreshold,
            MaxThreshold: o.MaxThreshold,
            ObservationTimeUtc: o.ObservationTimeUtc,
            SensorId: o.SensorId,
            TelemetrySource: o.TelemetrySource.ToString(),
            IsExcursion: o.IsExcursion,
            ExcursionDurationMinutes: o.ExcursionDurationMinutes,
            Notes: o.Notes)).ToList();
    }

    public async Task<QuarantineRecordDto> QuarantineBatchAsync(
        QuarantineBatchRequest request,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var batch = await _db.MedicineBatches
            .Include(b => b.Facility)
            .Include(b => b.Medicine)
            .FirstOrDefaultAsync(b => b.Id == request.BatchId, cancellationToken);

        if (batch == null)
        {
            throw new KeyNotFoundException($"Batch with ID '{request.BatchId}' was not found.");
        }

        if (batch.IsQuarantined)
        {
            throw new InvalidOperationException($"Batch '{batch.BatchNumber}' is already quarantined.");
        }

        batch.IsQuarantined = true;
        batch.QuarantinedAtUtc = DateTime.UtcNow;
        batch.QuarantineReason = request.Reason;
        if (!string.IsNullOrWhiteSpace(request.StorageZone))
        {
            batch.StorageZone = request.StorageZone;
        }

        var balance = await _db.InventoryBalances
            .FirstOrDefaultAsync(ib => ib.FacilityId == batch.FacilityId && ib.MedicineId == batch.MedicineId, cancellationToken);

        if (balance != null)
        {
            balance.QuantityQuarantined += batch.QuantityOnHand;
        }

        var quarantineRecord = new QuarantineRecord
        {
            FacilityId = batch.FacilityId,
            MedicineBatchId = batch.Id,
            Reason = request.Reason,
            Status = QuarantineStatus.Quarantined,
            InitiatedAtUtc = DateTime.UtcNow,
            InitiatedByUserId = userId
        };

        _db.QuarantineRecords.Add(quarantineRecord);
        await _db.SaveChangesAsync(cancellationToken);

        return new QuarantineRecordDto(
            Id: quarantineRecord.Id,
            FacilityId: batch.FacilityId,
            FacilityName: batch.Facility.Name,
            MedicineBatchId: batch.Id,
            BatchNumber: batch.BatchNumber,
            MedicineId: batch.MedicineId,
            MedicineName: batch.Medicine.Name,
            QuarantinedQuantity: batch.QuantityOnHand,
            Reason: quarantineRecord.Reason,
            Status: quarantineRecord.Status.ToString(),
            InitiatedAtUtc: quarantineRecord.InitiatedAtUtc,
            InitiatedByUserId: quarantineRecord.InitiatedByUserId,
            ResolutionNotes: null,
            ResolvedAtUtc: null,
            ResolvedByUserId: null,
            DispositionAction: null);
    }

    public async Task<QuarantineRecordDto> ResolveQuarantineAsync(
        Guid quarantineId,
        ResolveQuarantineRequest request,
        Guid userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        // Governance rule: Only human FacilityManager or Administrator can release or dispose quarantined stock
        var isAuthorizedManager = userRole is "FacilityManager" or "Administrator";
        if (!isAuthorizedManager)
        {
            throw new UnauthorizedAccessException("Forbidden: Only an authorized Facility Manager or Administrator may make disposition decisions on quarantined healthcare inventory.");
        }

        var record = await _db.QuarantineRecords
            .Include(q => q.Facility)
            .Include(q => q.MedicineBatch)
                .ThenInclude(b => b.Medicine)
            .FirstOrDefaultAsync(q => q.Id == quarantineId, cancellationToken);

        if (record == null)
        {
            throw new KeyNotFoundException($"Quarantine record with ID '{quarantineId}' was not found.");
        }

        if (record.Status is QuarantineStatus.Released or QuarantineStatus.Disposed)
        {
            throw new InvalidOperationException($"Quarantine record '{quarantineId}' has already been resolved.");
        }

        var batch = record.MedicineBatch;
        var balance = await _db.InventoryBalances
            .FirstOrDefaultAsync(ib => ib.FacilityId == record.FacilityId && ib.MedicineId == batch.MedicineId, cancellationToken);

        var actionUpper = request.DispositionAction.Trim().ToUpperInvariant();
        if (actionUpper == "RELEASED")
        {
            record.Status = QuarantineStatus.Released;
            record.DispositionAction = "RELEASED";
            record.ResolutionNotes = request.ResolutionNotes;
            record.ResolvedAtUtc = DateTime.UtcNow;
            record.ResolvedByUserId = userId;

            batch.IsQuarantined = false;
            batch.QuarantineReason = null;

            if (balance != null)
            {
                balance.QuantityQuarantined = Math.Max(0, balance.QuantityQuarantined - batch.QuantityOnHand);
            }
        }
        else if (actionUpper == "DISPOSED")
        {
            record.Status = QuarantineStatus.Disposed;
            record.DispositionAction = "DISPOSED";
            record.ResolutionNotes = request.ResolutionNotes;
            record.ResolvedAtUtc = DateTime.UtcNow;
            record.ResolvedByUserId = userId;

            var disposedQty = batch.QuantityOnHand;
            batch.QuantityOnHand = 0;
            batch.IsQuarantined = false;

            if (balance != null)
            {
                balance.QuantityOnHand = Math.Max(0, balance.QuantityOnHand - disposedQty);
                balance.QuantityQuarantined = Math.Max(0, balance.QuantityQuarantined - disposedQty);
            }

            _db.StockTransactions.Add(new StockTransaction
            {
                Id = Guid.NewGuid(),
                MedicineId = batch.MedicineId,
                FacilityId = record.FacilityId,
                MedicineBatchId = batch.Id,
                Type = StockTransactionType.Adjustment,
                Quantity = -disposedQty,
                BalanceAfter = balance?.QuantityOnHand ?? 0,
                Reason = $"Disposal of quarantined batch {batch.BatchNumber}. Notes: {request.ResolutionNotes}",
                CreatedAtUtc = DateTime.UtcNow
            });
        }
        else
        {
            throw new ArgumentException("DispositionAction must be either 'RELEASED' or 'DISPOSED'.", nameof(request.DispositionAction));
        }

        await _db.SaveChangesAsync(cancellationToken);

        return new QuarantineRecordDto(
            Id: record.Id,
            FacilityId: record.FacilityId,
            FacilityName: record.Facility.Name,
            MedicineBatchId: batch.Id,
            BatchNumber: batch.BatchNumber,
            MedicineId: batch.MedicineId,
            MedicineName: batch.Medicine.Name,
            QuarantinedQuantity: batch.QuantityOnHand,
            Reason: record.Reason,
            Status: record.Status.ToString(),
            InitiatedAtUtc: record.InitiatedAtUtc,
            InitiatedByUserId: record.InitiatedByUserId,
            ResolutionNotes: record.ResolutionNotes,
            ResolvedAtUtc: record.ResolvedAtUtc,
            ResolvedByUserId: record.ResolvedByUserId,
            DispositionAction: record.DispositionAction);
    }

    public async Task<IReadOnlyList<QuarantineRecordDto>> GetActiveQuarantinesAsync(
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _db.QuarantineRecords
            .AsNoTracking()
            .Include(q => q.Facility)
            .Include(q => q.MedicineBatch)
                .ThenInclude(b => b.Medicine)
            .Where(q => q.Status == QuarantineStatus.Quarantined || q.Status == QuarantineStatus.UnderInvestigation);

        if (facilityId.HasValue)
        {
            query = query.Where(q => q.FacilityId == facilityId.Value);
        }

        var list = await query
            .OrderByDescending(q => q.InitiatedAtUtc)
            .ToListAsync(cancellationToken);

        return list.Select(q => new QuarantineRecordDto(
            Id: q.Id,
            FacilityId: q.FacilityId,
            FacilityName: q.Facility.Name,
            MedicineBatchId: q.MedicineBatchId,
            BatchNumber: q.MedicineBatch.BatchNumber,
            MedicineId: q.MedicineBatch.MedicineId,
            MedicineName: q.MedicineBatch.Medicine.Name,
            QuarantinedQuantity: q.MedicineBatch.QuantityOnHand,
            Reason: q.Reason,
            Status: q.Status.ToString(),
            InitiatedAtUtc: q.InitiatedAtUtc,
            InitiatedByUserId: q.InitiatedByUserId,
            ResolutionNotes: q.ResolutionNotes,
            ResolvedAtUtc: q.ResolvedAtUtc,
            ResolvedByUserId: q.ResolvedByUserId,
            DispositionAction: q.DispositionAction)).ToList();
    }

    public async Task<IReadOnlyList<PredictiveThermalDriftAlertDto>> GetPredictiveDriftAlertsAsync(
        Guid? facilityId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _db.ColdChainObservations
            .AsNoTracking()
            .Include(o => o.Facility)
            .AsQueryable();

        if (facilityId.HasValue)
        {
            query = query.Where(o => o.FacilityId == facilityId.Value);
        }

        var recentObservations = await query
            .OrderByDescending(o => o.ObservationTimeUtc)
            .Take(200)
            .ToListAsync(cancellationToken);

        var alerts = new List<PredictiveThermalDriftAlertDto>();
        var grouped = recentObservations.GroupBy(o => o.StorageZone);

        foreach (var group in grouped)
        {
            var readings = group.OrderByDescending(r => r.ObservationTimeUtc).ToList();
            if (readings.Count < 2) continue;

            var latest = readings[0];
            var prior = readings.Skip(1).FirstOrDefault(r => (latest.ObservationTimeUtc - r.ObservationTimeUtc).TotalMinutes >= 2);
            if (prior == null) continue;

            var deltaMinutes = (decimal)(latest.ObservationTimeUtc - prior.ObservationTimeUtc).TotalMinutes;
            if (deltaMinutes <= 0) continue;

            var deltaTemp = latest.RecordedTemperature - prior.RecordedTemperature;
            var driftRatePerMinute = deltaTemp / deltaMinutes;
            var driftRatePerHour = driftRatePerMinute * 60m;

            var tempMargin = latest.MaxThreshold - latest.RecordedTemperature;
            var isFreezer = latest.MaxThreshold <= 0.0m;

            if (driftRatePerHour >= 0.8m && (tempMargin <= 2.0m || isFreezer))
            {
                var estMinutes = driftRatePerMinute > 0
                    ? Math.Max(1, (int)Math.Round(tempMargin / driftRatePerMinute))
                    : 120;

                var severity = estMinutes <= 15 || isFreezer ? "CriticalEarlyWarning" : "Warning";
                var action = isFreezer
                    ? "Sub-zero biologic storage failing. Initiate emergency dry-ice relocation."
                    : $"Compressor thermal drift ({driftRatePerHour:+0.0;-0.0}°C/hr). Inspect door seal and refrigeration unit.";

                alerts.Add(new PredictiveThermalDriftAlertDto(
                    StorageZone: latest.StorageZone,
                    FacilityId: latest.FacilityId,
                    FacilityName: latest.Facility?.Name ?? "Facility",
                    SensorId: latest.SensorId,
                    CurrentTemperature: latest.RecordedTemperature,
                    MinThreshold: latest.MinThreshold,
                    MaxThreshold: latest.MaxThreshold,
                    DriftRateDegreesPerHour: Math.Round(driftRatePerHour, 2),
                    EstimatedMinutesUntilBreach: estMinutes,
                    Severity: severity,
                    RecommendedAction: action,
                    DetectedAtUtc: DateTime.UtcNow
                ));
            }
        }

        return alerts;
    }
}
