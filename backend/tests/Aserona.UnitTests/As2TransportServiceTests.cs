using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Interoperability.Edi.DTOs;
using Aserona.Api.Features.Interoperability.Edi.Models;
using Aserona.Api.Features.Interoperability.Edi.Services;
using Xunit;

namespace Aserona.UnitTests;

public sealed class As2TransportServiceTests
{
    private readonly FakeEdiGatewayService _fakeEdiGateway;
    private readonly As2TransportService _service;

    public As2TransportServiceTests()
    {
        _fakeEdiGateway = new FakeEdiGatewayService();
        _service = new As2TransportService(_fakeEdiGateway);
    }

    [Fact]
    public void CalculateMicSha256_ProducesConsistentHash()
    {
        string payload = "ISA*00*          *00*          *ZZ*SENDER         *ZZ*RECEIVER       *261110*0700*U*00401*000000001*0*T*:~";
        string mic1 = _service.CalculateMicSha256(payload);
        string mic2 = _service.CalculateMicSha256(payload);

        Assert.False(string.IsNullOrWhiteSpace(mic1));
        Assert.Equal(mic1, mic2);
    }

    [Fact]
    public async Task PackageOutboundAs2Async_GeneratesRfc4130EnvelopeWithMic()
    {
        var request = new OutboundAs2Request(
            As2To: "MCKESSON-CORP",
            X12Payload: "ST*850*0001~BEG*00*NE*PO-2026-001**20261110~SE*3*0001~",
            TransactionType: "850",
            BusinessReferenceId: "PO-2026-001"
        );

        var package = await _service.PackageOutboundAs2Async(request, Guid.NewGuid(), CancellationToken.None);

        Assert.NotNull(package);
        Assert.StartsWith("<outbound-", package.MessageId);
        Assert.Equal("ASERONA-HEALTH", package.As2From);
        Assert.Equal("MCKESSON-CORP", package.As2To);
        Assert.Contains("AS2-Version: 1.2", package.EnvelopeHeaders);
        Assert.Contains("Disposition-Notification-To:", package.EnvelopeHeaders);
        Assert.False(string.IsNullOrWhiteSpace(package.MicSha256));
    }

    [Fact]
    public async Task ReceiveInboundAs2Async_ValidPayload_ReturnsSynchronousMdnWithMic()
    {
        string rawX12 = "ISA*00*          *00*          *ZZ*MCKESSON       *ZZ*ASERONA        *261110*0700*U*00401*000000001*0*T*:~GS*SH*MCK*ASERONA*20261110*0700*1*X*004010~ST*856*0001~BSN*00*SHIP-1001*20261110*0700~SE*3*0001~GE*1*1~IEA*1*000000001~";

        var inboundMsg = new InboundAs2Message(
            As2From: "MCKESSON-CORP",
            As2To: "ASERONA-HEALTH",
            MessageId: "<inbound-test-01@mckesson.com>",
            Payload: rawX12,
            DispositionNotificationTo: "as2@mckesson.com"
        );

        var result = await _service.ReceiveInboundAs2Async(inboundMsg, Guid.NewGuid(), CancellationToken.None);

        Assert.True(result.Success);
        Assert.Equal("<inbound-test-01@mckesson.com>", result.MessageId);
        Assert.Contains("processed", result.MdnDisposition);
        Assert.NotNull(result.MdnRaw);
        Assert.Contains("Received-Content-MIC:", result.MdnRaw);
        Assert.Contains("Reporting-UA: Aserona-Healthcare-AS2-Gateway/2.0", result.MdnRaw);
    }

    private sealed class FakeEdiGatewayService : IEdiGatewayService
    {
        public Task<EdiProcessResultDto> ProcessInboundEdiAsync(string rawX12, Guid? tenantId, CancellationToken ct = default)
        {
            return Task.FromResult(new EdiProcessResultDto(
                Success: true,
                TransactionType: "856",
                ControlNumber: "0001",
                BusinessReferenceId: "SHIP-1001",
                Status: "PROCESSED",
                ErrorMessage: null,
                FunctionalAcknowledgementX12: "ISA*...~ST*997*0001~AK1*SH*1~AK9*A*1*1*1~SE*4*0001~"
            ));
        }

        public Task<string> GenerateOutboundPo850Async(Guid purchaseOrderId, string partnerCode, CancellationToken ct = default)
        {
            return Task.FromResult("ST*850*0001~SE*2*0001~");
        }

        public Task<List<EdiTransaction>> QueryTransactionsAsync(EdiTransactionQuery query, Guid? tenantId, CancellationToken ct = default)
        {
            return Task.FromResult(new List<EdiTransaction>());
        }

        public Task<EdiTransaction?> GetTransactionByIdAsync(Guid id, Guid? tenantId, CancellationToken ct = default)
        {
            return Task.FromResult<EdiTransaction?>(null);
        }
    }
}
