using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Interoperability.Edi.Models;

namespace Aserona.Api.Features.Interoperability.Edi.Services;

public sealed record InboundAs2Message(
    string As2From,
    string As2To,
    string MessageId,
    string Payload,
    string? DispositionNotificationTo = null,
    string? Subject = null
);

public sealed record OutboundAs2Request(
    string As2To,
    string X12Payload,
    string TransactionType,
    string BusinessReferenceId,
    string? PartnerEndpoint = null
);

public sealed record OutboundAs2Package(
    string MessageId,
    string As2From,
    string As2To,
    string ContentType,
    string MicSha256,
    string EnvelopeHeaders,
    string Payload
);

public interface IAs2TransportService
{
    Task<As2TransmissionResult> ReceiveInboundAs2Async(
        InboundAs2Message message,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<OutboundAs2Package> PackageOutboundAs2Async(
        OutboundAs2Request request,
        Guid? tenantId,
        CancellationToken ct = default);

    string CalculateMicSha256(string payload);
}
