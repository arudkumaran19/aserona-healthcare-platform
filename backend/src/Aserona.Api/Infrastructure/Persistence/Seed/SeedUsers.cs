using Aserona.Api.Features.Auth.Models;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Infrastructure.Persistence.Seed;

public static class SeedUsers
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();

        var roleManager =
            scope.ServiceProvider
                .GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager =
            scope.ServiceProvider
                .GetRequiredService<UserManager<ApplicationUser>>();
        var dbContext =
            scope.ServiceProvider
                .GetRequiredService<AseronaDbContext>();

        // Seed both enum-based and blueprint-standard role names for full compatibility
        var roles = new[]
        {
            "OperationalStaff", "STORE_OFFICER",
            "FacilityManager", "FACILITY_MANAGER",
            "SupplierOfficer", "SUPPLIER_OFFICER",
            "Administrator", "ADMIN",
            "FieldOfficer", "FIELD_OFFICER"
        };

        foreach (var roleName in roles)
        {
            if (await roleManager.RoleExistsAsync(roleName))
            {
                continue;
            }

            var result = await roleManager.CreateAsync(
                new IdentityRole<Guid>(roleName));

            if (!result.Succeeded)
            {
                var errors = string.Join(
                    "; ",
                    result.Errors.Select(error => error.Description));

                throw new InvalidOperationException(
                    $"Failed to seed role '{roleName}': {errors}");
            }
        }

        // Seed deterministic demo users for development and testing
        var defaultUsers = new[]
        {
            (Email: "manager@aserona.com", Roles: new[] { "FacilityManager", "FACILITY_MANAGER" }),
            (Email: "user@aserona.com", Roles: new[] { "FacilityManager", "FACILITY_MANAGER" }),
            (Email: "officer@aserona.com", Roles: new[] { "FieldOfficer", "FIELD_OFFICER" }),
            (Email: "store@aserona.com", Roles: new[] { "OperationalStaff", "STORE_OFFICER" }),
            (Email: "supplier@aserona.com", Roles: new[] { "SupplierOfficer", "SUPPLIER_OFFICER" }),
            (Email: "admin@aserona.com", Roles: new[] { "Administrator", "ADMIN" }),
        };

        const string defaultPassword = "Password123!";

        var allFacilityIds = new[]
        {
            SeedData.CentralFacilityId,
            SeedData.NorthClinicFacilityId,
            SeedData.EastHospitalFacilityId,
            SeedData.WestDispensaryFacilityId
        };

        foreach (var u in defaultUsers)
        {
            var (tenantType, primaryFacilityId, supplierId) = u.Email switch
            {
                "admin@aserona.com" => (TenantType.RegulatoryAuthority, (Guid?)null, (Guid?)null),
                "manager@aserona.com" => (TenantType.Hospital, (Guid?)SeedData.CentralFacilityId, (Guid?)null),
                "user@aserona.com" => (TenantType.Hospital, (Guid?)SeedData.CentralFacilityId, (Guid?)null),
                "store@aserona.com" => (TenantType.Hospital, (Guid?)SeedData.CentralFacilityId, (Guid?)null),
                "officer@aserona.com" => (TenantType.Hospital, (Guid?)SeedData.EastHospitalFacilityId, (Guid?)null),
                "supplier@aserona.com" => (TenantType.Supplier, (Guid?)null, (Guid?)SeedData.Supplier1Id),
                _ => (TenantType.Hospital, (Guid?)null, (Guid?)null)
            };

            var user = await userManager.FindByEmailAsync(u.Email);
            if (user is null)
            {
                user = new ApplicationUser
                {
                    Id = Guid.NewGuid(),
                    UserName = u.Email,
                    Email = u.Email,
                    EmailConfirmed = true,
                    TenantType = tenantType,
                    FacilityId = primaryFacilityId,
                    SupplierId = supplierId
                };

                var createRes = await userManager.CreateAsync(user, defaultPassword);
                if (!createRes.Succeeded)
                {
                    var errors = string.Join("; ", createRes.Errors.Select(e => e.Description));
                    throw new InvalidOperationException($"Failed to create seed user {u.Email}: {errors}");
                }
            }
            else
            {
                user.TenantType = tenantType;
                user.FacilityId = primaryFacilityId;
                user.SupplierId = supplierId;
                await userManager.UpdateAsync(user);

                // Ensure default password works
                var validPass = await userManager.CheckPasswordAsync(user, defaultPassword);
                if (!validPass)
                {
                    var resetToken = await userManager.GeneratePasswordResetTokenAsync(user);
                    await userManager.ResetPasswordAsync(user, resetToken, defaultPassword);
                }
            }

            // Ensure roles
            var existingRoles = await userManager.GetRolesAsync(user);
            var missingRoles = u.Roles.Where(r => !existingRoles.Contains(r)).ToArray();
            if (missingRoles.Length > 0)
            {
                await userManager.AddToRolesAsync(user, missingRoles);
            }

            // Determine legitimate facility assignments:
            // - admin@aserona.com: System Administrator has system-wide scope; no personal facility forced.
            // - manager@aserona.com: Assigned to Central Facility.
            // - user@aserona.com: Multi-facility manager assigned to Central Facility & Northside Community Clinic.
            // - store@aserona.com: Operational Staff assigned to Central Facility.
            // - officer@aserona.com: Field Officer assigned to Eastview General Hospital.
            // - supplier@aserona.com: External supplier representative; no internal healthcare facility assigned.
            var targetFacilities = u.Email switch
            {
                "manager@aserona.com" => new[] { SeedData.CentralFacilityId },
                "user@aserona.com" => new[] { SeedData.CentralFacilityId, SeedData.NorthClinicFacilityId },
                "store@aserona.com" => new[] { SeedData.CentralFacilityId },
                "officer@aserona.com" => new[] { SeedData.EastHospitalFacilityId },
                "admin@aserona.com" => Array.Empty<Guid>(),
                "supplier@aserona.com" => Array.Empty<Guid>(),
                _ => Array.Empty<Guid>()
            };

            // Synchronize UserFacility associations
            var existingAssignments = await dbContext.UserFacilities
                .Where(uf => uf.UserId == user.Id)
                .ToListAsync();

            var obsolete = existingAssignments
                .Where(uf => !targetFacilities.Contains(uf.FacilityId))
                .ToList();

            if (obsolete.Count > 0)
            {
                dbContext.UserFacilities.RemoveRange(obsolete);
            }

            var existingIds = existingAssignments.Select(uf => uf.FacilityId).ToHashSet();
            foreach (var facId in targetFacilities)
            {
                if (!existingIds.Contains(facId))
                {
                    dbContext.UserFacilities.Add(new UserFacility
                    {
                        UserId = user.Id,
                        FacilityId = facId
                    });
                }
            }
        }

        // Seed default enterprise identity providers for OIDC and SAML 2.0 authentication
        if (!await dbContext.IdentityProviderConfigs.AnyAsync())
        {
            dbContext.IdentityProviderConfigs.AddRange(
                new IdentityProviderConfig
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                    TenantId = Guid.Empty,
                    DisplayName = "Google Workspace (Google Accounts)",
                    ProviderType = IdentityProviderType.OIDC,
                    Issuer = "https://accounts.google.com",
                    ClientId = "aserona-google-workspace.apps.googleusercontent.com",
                    MetadataUrl = "https://accounts.google.com/o/oauth2/v2/auth",
                    AllowLocalLoginFallback = true,
                    AutoProvisionUsers = true,
                    DefaultRole = UserRole.FacilityManager,
                    IsEnabled = true
                },
                new IdentityProviderConfig
                {
                    Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                    TenantId = Guid.Empty,
                    DisplayName = "Microsoft Entra ID (Office 365 / Outlook)",
                    ProviderType = IdentityProviderType.OIDC,
                    Issuer = "https://login.microsoftonline.com/common/v2.0",
                    ClientId = "aserona-microsoft-entra-id",
                    MetadataUrl = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
                    AllowLocalLoginFallback = true,
                    AutoProvisionUsers = true,
                    DefaultRole = UserRole.FacilityManager,
                    IsEnabled = true
                },
                new IdentityProviderConfig
                {
                    Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                    TenantId = Guid.Empty,
                    DisplayName = "Mayo Clinic Health Network (SAML 2.0)",
                    ProviderType = IdentityProviderType.SAML2,
                    Issuer = "https://federation.mayoclinic.org/adfs/services/trust",
                    ClientId = "urn:aserona:sp",
                    EntityId = "urn:aserona:sp",
                    AllowLocalLoginFallback = true,
                    AutoProvisionUsers = true,
                    DefaultRole = UserRole.OperationalStaff,
                    IsEnabled = true
                }
            );
        }

        await dbContext.SaveChangesAsync();
    }
}