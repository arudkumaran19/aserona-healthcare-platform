using System;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Features.Interoperability.Fhir.Models;
using Aserona.Api.Features.Inventory.Models;
using Aserona.Api.Features.Procurement.Models;
using Medicine = Aserona.Api.Features.Inventory.Models.Medicine;

namespace Aserona.Api.Features.Interoperability.Fhir.Services;

public interface IFhirMappingService
{
    FhirLocation ToFhirLocation(Facility facility);

    FhirOrganization ToFhirOrganization(Supplier supplier);

    FhirSupplyRequest ToFhirSupplyRequest(ReplenishmentRequest request, Medicine? medicine, Facility? facility);

    FhirMedicationRequest ToFhirMedicationRequest(ReplenishmentRequest request, Medicine? medicine, Facility? facility);

    FhirSupplyDelivery ToFhirSupplyDelivery(Delivery delivery, Facility? destination, Supplier? supplier);

    FhirAuditEvent ToFhirAuditEvent(SystemAuditLog log);

    Task<ReplenishmentRequest> CreateFromFhirSupplyRequestAsync(
        FhirSupplyRequest fhirRequest,
        Guid? tenantId,
        CancellationToken ct = default);

    Task<ReplenishmentRequest> CreateFromFhirMedicationRequestAsync(
        FhirMedicationRequest fhirRequest,
        Guid? tenantId,
        CancellationToken ct = default);
}
