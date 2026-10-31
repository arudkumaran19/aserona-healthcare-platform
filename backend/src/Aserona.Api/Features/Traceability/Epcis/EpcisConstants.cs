namespace Aserona.Api.Features.Traceability.Epcis;

/// <summary>
/// Standard GS1 EPCIS 2.0 and Core Business Vocabulary (CBV 2.0) identifiers and URIs.
/// </summary>
public static class EpcisConstants
{
    public const string SchemaVersion = "2.0";
    public const string DefaultContext = "https://ref.gs1.org/standards/epcis/2.0.0/epcis-context.jsonld";

    public static class EventTypes
    {
        public const string ObjectEvent = "ObjectEvent";
        public const string AggregationEvent = "AggregationEvent";
        public const string TransactionEvent = "TransactionEvent";
        public const string TransformationEvent = "TransformationEvent";
    }

    public static class Actions
    {
        public const string Observe = "OBSERVE";
        public const string Add = "ADD";
        public const string Delete = "DELETE";
    }

    public static class BizSteps
    {
        public const string Commissioning = "urn:epcglobal:cbv:bizstep:commissioning";
        public const string Receiving = "urn:epcglobal:cbv:bizstep:receiving";
        public const string Shipping = "urn:epcglobal:cbv:bizstep:shipping";
        public const string Packing = "urn:epcglobal:cbv:bizstep:packing";
        public const string Unpacking = "urn:epcglobal:cbv:bizstep:unpacking";
        public const string Inspecting = "urn:epcglobal:cbv:bizstep:inspecting";
        public const string Decommissioning = "urn:epcglobal:cbv:bizstep:decommissioning";
        public const string Holding = "urn:epcglobal:cbv:bizstep:holding";
    }

    public static class Dispositions
    {
        public const string Active = "urn:epcglobal:cbv:disp:active";
        public const string InTransit = "urn:epcglobal:cbv:disp:in_transit";
        public const string InProgress = "urn:epcglobal:cbv:disp:in_progress";
        public const string Quarantined = "urn:epcglobal:cbv:disp:quarantined";
        public const string Recalled = "urn:epcglobal:cbv:disp:recalled";
        public const string Destroyed = "urn:epcglobal:cbv:disp:destroyed";
    }

    public static class BizTransactionTypes
    {
        public const string PurchaseOrder = "urn:epcglobal:cbv:btt:po";
        public const string DespatchAdvice = "urn:epcglobal:cbv:btt:desadv";
        public const string Invoice = "urn:epcglobal:cbv:btt:inv";
    }
}

