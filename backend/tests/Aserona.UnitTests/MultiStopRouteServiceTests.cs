using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Infrastructure.Persistence;
using Xunit;

namespace Aserona.UnitTests;

public sealed class MultiStopRouteServiceTests
{
    private readonly AseronaDbContext _db;
    private readonly MultiStopRouteService _service;

    private readonly Guid _originId = Guid.NewGuid();
    private readonly Guid _stop1Id = Guid.NewGuid();
    private readonly Guid _stop2Id = Guid.NewGuid();
    private readonly Guid _stop3Id = Guid.NewGuid();

    public MultiStopRouteServiceTests()
    {
        var options = new DbContextOptionsBuilder<AseronaDbContext>()
            .UseInMemoryDatabase(databaseName: $"MultiStopDb_{Guid.NewGuid()}")
            .Options;

        _db = new AseronaDbContext(options);
        var fakeRouting = new FakeRoutingService();
        _service = new MultiStopRouteService(_db, fakeRouting, NullLogger<MultiStopRouteService>.Instance);

        SeedTestData();
    }

    private void SeedTestData()
    {
        var origin = new Facility
        {
            Id = _originId,
            Name = "Colombo Central Medical Store",
            Code = "CMS-01",
            Latitude = 6.9271,
            Longitude = 79.8612,
            IsActive = true
        };

        var stop1 = new Facility
        {
            Id = _stop1Id,
            Name = "Gampaha Base Hospital",
            Code = "GBH-01",
            Latitude = 7.0897,
            Longitude = 79.9925,
            IsActive = true
        };

        var stop2 = new Facility
        {
            Id = _stop2Id,
            Name = "Kandy Teaching Hospital",
            Code = "KTH-01",
            Latitude = 7.2906,
            Longitude = 80.6337,
            IsActive = true
        };

        var stop3 = new Facility
        {
            Id = _stop3Id,
            Name = "Kurunegala Teaching Hospital",
            Code = "KRH-01",
            Latitude = 7.4863,
            Longitude = 80.3623,
            IsActive = true
        };

        _db.Facilities.AddRange(origin, stop1, stop2, stop3);
        _db.SaveChanges();
    }

    [Fact]
    public async Task OptimizeRoute_RejectsFacilityWithZeroCoordinates()
    {
        // Arrange
        var badFacility = new Facility
        {
            Id = Guid.NewGuid(),
            Name = "Zero Island Clinic",
            Code = "ZIC-00",
            Latitude = 0.0,
            Longitude = 0.0,
            IsActive = true
        };
        _db.Facilities.Add(badFacility);
        await _db.SaveChangesAsync();

        var request = new MultiStopRouteRequest(
            OriginFacilityId: _originId,
            StopFacilityIds: new List<Guid> { badFacility.Id });

        // Act & Assert
        await Assert.ThrowsAsync<ArgumentException>(() =>
            _service.OptimizeRouteAsync(request));
    }

    [Fact]
    public async Task OptimizeRoute_ProducesSequencedStopsAndProposedStatus()
    {
        // Arrange
        var request = new MultiStopRouteRequest(
            OriginFacilityId: _originId,
            StopFacilityIds: new List<Guid> { _stop2Id, _stop1Id, _stop3Id });

        // Act
        var result = await _service.OptimizeRouteAsync(request);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("PROPOSED", result.Status);
        Assert.False(result.IsApproved);
        Assert.Equal(4, result.OrderedStops.Count); // Origin + 3 stops
        Assert.Equal(0, result.OrderedStops[0].SequenceOrder);
        Assert.Equal(_originId, result.OrderedStops[0].FacilityId);

        // The nearest stop to Colombo is Gampaha (stop1)
        Assert.Equal(_stop1Id, result.OrderedStops[1].FacilityId);

        Assert.Equal(3, result.Legs.Count);
        Assert.True(result.TotalDistanceKm > 0);
        Assert.True(result.TotalDurationMinutes > 0);
    }

    [Fact]
    public async Task ApproveRoute_RequiresHumanReviewAndUpdatesStatusToApproved()
    {
        // Arrange
        var routeId = Guid.NewGuid();
        var request = new ApproveMultiStopRouteRequest(
            RouteId: routeId,
            Notes: "Approved for medical courier dispatch");

        // Act
        var response = await _service.ApproveRouteAsync(request, Guid.NewGuid(), "LogisticsOfficer");

        // Assert
        Assert.Equal("APPROVED", response.Status);
        Assert.Equal(routeId, response.RouteId);
    }

    private sealed class FakeRoutingService : IRoutingService
    {
        public Task<RouteResponse> CalculateRouteAsync(Facility source, Facility destination, CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                SourceFacilityId = source.Id,
                DestinationFacilityId = destination.Id,
                DistanceKm = 35.0m,
                DurationMinutes = 45.0m
            });
        }

        public Task<RouteResponse> CalculateRouteCoordinatesAsync(
            double sourceLat, double sourceLon, double destLat, double destLon,
            string sourceName = "", string destName = "", Guid? sourceId = null, Guid? destId = null,
            CancellationToken ct = default)
        {
            return Task.FromResult(new RouteResponse
            {
                DistanceKm = 35.0m,
                DurationMinutes = 45.0m
            });
        }
    }
}

