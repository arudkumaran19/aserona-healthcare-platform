namespace Aserona.Api.Features.Traceability.Enums;

/// <summary>
/// GS1 / DSCSA aligned lifecycle states for serialized pharmaceutical products.
/// </summary>
public enum SerializationLifecycleState
{
    Created = 0,
    Commissioned = 1,
    Packed = 2,
    Aggregated = 3,
    Shipped = 4,
    Received = 5,
    Disaggregated = 6,
    Decommissioned = 7,
    Quarantined = 8,
    Recalled = 9
}

