namespace Aserona.Api.Common;

public static class ErrorCode
{
    // Canonical categories
    public const string InvalidRequest = "INVALID_REQUEST";
    public const string MissingRequiredInformation = "MISSING_REQUIRED_INFORMATION";
    public const string ResourceNotFound = "RESOURCE_NOT_FOUND";
    public const string AuthenticationFailure = "AUTHENTICATION_FAILURE";
    public const string AuthorizationFailure = "AUTHORIZATION_FAILURE";
    public const string BusinessRuleViolation = "BUSINESS_RULE_VIOLATION";
    public const string UnsupportedCapability = "UNSUPPORTED_CAPABILITY";
    public const string DataUnavailable = "DATA_UNAVAILABLE";
    public const string ExternalDependencyUnavailable = "EXTERNAL_DEPENDENCY_UNAVAILABLE";
    public const string Timeout = "TIMEOUT";
    public const string RateLimiting = "RATE_LIMITING";
    public const string InvalidToolArguments = "INVALID_TOOL_ARGUMENTS";
    public const string InvalidAgentOutput = "INVALID_AGENT_OUTPUT";
    public const string InternalServerError = "INTERNAL_SERVER_ERROR";

    // Domain-specific stable codes
    public const string CapabilityNotFound = "CAPABILITY_NOT_FOUND";
    public const string CapabilityNotOperational = "CAPABILITY_NOT_OPERATIONAL";
    public const string ReadOnlyBreach = "READ_ONLY_BREACH";
    public const string AccessDenied = "ACCESS_DENIED";
    public const string InvalidIdentity = "INVALID_IDENTITY";
    public const string InsufficientStock = "INSUFFICIENT_STOCK";
}
