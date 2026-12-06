using System;
using System.Collections.Generic;

namespace Aserona.Api.Features.SupplyIntelligence.DTOs;

public sealed record KpiMetricDefinition(
    string Key,
    string Name,
    string Category,
    string Meaning,
    string Formula,
    string NumeratorDescription,
    string DenominatorDescription,
    string DataSource,
    string CalculationFrequency,
    decimal BaselineValue,
    decimal TargetValue,
    string TargetStatus, // "ValidatedTarget" vs "HypothesisTargetPendingVerification"
    string OperationalOwner,
    string LimitationsAndCaveats,
    decimal CurrentValue,
    string Unit
);

public sealed record SupplyIntelligenceKpiSummaryResponse(
    DateTime GeneratedAtUtc,
    string Period,
    List<KpiMetricDefinition> Metrics
);

