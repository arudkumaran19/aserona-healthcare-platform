using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Common;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Inventory.DTOs;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Infrastructure.Persistence;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;
using Xunit;

namespace Aserona.UnitTests;

public sealed class ExpiryRescueServiceTests
{
    private readonly AseronaDbContext _db;
    private readonly FakeRoutingService _routingService;
    private readonly FakeTransferService _transferService;
    private readonly ExpiryRescueService _service;

    private readonly Guid _donorFacilityId = Guid.NewGuid();
    private readonly Guid _recipientFacilityId = Guid.NewGuid();
    private readonly Guid _medicineId = Guid.NewGuid();

    public ExpiryRescueServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"ExpiryRescueDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        _routingService = new FakeRoutingService();
        _transferService = new FakeTransferService();

        _service = new ExpiryRescueService(
            _db,
            _routingService,
            _transferService,
            NullLogger<ExpiryRescueService>.Instance);

        SeedTestData();
    }

    private void SeedTestData()
    {
        var donor = new Facility
        {
            Id = _donorFacilityId,
            Name = "Colombo General Hospital",
            Code = "CGH-01",
            Latitude = 6.9271,
            Longitude = 79.8612,
            IsActive = true
        };

        var recipient = new Facility
        {
            Id = _recipientFacilityId,
            Name = "Kandy Teaching Hospital",
            Code = "KTH-01",
            Latitude = 7.2906,
            Longitude = 80.6337,
            IsActive = true
        };

        var medicine = new Medicine
        {
            Id = _medicineId,
            Code = "MED-AMOX",
            Name = "Amoxicillin 500mg",
            IsActive = true
        };

        _db.Facilities.AddRange(donor, recipient);
        _db.Medicines.Add(medicine);
        _db.SaveChanges();
    }

    [Fact]
    public async Task GetRescueRecommendations_ExcludesExpiredBatches()
    {
        // Arrange: expired batch
        var expiredBatch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = _medicineId,
            FacilityId = _donorFacilityId,
            BatchNumber = "EXP-001",
            QuantityOnHand = 200,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(-2),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-12)
        };

        _db.MedicineBatches.Add(expiredBatch);
        await _db.SaveChangesAsync();

        // Act
        var result = await _service.GetRescueRecommendationsAsync(new ExpiryRescueQueryParameters());

        // Assert
        Assert.Empty(result);
    }

    [Fact]
    public async Task GetRescueRecommendations_IdentifiesCriticalBatchAndComputesRemainingShelfLife()
    {
        // Arrange: Batch expiring in 20 days (Critical, < 30 days)
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = _medicineId,
            FacilityId = _donorFacilityId,
            BatchNumber = "CRIT-001",
            QuantityOnHand = 300,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(20),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-6)
        };

        var balance = new InventoryBalance
        {
            Id = Guid.NewGuid(),
            MedicineId = _medicineId,
            FacilityId = _donorFacilityId,
            QuantityOnHand = 300,
            QuantityReserved = 50 // 250 available
        };

        _db.MedicineBatches.Add(batch);
        _db.InventoryBalances.Add(balance);
        await _db.SaveChangesAsync();

        // Act
        var result = await _service.GetRescueRecommendationsAsync(new ExpiryRescueQueryParameters
        {
            FacilityId = _donorFacilityId,
            MinRemainingShelfLifeDays = 10
        });

        // Assert
        Assert.Single(result);
        var rec = result[0];
        Assert.Equal(ExpiryRiskCategory.Critical, rec.RiskCategory);
        Assert.Equal("CRIT-001", rec.BatchNumber);
        Assert.Equal(250, rec.RecommendedQuantity);
        Assert.Equal(_donorFacilityId, rec.SourceFacilityId);
        Assert.Equal(_recipientFacilityId, rec.DestinationFacilityId);
        Assert.True(rec.RemainingShelfLifeDaysAfterDelivery >= 10);
    }

    [Fact]
    public async Task GetRescueRecommendations_ExcludesBatchWhenRemainingShelfLifeIsInsufficient()
    {
        // Arrange: Batch expiring in 5 days, minimum required is 14 days
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = _medicineId,
            FacilityId = _donorFacilityId,
            BatchNumber = "TOO-CLOSE-001",
            QuantityOnHand = 100,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(5),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-6)
        };

        _db.MedicineBatches.Add(batch);
        await _db.SaveChangesAsync();

        // Act
        var result = await _service.GetRescueRecommendationsAsync(new ExpiryRescueQueryParameters
        {
            MinRemainingShelfLifeDays = 14
        });

        // Assert
        Assert.Empty(result);
    }

    [Fact]
    public async Task ProposeRescueTransfer_CreatesDraftTransferViaTransferService()
    {
        // Arrange
        var batch = new MedicineBatch
        {
            Id = Guid.NewGuid(),
            MedicineId = _medicineId,
            FacilityId = _donorFacilityId,
            BatchNumber = "VALID-001",
            QuantityOnHand = 100,
            ExpiryDateUtc = DateTime.UtcNow.AddDays(45),
            ManufacturingDateUtc = DateTime.UtcNow.AddMonths(-6)
        };
        _db.MedicineBatches.Add(batch);
        await _db.SaveChangesAsync();

        var userId = Guid.NewGuid();
        var request = new ProposeExpiryRescueTransferRequest(
            RecommendationId: Guid.NewGuid(),
            SourceFacilityId: _donorFacilityId,
            DestinationFacilityId: _recipientFacilityId,
            MedicineId: _medicineId,
            BatchId: batch.Id,
            Quantity: 50,
            Notes: "Priority expiry rescue");

        // Act
        var response = await _service.ProposeRescueTransferAsync(request, userId);

        // Assert
        Assert.NotNull(response);
        Assert.Equal("Draft", response.Status);
        Assert.NotNull(_transferService.LastCreatedRequest);
        Assert.Equal(_donorFacilityId, _transferService.LastCreatedRequest.SourceFacilityId);
        Assert.Equal(_recipientFacilityId, _transferService.LastCreatedRequest.DestinationFacilityId);
        Assert.Equal(TransferPriority.High, _transferService.LastCreatedRequest.Priority);
        Assert.Equal(50, _transferService.LastCreatedRequest.RequestedQuantity);
        Assert.Equal(userId, _transferService.LastUserId);
    }

    private sealed class FakeRoutingService : IRoutingService
    {
        public Task<RouteResponse> CalculateRouteAsync(Facility source, Facility destination, CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                SourceFacilityId = source.Id,
                DestinationFacilityId = destination.Id,
                DistanceKm = 115.0m,
                DurationMinutes = 180.0m
            });
        }

        public Task<RouteResponse> CalculateRouteCoordinatesAsync(
            double sourceLat, double sourceLon, double destLat, double destLon,
            string sourceName = "", string destName = "", Guid? sourceId = null, Guid? destId = null,
            CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                DistanceKm = 115.0m,
                DurationMinutes = 180.0m
            });
        }
    }

    private sealed class FakeTransferService : ITransferService
    {
        public CreateTransferRequest? LastCreatedRequest { get; private set; }
        public Guid? LastUserId { get; private set; }

        public Task<ApiResponse<TransferResponse>> CreateTransferAsync(CreateTransferRequest request, Guid userId, CancellationToken ct = default)
        {
            LastCreatedRequest = request;
            LastUserId = userId;
            return Task.FromResult(new ApiResponse<TransferResponse>(new TransferResponse
            {
                Id = Guid.NewGuid(),
                Status = TransferStatus.Draft
            }));
        }

        public Task<PagedResponse<TransferResponse>> GetTransfersAsync(int page, int pageSize, string? search, string? sortBy, string? sortOrder, Guid? facilityId, TransferStatus? status, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<TransferSummaryResponse> GetTransferSummaryAsync(Guid? facilityId = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> UpdateTransferAsync(Guid id, UpdateTransferRequest request, Guid userId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> CancelTransferAsync(Guid id, Guid userId, string? reason = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<TransferResponse?> GetTransferByIdAsync(Guid id, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> SubmitTransferRequestAsync(Guid transferId, Guid userId, string? notes = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> ReserveTransferAsync(Guid transferId, ReserveTransferRequest request, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> DispatchTransferAsync(Guid transferId, DispatchTransferRequest request, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> ReceiveTransferAsync(Guid transferId, ReceiveTransferRequest request, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<List<CandidateFacilityResponse>>> GetCandidatesForTransferAsync(Guid transferId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<RouteResponse>> GetRouteForTransferAsync(Guid transferId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<RouteResponse>> CalculateRoutePreviewAsync(Guid sourceFacilityId, Guid destinationFacilityId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> ApproveTransferInternalAsync(Guid transferId, Guid approverUserId, string? notes = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> RejectTransferInternalAsync(Guid transferId, Guid approverUserId, string? rejectionReason = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> ProposeCandidateInternalAsync(Guid transferId, Guid sourceFacilityId, Guid userId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task AttachWorkflowRunInternalAsync(Guid transferId, Guid workflowRunId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> UpdateTransferLocationAsync(Guid transferId, UpdateTransferLocationRequest request, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> AcceptTransferAsync(Guid transferId, Guid officerId, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<ApiResponse<TransferResponse>> DeclineTransferAsync(Guid transferId, Guid officerId, string? reason = null, CancellationToken ct = default) => throw new NotImplementedException();
        public Task<PagedResponse<TransferResponse>> GetAssignedTransfersAsync(Guid officerId, int page = 1, int pageSize = 20, CancellationToken ct = default) => throw new NotImplementedException();
    }
}
