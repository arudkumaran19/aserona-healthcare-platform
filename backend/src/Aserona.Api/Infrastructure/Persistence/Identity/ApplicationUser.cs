using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Features.Procurement.Models;
using Microsoft.AspNetCore.Identity;

namespace Aserona.Api.Infrastructure.Persistence.Identity;

public sealed class ApplicationUser : IdentityUser<Guid>
{
    public TenantType TenantType { get; set; } = TenantType.Hospital;

    public Guid? FacilityId { get; set; }

    public Facility? Facility { get; set; }

    public Guid? SupplierId { get; set; }

    public Supplier? Supplier { get; set; }
}
