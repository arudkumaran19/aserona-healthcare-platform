using Aserona.Api.Domain.Enums;

namespace Aserona.Api.Features.Auth.DTOs;

public sealed record RegisterRequest(
    string Email,
    string Password,
    string ConfirmPassword,
    string FirstName,
    string LastName,
    UserRole Role);