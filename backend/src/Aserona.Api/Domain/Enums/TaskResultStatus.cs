namespace Aserona.Api.Domain.Enums;

using System.Text.Json.Serialization;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum TaskResultStatus
{
    Success,
    PartialResult,
    NeedsClarification,
    UnsupportedRequest,
    RejectedByValidation,
    Unauthorized,
    DataUnavailable,
    DependencyUnavailable,
    ExecutionFailed
}
