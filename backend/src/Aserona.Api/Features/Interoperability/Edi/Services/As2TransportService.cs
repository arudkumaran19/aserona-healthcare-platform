using System;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Features.Interoperability.Edi.Models;

namespace Aserona.Api.Features.Interoperability.Edi.Services;

public sealed class As2TransportService(IEdiGatewayService ediGatewayService) : IAs2TransportService
{
    private const string DefaultAs2Identifier = "ASERONA-HEALTH";

    public async Task<As2TransmissionResult> ReceiveInboundAs2Async(
        InboundAs2Message message,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(message.Payload))
        {
            return new As2TransmissionResult(
                Success: false,
                MessageId: message.MessageId,
                As2From: message.As2From,
                As2To: message.As2To,
                MicHash: string.Empty,
                MdnDisposition: "automatic-action/MDN-sent-automatically; failed/failure: empty-payload",
                MdnRaw: null,
                ErrorMessage: "Inbound AS2 payload was empty."
            );
        }

        string mic = CalculateMicSha256(message.Payload);

        try
        {
            var ediResult = await ediGatewayService.ProcessInboundEdiAsync(message.Payload, tenantId, ct);

            string disposition = ediResult.Success
                ? "automatic-action/MDN-sent-automatically; processed"
                : $"automatic-action/MDN-sent-automatically; processed/warning: {ediResult.Status.ToLowerInvariant()}";

            var mdnBuilder = new StringBuilder();
            mdnBuilder.AppendLine("AS2-Version: 1.2");
            mdnBuilder.AppendLine($"AS2-To: {message.As2From}");
            mdnBuilder.AppendLine($"AS2-From: {message.As2To}");
            mdnBuilder.AppendLine($"Message-ID: <mdn-{Guid.NewGuid():N}@aserona.health>");
            mdnBuilder.AppendLine("Content-Type: message/disposition-notification");
            mdnBuilder.AppendLine();
            mdnBuilder.AppendLine("Reporting-UA: Aserona-Healthcare-AS2-Gateway/2.0");
            mdnBuilder.AppendLine($"Original-Recipient: rfc822; {message.As2To}");
            mdnBuilder.AppendLine($"Final-Recipient: rfc822; {message.As2To}");
            mdnBuilder.AppendLine($"Original-Message-ID: {message.MessageId}");
            mdnBuilder.AppendLine($"Disposition: {disposition}");
            mdnBuilder.AppendLine($"Received-Content-MIC: {mic}, sha256");

            if (!ediResult.Success)
            {
                mdnBuilder.AppendLine($"Error-Description: {ediResult.ErrorMessage}");
            }

            return new As2TransmissionResult(
                Success: ediResult.Success,
                MessageId: message.MessageId,
                As2From: message.As2From,
                As2To: message.As2To,
                MicHash: mic,
                MdnDisposition: disposition,
                MdnRaw: mdnBuilder.ToString(),
                ErrorMessage: ediResult.ErrorMessage
            );
        }
        catch (Exception ex)
        {
            string failedDisposition = "automatic-action/MDN-sent-automatically; failed/error: processing-exception";
            var failedMdn = new StringBuilder();
            failedMdn.AppendLine("AS2-Version: 1.2");
            failedMdn.AppendLine($"AS2-To: {message.As2From}");
            failedMdn.AppendLine($"AS2-From: {message.As2To}");
            failedMdn.AppendLine($"Original-Message-ID: {message.MessageId}");
            failedMdn.AppendLine($"Disposition: {failedDisposition}");
            failedMdn.AppendLine($"Received-Content-MIC: {mic}, sha256");
            failedMdn.AppendLine($"Error-Description: {ex.Message}");

            return new As2TransmissionResult(
                Success: false,
                MessageId: message.MessageId,
                As2From: message.As2From,
                As2To: message.As2To,
                MicHash: mic,
                MdnDisposition: failedDisposition,
                MdnRaw: failedMdn.ToString(),
                ErrorMessage: ex.Message
            );
        }
    }

    public Task<OutboundAs2Package> PackageOutboundAs2Async(
        OutboundAs2Request request,
        Guid? tenantId,
        CancellationToken ct = default)
    {
        string messageId = $"<outbound-{Guid.NewGuid():N}@aserona.health>";
        string mic = CalculateMicSha256(request.X12Payload);

        var headers = new StringBuilder();
        headers.AppendLine("AS2-Version: 1.2");
        headers.AppendLine($"AS2-From: {DefaultAs2Identifier}");
        headers.AppendLine($"AS2-To: {request.As2To}");
        headers.AppendLine($"Message-ID: {messageId}");
        headers.AppendLine("Content-Type: application/edi-x12");
        headers.AppendLine("Disposition-Notification-To: as2@aserona.health");
        headers.AppendLine("Disposition-Notification-Options: signed-receipt-protocol=optional, pkcs7-signature; signed-receipt-micalg=optional, sha256");

        var package = new OutboundAs2Package(
            MessageId: messageId,
            As2From: DefaultAs2Identifier,
            As2To: request.As2To,
            ContentType: "application/edi-x12",
            MicSha256: mic,
            EnvelopeHeaders: headers.ToString(),
            Payload: request.X12Payload
        );

        return Task.FromResult(package);
    }

    public string CalculateMicSha256(string payload)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(payload.Replace("\r\n", "\n"));
        byte[] hash = SHA256.HashData(bytes);
        return Convert.ToBase64String(hash);
    }
}
