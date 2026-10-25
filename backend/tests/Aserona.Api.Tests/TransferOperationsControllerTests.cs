using System;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Xunit;
using Aserona.Api.Common;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Redistribution;
using Aserona.Api.Features.Redistribution.DTOs;
using Aserona.Api.Features.Redistribution.Services;

namespace Aserona.Api.Tests;

public class TransferOperationsControllerTests
{
    private readonly Mock<ITransferService> _transferServiceMock = new();
    private readonly TransferOperationsController _controller;

    public TransferOperationsControllerTests()
    {
        _controller = new TransferOperationsController(_transferServiceMock.Object);
    }

    [Fact]
    public async Task GetTransferSummary_Returns200Ok_WithAccurateMetrics()
    {
        // Arrange
        var expected = new TransferSummaryResponse
        {
            PendingApproval = 3,
            ApprovedOrReserved = 5,
            InTransit = 2,
            Delivered = 10,
            TotalTransfers = 20
        };

        _transferServiceMock
            .Setup(s => s.GetTransferSummaryAsync(It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(expected);

        // Act
        var result = await _controller.GetTransferSummary(null, CancellationToken.None);

        // Assert
        result.Should().BeOfType<OkObjectResult>();
        var okResult = (OkObjectResult)result;
        okResult.Value.Should().BeEquivalentTo(expected);
    }

    [Fact]
    public async Task UpdateTransfer_WhenSuccessful_Returns200Ok()
    {
        // Arrange
        var transferId = Guid.NewGuid();
        var request = new UpdateTransferRequest
        {
            Quantity = 150,
            Priority = TransferPriority.High,
            Notes = "Urgent redistribution requested"
        };

        var response = new TransferResponse
        {
            Id = transferId,
            Priority = TransferPriority.High,
            Notes = "Urgent redistribution requested"
        };

        _transferServiceMock
            .Setup(s => s.UpdateTransferAsync(transferId, request, It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ApiResponse<TransferResponse>.Ok(response));

        // Act
        var result = await _controller.UpdateTransfer(transferId, request, CancellationToken.None);

        // Assert
        result.Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task UpdateTransfer_WhenFails_Returns400BadRequest()
    {
        // Arrange
        var transferId = Guid.NewGuid();
        var request = new UpdateTransferRequest { Quantity = 50 };

        _transferServiceMock
            .Setup(s => s.UpdateTransferAsync(transferId, request, It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ApiResponse<TransferResponse>.Fail("Transfers in status 'Approved' cannot be updated."));

        // Act
        var result = await _controller.UpdateTransfer(transferId, request, CancellationToken.None);

        // Assert
        result.Should().BeOfType<BadRequestObjectResult>();
    }

    [Fact]
    public async Task CancelTransfer_WhenSuccessful_Returns200Ok()
    {
        // Arrange
        var transferId = Guid.NewGuid();
        var response = new TransferResponse
        {
            Id = transferId,
            Status = TransferStatus.Cancelled
        };

        _transferServiceMock
            .Setup(s => s.CancelTransferAsync(transferId, It.IsAny<Guid>(), "No longer needed", It.IsAny<CancellationToken>()))
            .ReturnsAsync(ApiResponse<TransferResponse>.Ok(response));

        // Act
        var result = await _controller.CancelTransfer(transferId, "No longer needed", CancellationToken.None);

        // Assert
        result.Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task CancelTransfer_WhenAlreadyDelivered_Returns400BadRequest()
    {
        // Arrange
        var transferId = Guid.NewGuid();

        _transferServiceMock
            .Setup(s => s.CancelTransferAsync(transferId, It.IsAny<Guid>(), null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(ApiResponse<TransferResponse>.Fail("Cannot cancel transfer already in status 'Received'."));

        // Act
        var result = await _controller.CancelTransfer(transferId, null, CancellationToken.None);

        // Assert
        result.Should().BeOfType<BadRequestObjectResult>();
    }
}
