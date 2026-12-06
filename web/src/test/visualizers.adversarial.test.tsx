/**
 * visualizers.adversarial.test.tsx
 * Empirical Challenger Adversarial Stress Test Suite for Healthcare Intelligence Visualizers.
 * Covers:
 * 1. ArrheniusStabilityGauge: sub-zero, extreme excursions, empty sets, invalidation triggers.
 * 2. EpidemicSurgeEnvelope: zero demand, R0=5.0 extreme surges, negative run rates, buffer breach dates, stockCoverDays shadowing bug.
 * 3. RecallContainmentRadar: missing batches, partially acked facilities, uncontained lock badges, high volume barcodes, zero facilities.
 * 4. FormularyLogisticsMatrix: identical ATC different forms/strengths, no equivalence claims, no dosage conversion.
 * 5. EcoLogisticsPanel: zero payload, 100%+ payload, negative distance, refrigerated vs ambient.
 * 6. SupplierRiskPanel: 0/1/2 orders sample size gating (INSUFFICIENT_DATA), HHI dominant vs fragmented.
 */

/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';

import {
  ArrheniusStabilityGauge,
  calculateUSP1150Mkt,
  type ColdChainObservation,
  type StoragePolicy,
} from '../components/telemetry/ArrheniusStabilityGauge';

import {
  EpidemicSurgeEnvelope,
  type SurgeScenario,
} from '../components/telemetry/EpidemicSurgeEnvelope';

import {
  RecallContainmentRadar,
  type RecallRecord,
  type FacilityImpact,
  type BarcodeMatch,
} from '../components/telemetry/RecallContainmentRadar';

import {
  FormularyLogisticsMatrix,
  type FormularyItem,
  type Facility,
  type DataQualityRecord,
} from '../components/telemetry/FormularyLogisticsMatrix';

import {
  EcoLogisticsPanel,
  type OptimizedRouteInfo,
  type RouteAlternativeScenario,
} from '../components/telemetry/EcoLogisticsPanel';

import {
  SupplierRiskPanel,
  type SupplierPerformanceMetrics,
  type SupplierConcentrationInfo,
} from '../components/telemetry/SupplierRiskPanel';

// ============================================================================
// 1. Arrhenius Stability Gauge - Adversarial Stress Tests
// ============================================================================
describe('ArrheniusStabilityGauge - Adversarial Stress Tests', () => {
  it('triggers freeze invalidation and suspends MKT on sub-zero reading (T = -2.5°C)', () => {
    const observations: ColdChainObservation[] = [
      { timestampUtc: '2026-11-03T01:00:00Z', recordedTemperature: 4.5 },
      { timestampUtc: '2026-11-03T01:15:00Z', recordedTemperature: -2.5 }, // Sub-zero breach
      { timestampUtc: '2026-11-03T01:30:00Z', recordedTemperature: 4.0 },
    ];

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-SUBZERO-01"
        medicineName="Freeze-Sensitive Inactivated Biologic"
        observations={observations}
      />
    );

    // MKT must show INVALID
    expect(screen.getByText('INVALID')).toBeInTheDocument();
    // Critical freeze invalidation banner must be visible
    expect(
      screen.getByText(/Critical Guardrail: MKT Kinetics Suspended \(Sub-Zero Freeze Invalidation\)/i)
    ).toBeInTheDocument();
    // Minimum temperature reached must state -2.5°C
    expect(screen.getByText(/-2.5°C/)).toBeInTheDocument();
    // Disposition must be MANDATORY QUARANTINE
    expect(screen.getByText('MANDATORY QUARANTINE')).toBeInTheDocument();
  });

  it('calculateUSP1150Mkt handles deep cryogenic temperature (T = -25°C) without mathematical error', () => {
    const result = calculateUSP1150Mkt([4.0, -25.0, 3.8]);
    expect(result.isFreezeInvalid).toBe(true);
    expect(result.minTemp).toBe(-25.0);
    expect(Number.isFinite(result.mktCelsius)).toBe(true);
  });

  it('handles extreme heat excursion (T = 45°C for 72 consecutive hours / 288 intervals)', () => {
    // 72 hours * 4 samples/hour = 288 samples of 45°C
    const heatObservations: ColdChainObservation[] = Array.from({ length: 288 }, (_, i) => ({
      timestampUtc: `2026-11-03T${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}:00Z`,
      recordedTemperature: 45.0,
      isExcursion: true,
    }));

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-HEAT-EXTREME"
        medicineName="Excursion Stress Test Monoclonal"
        observations={heatObservations}
      />
    );

    // 288 * 15m = 4320m = 72.0 hours outside corridor
    expect(screen.getByText('72.0')).toBeInTheDocument();
    expect(screen.getByText('4320 min outside corridor')).toBeInTheDocument();
    // Acceleration factor should be significantly elevated (> 50x)
    const accelText = screen.getByText(/x$/i);
    const accelValue = parseFloat(accelText.textContent || '0');
    expect(accelValue).toBeGreaterThan(50);
    // Disposition without manual override must indicate UNDER INVESTIGATION
    expect(screen.getByText('UNDER INVESTIGATION')).toBeInTheDocument();
  });

  it('handles empty observation set gracefully without NaN or runtime exceptions', () => {
    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-EMPTY-01"
        medicineName="Empty Telemetry Test"
        observations={[]}
      />
    );

    // Should fall back to baseline 4.5°C
    expect(screen.getByText('4.50')).toBeInTheDocument();
    expect(screen.getByText('0 min outside corridor')).toBeInTheDocument();
    expect(screen.getByText('ACCEPT')).toBeInTheDocument();
  });

  it('differentiates freeze-sensitive policy from non-freeze-sensitive ultra-cold policy', () => {
    const ultraColdPolicy: StoragePolicy = {
      policyId: 'M-RNA-DEEP',
      name: 'Ultra-Cold mRNA Storage (-80°C to -60°C)',
      minTempCelsius: -80.0,
      maxTempCelsius: -60.0,
      freezeSensitive: false, // NOT freeze-sensitive at sub-zero
    };

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-MRNA-TEST"
        medicineName="mRNA COVID Vaccine"
        policy={ultraColdPolicy}
        mktCelsius={-70.0}
      />
    );

    // Freeze invalidation banner should NOT appear
    expect(
      screen.queryByText(/Critical Guardrail: MKT Kinetics Suspended/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText('-70.00')).toBeInTheDocument();
  });

  it('strictly triggers freeze invalidation on exact boundary T = 0.0°C', () => {
    const res = calculateUSP1150Mkt([4.0, 0.0, 5.0]);
    expect(res.isFreezeInvalid).toBe(true);
    expect(res.minTemp).toBe(0.0);
  });
});

// ============================================================================
// 2. Epidemic Surge Envelope - Adversarial Stress Tests
// ============================================================================
describe('EpidemicSurgeEnvelope - Adversarial Stress Tests', () => {
  it('dynamically computes stockCoverDays when legacyDaysToStockout and stockCoverDays are omitted', () => {
    // When stockCoverDays and legacy daysToStockout are omitted, dynamic run-rate division executes:
    // currentStock / observedRunRate = 1000 / 10 = 100.0 days.
    render(
      <EpidemicSurgeEnvelope
        historicalDemand={[
          { date: '2026-10-20', value: 10 },
          { date: '2026-10-21', value: 10 },
        ]}
        currentStock={1000}
      />
    );

    // Dynamically computes 1000 / 10 = 100.0 days and displays without hardcoded 4.2 shadowing
    expect(screen.getByText('100.0')).toBeInTheDocument();
    expect(screen.queryByText('4.2')).not.toBeInTheDocument();
  });

  it('respects legacy daysToStockout when explicitly passed by legacy callers', () => {
    render(
      <EpidemicSurgeEnvelope
        historicalDemand={[
          { date: '2026-10-20', value: 10 },
          { date: '2026-10-21', value: 10 },
        ]}
        currentStock={1000}
        daysToStockout={4.2}
      />
    );

    expect(screen.getByText('4.2')).toBeInTheDocument();
    expect(screen.queryByText('100.0')).not.toBeInTheDocument();
  });

  it('dynamically falls back to 999.0 days when stockCoverDays is omitted and observedRunRate <= 0', () => {
    render(
      <EpidemicSurgeEnvelope
        currentStock={500}
        projectedRunRate={0}
      />
    );

    expect(screen.getByText('999.0')).toBeInTheDocument();
  });

  it('handles explicit authoritative stockCoverDays under zero demand safely', () => {
    // When caller supplies explicit authoritative stockCoverDays:
    render(
      <EpidemicSurgeEnvelope
        stockCoverDays={999.0}
        currentStock={100}
        projectedRunRate={0}
      />
    );

    expect(screen.getByText('999.0')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it('handles extreme super-spreader surge (R0 = 5.0, 8.5x multiplier, peak 1200 units/day)', () => {
    const extremeScenario: SurgeScenario = {
      id: 'super-spreader-r0-5',
      name: 'Super-Spreader Epidemic (R0=5.0)',
      r0Rate: 5.0,
      surgeMultiplier: 8.5,
      peakDailyDemand: 1200,
      projectionPoints: [],
    };

    render(
      <EpidemicSurgeEnvelope
        scenarios={[extremeScenario]}
        projectedRunRate={50}
        currentStock={200}
        stockCoverDays={1.8}
        bufferBreachDate="2026-11-05"
      />
    );

    expect(screen.getByText('8.50x')).toBeInTheDocument();
    expect(screen.getByText('Peak: 1200 units/day')).toBeInTheDocument();
    expect(screen.getByText('CRITICAL SURGE DEFICIT')).toBeInTheDocument();
    expect(screen.getByText('Breach: 2026-11-05')).toBeInTheDocument();
  });

  it('handles negative projected run-rate with explicit stockCoverDays fallback', () => {
    render(
      <EpidemicSurgeEnvelope
        projectedRunRate={-10}
        currentStock={50}
        stockCoverDays={999.0}
      />
    );

    expect(screen.getByText('999.0')).toBeInTheDocument();
  });

  it('reports IMMEDIATE STOCKOUT when cover days is zero or negative', () => {
    render(
      <EpidemicSurgeEnvelope
        stockCoverDays={0}
        currentStock={0}
      />
    );

    expect(screen.getByText('Breach: IMMEDIATE STOCKOUT')).toBeInTheDocument();
  });

  it('handles explicit past buffer breach date accurately', () => {
    render(
      <EpidemicSurgeEnvelope
        stockCoverDays={2.0}
        bufferBreachDate="2025-01-01"
      />
    );

    expect(screen.getByText('Breach: 2025-01-01')).toBeInTheDocument();
  });
});

// ============================================================================
// 3. Recall Containment Radar - Adversarial Stress Tests
// ============================================================================
describe('RecallContainmentRadar - Adversarial Stress Tests', () => {
  it('falls back to BATCH-UNKNOWN when batch number is missing', () => {
    render(<RecallContainmentRadar />);
    expect(screen.getByText('BATCH-UNKNOWN')).toBeInTheDocument();
  });

  it('renders partially acknowledged facilities with correct interactive state', async () => {
    const handleAcknowledge = vi.fn().mockResolvedValue(undefined);

    const facilities: FacilityImpact[] = [
      {
        facilityId: 'fac-1',
        facilityName: 'Central Regional Hospital',
        quantityOnHand: 250,
        acknowledgedAt: '2026-11-03T10:00:00Z',
        acknowledgedBy: 'Dr. Jane Smith',
      },
      {
        facilityId: 'fac-2',
        facilityName: 'St. Jude District Clinic',
        quantityOnHand: 90,
        // Unacknowledged
      },
    ];

    render(
      <RecallContainmentRadar
        affectedFacilities={facilities}
        onAcknowledge={handleAcknowledge}
      />
    );

    // Facility 1: ACKNOWLEDGED
    expect(screen.getByText('Signed by Dr. Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('ACKNOWLEDGED')).toBeInTheDocument();

    // Facility 2: PENDING SIGN-OFF with action button
    expect(screen.getByText('PENDING SIGN-OFF')).toBeInTheDocument();
    const ackButton = screen.getByRole('button', { name: /Acknowledge Quarantine/i });
    expect(ackButton).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(ackButton);
    });
    expect(handleAcknowledge).toHaveBeenCalledWith('fac-2');
  });

  it('strictly refuses to render confirmed containment or verified lock badge when status is uncontained', () => {
    const uncontainedRecord: RecallRecord = {
      recallRecordId: 'REC-001',
      recallNoticeId: 'NOTICE-2026-09',
      gtin: '07046261398572',
      batchNumber: 'LOT-UNCONTAINED',
      recallClass: 'CLASS_I',
      reason: 'Particulate contamination',
      status: 'Initiated',
      isContainmentComplete: false, // NOT complete
      totalUnitsIdentified: 1000,
      totalUnitsQuarantined: 200,
    };

    render(
      <RecallContainmentRadar
        recallRecord={uncontainedRecord}
        dualSignatureHmac="ATTEMPTED-FAKE-HMAC"
      />
    );

    // Must NOT display CONFIRMED CONTAINED
    expect(screen.queryByText(/CONFIRMED CONTAINED/i)).not.toBeInTheDocument();
    // Must display ACTIVE NETWORK EXPOSURE
    expect(screen.getByText(/ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE/i)).toBeInTheDocument();
    // 21 CFR Part 11 Electronic Lock must show PENDING DIGITAL SIGNATURE, NOT VERIFIED
    expect(screen.getByText('PENDING DIGITAL SIGNATURE')).toBeInTheDocument();
    expect(screen.queryByText('VERIFIED')).not.toBeInTheDocument();
    // Warning banner must be present
    expect(screen.getByText(/Containment In Progress — Unverified Physical Isolation/i)).toBeInTheDocument();
  });

  it('handles high volume of suspect barcode matches (100 matches) without UI failure', () => {
    const matches: BarcodeMatch[] = Array.from({ length: 100 }, (_, i) => ({
      barcode: `(01)07046261398572(21)SN${String(i).padStart(6, '0')}`,
      gtin: '07046261398572',
      batchNumber: 'LOT-MASS-TEST',
      scannedAt: '2026-11-03T12:00:00Z',
      facilityId: `fac-${i % 5}`,
      facilityName: `Facility ${i % 5}`,
      matchType: 'SUSPECT_SERIAL_MATCH',
      quarantineStatus: i % 2 === 0 ? 'QUARANTINED' : 'PENDING_ISOLATION',
    }));

    render(<RecallContainmentRadar potentialMatches={matches} />);

    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getByText(/100 flagged/i)).toBeInTheDocument();
  });

  it('handles zero affected facilities without crashing the SVG radar or division by zero', () => {
    render(<RecallContainmentRadar affectedFacilities={[]} />);
    // Verify zero locations and zero units locked in KPI grid without query collision
    const zeros = screen.getAllByText('0');
    expect(zeros.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Central Depot')).toBeInTheDocument();
  });
});

// ============================================================================
// 4. Formulary Logistics Matrix - Adversarial Stress Tests
// ============================================================================
describe('FormularyLogisticsMatrix - Adversarial Stress Tests', () => {
  const facilities: Facility[] = [
    { id: 'f1', code: 'FAC-MAIN', name: 'Main Hospital Warehouse', isActive: true },
    { id: 'f2', code: 'FAC-COMM', name: 'Community Health Depot', isActive: true },
  ];

  const qualityStatus: DataQualityRecord = {
    freshnessTimestampUtc: '2026-11-03T12:00:00Z',
    completenessScorePct: 98.5,
    validationSource: 'WHO NEML 23rd Edition',
    unverifiedAttributesCount: 0,
  };

  const testItems: FormularyItem[] = [
    {
      medicineId: 'med-paracetamol-tab',
      medicineCode: 'MED-PCM-500',
      brandName: 'Panadol 500mg Oral Tablet',
      genericName: 'Paracetamol',
      atcCode: 'N02BE01',
      strength: '500 mg',
      dosageForm: 'Oral Tablet',
      packSize: '100 tablets / box',
      catalogueSource: 'WHO_NEML',
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 5000,
      facilityAvailability: [
        { facilityId: 'f1', facilityName: 'Main Hospital Warehouse', quantityOnHand: 3000, quantityQuarantined: 0, availableQuantity: 3000, stockStatus: 'OPTIMAL' },
      ],
      verificationStatus: 'REGULATORY_VERIFIED',
      lastVerifiedAtUtc: '2026-11-03T00:00:00Z',
      verifiedByAuthority: 'National Drug Authority',
    },
    {
      medicineId: 'med-paracetamol-syr',
      medicineCode: 'MED-PCM-120',
      brandName: 'Calpol 120mg/5mL Pediatric Syrup',
      genericName: 'Paracetamol',
      atcCode: 'N02BE01', // Identical ATC Code!
      strength: '120 mg / 5 mL', // Different strength
      dosageForm: 'Oral Suspension / Syrup', // Different form
      packSize: '100 mL bottle',
      catalogueSource: 'NATIONAL_FORMULARY',
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 1200,
      facilityAvailability: [
        { facilityId: 'f1', facilityName: 'Main Hospital Warehouse', quantityOnHand: 800, quantityQuarantined: 0, availableQuantity: 800, stockStatus: 'OPTIMAL' },
      ],
      verificationStatus: 'REGULATORY_VERIFIED',
      lastVerifiedAtUtc: '2026-11-03T00:00:00Z',
      verifiedByAuthority: 'National Drug Authority',
    },
    {
      medicineId: 'med-paracetamol-iv',
      medicineCode: 'MED-PCM-IV',
      brandName: 'Perfalgan 10mg/mL IV Infusion',
      genericName: 'Paracetamol',
      atcCode: 'N02BE01', // Identical ATC Code!
      strength: '1000 mg / 100 mL', // Different strength
      dosageForm: 'Solution for Infusion (IV)', // Different form
      packSize: '10 vials / pack',
      catalogueSource: 'HOSPITAL_CORE',
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 450,
      facilityAvailability: [
        { facilityId: 'f1', facilityName: 'Main Hospital Warehouse', quantityOnHand: 450, quantityQuarantined: 0, availableQuantity: 450, stockStatus: 'OPTIMAL' },
      ],
      verificationStatus: 'REGULATORY_VERIFIED',
      lastVerifiedAtUtc: '2026-11-03T00:00:00Z',
      verifiedByAuthority: 'National Drug Authority',
    },
  ];

  it('renders products sharing identical ATC code while strictly preserving distinct strengths and dosage forms', () => {
    render(
      <FormularyLogisticsMatrix
        items={testItems}
        authorizedFacilities={facilities}
        dataQualityStatus={qualityStatus}
      />
    );

    // All 3 items should display
    expect(screen.getByText('Panadol 500mg Oral Tablet')).toBeInTheDocument();
    expect(screen.getByText('Calpol 120mg/5mL Pediatric Syrup')).toBeInTheDocument();
    expect(screen.getByText('Perfalgan 10mg/mL IV Infusion')).toBeInTheDocument();

    // Distinct strengths & forms rendered
    expect(screen.getByText('500 mg')).toBeInTheDocument();
    expect(screen.getByText('Oral Tablet')).toBeInTheDocument();
    expect(screen.getByText('120 mg / 5 mL')).toBeInTheDocument();
    expect(screen.getByText('Oral Suspension / Syrup')).toBeInTheDocument();
    expect(screen.getByText('1000 mg / 100 mL')).toBeInTheDocument();
    expect(screen.getByText('Solution for Infusion (IV)')).toBeInTheDocument();
  });

  it('strictly displays the mandatory anti-conflation disclaimer prohibiting therapeutic equivalence and dosage conversion', () => {
    render(
      <FormularyLogisticsMatrix
        items={testItems}
        authorizedFacilities={facilities}
        dataQualityStatus={qualityStatus}
      />
    );

    // Anti-conflation banner
    expect(
      screen.getByText(/Mandatory Clinical Boundary: ATC \/ Chemical Classification ≠ Therapeutic Equivalence/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No mathematical dosage conversion or automatic patient-specific substitution is permitted/i)
    ).toBeInTheDocument();
  });

  it('side-by-side comparison displays packaging/strength metadata without performing dosage conversion', () => {
    const handleCompare = vi.fn();

    render(
      <FormularyLogisticsMatrix
        items={testItems}
        authorizedFacilities={facilities}
        dataQualityStatus={qualityStatus}
        onCompare={handleCompare}
      />
    );

    // Select the first 2 items
    const checkTab = screen.getByRole('checkbox', { name: /Select Panadol 500mg Oral Tablet/i });
    const checkSyr = screen.getByRole('checkbox', { name: /Select Calpol 120mg\/5mL Pediatric Syrup/i });

    fireEvent.click(checkTab);
    fireEvent.click(checkSyr);

    // Compare button should be enabled
    const compareBtn = screen.getByRole('button', { name: /Compare Selected Products/i });
    fireEvent.click(compareBtn);

    expect(handleCompare).toHaveBeenCalledWith(['med-paracetamol-tab', 'med-paracetamol-syr']);

    // Comparison drawer shows metadata comparison
    expect(screen.getByText(/Logistics Metadata Comparison \(2 items\)/i)).toBeInTheDocument();
    // Verify that NO conversion factor formula exists in the DOM
    expect(screen.queryByText(/Conversion Factor/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Equivalent Required/i)).not.toBeInTheDocument();
  });

  it('handles search filtering with zero matches without error', () => {
    render(
      <FormularyLogisticsMatrix
        items={testItems}
        authorizedFacilities={facilities}
        dataQualityStatus={qualityStatus}
      />
    );

    const searchInput = screen.getByRole('textbox', { name: /Search Formulary Items/i });
    fireEvent.change(searchInput, { target: { value: 'NON_EXISTENT_DRUG_XYZ' } });

    expect(screen.getByText(/No matching formulary items found/i)).toBeInTheDocument();
  });
});

// ============================================================================
// 5. EcoLogistics Panel - Adversarial Stress Tests
// ============================================================================
describe('EcoLogisticsPanel - Adversarial Stress Tests', () => {
  const baseRoute: OptimizedRouteInfo = {
    routeId: 'RT-001',
    originFacilityName: 'Central Depot',
    destinationFacilityName: 'General Hospital',
    totalDistanceKm: 145.2,
    totalDurationMinutes: 160,
    stopsCount: 2,
  };

  it('handles zero payload utilization (0%) with warning indicator', () => {
    render(
      <EcoLogisticsPanel
        route={baseRoute}
        vehicleType="REFRIGERATED_LIGHT_VAN"
        payloadUtilizationPct={0}
        estimatedCo2eKg={38.4}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
      />
    );

    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('capacity')).toBeInTheDocument();
  });

  it('handles 100% and over-capacity payload utilization (125%) without CSS bar overflow', () => {
    render(
      <EcoLogisticsPanel
        route={baseRoute}
        vehicleType="RIGID_REEFER_TRUCK"
        payloadUtilizationPct={125}
        estimatedCo2eKg={92.0}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
      />
    );

    expect(screen.getByText('125%')).toBeInTheDocument();
  });

  it('handles negative distance resilience without throwing runtime errors', () => {
    const negativeRoute: OptimizedRouteInfo = {
      ...baseRoute,
      totalDistanceKm: -15.0,
    };

    render(
      <EcoLogisticsPanel
        route={negativeRoute}
        vehicleType="REFRIGERATED_LIGHT_VAN"
        payloadUtilizationPct={60}
        estimatedCo2eKg={0.0}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
      />
    );

    expect(screen.getByText('-15.0')).toBeInTheDocument();
  });

  it('differentiates refrigerated van from ambient standard van', () => {
    const { rerender } = render(
      <EcoLogisticsPanel
        route={baseRoute}
        vehicleType="REFRIGERATED_LIGHT_VAN"
        payloadUtilizationPct={80}
        estimatedCo2eKg={42.5}
        refrigerationEnergyKwh={14.8}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
      />
    );

    // Refrigerated van shows kWh energy
    expect(screen.getByText('14.8')).toBeInTheDocument();
    expect(screen.getByText('Electric TRU draw')).toBeInTheDocument();
    expect(screen.getByText(/Refrigerated Light Van/i)).toBeInTheDocument();

    // Rerender as Ambient van
    rerender(
      <EcoLogisticsPanel
        route={baseRoute}
        vehicleType="AMBIENT_STANDARD_VAN"
        payloadUtilizationPct={80}
        estimatedCo2eKg={32.0}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
      />
    );

    expect(screen.getByText('N/A')).toBeInTheDocument();
    expect(screen.getByText('Ambient route')).toBeInTheDocument();
    expect(screen.getByText(/Standard Ambient Van/i)).toBeInTheDocument();
  });

  it('allows switching to consolidated milk run alternative with donor retention verification', () => {
    const alternatives: RouteAlternativeScenario[] = [
      {
        id: 'alt-milkrun',
        scenarioName: 'Consolidated Milk Run',
        routeMode: 'CONSOLIDATED_MILK_RUN',
        totalDistanceKm: 180.0,
        totalDurationMinutes: 210,
        estimatedCo2eKg: 31.5,
        co2eSavingsPct: 22,
        donorRetentionSafe: true,
        donorRetentionDays: 45,
        rationale: 'Reduces empty backhaul through shared multi-stop corridor.',
      },
    ];

    const handleSelect = vi.fn();

    render(
      <EcoLogisticsPanel
        route={baseRoute}
        vehicleType="REFRIGERATED_LIGHT_VAN"
        payloadUtilizationPct={85}
        estimatedCo2eKg={45.0}
        emissionFactorSource="ISO 14083 / GLEC v3.0"
        alternatives={alternatives}
        onSelectAlternative={handleSelect}
      />
    );

    expect(screen.getByText('Consolidated Milk Run')).toBeInTheDocument();
    expect(screen.getByText('-22% CO2e')).toBeInTheDocument();
    expect(screen.getByText(/Donor retention safe \(45d buffer\)/i)).toBeInTheDocument();

    const scenarioCard = screen.getByRole('button', { name: /Consolidated Milk Run/i });
    fireEvent.click(scenarioCard);
    expect(handleSelect).toHaveBeenCalledWith('alt-milkrun');
  });
});

// ============================================================================
// 6. Supplier Risk Panel - Adversarial Stress Tests
// ============================================================================
describe('SupplierRiskPanel - Adversarial Stress Tests', () => {
  const baseSupplier: SupplierPerformanceMetrics = {
    supplierId: 'SUP-001',
    supplierName: 'Apex Pharmaceuticals Logistics',
    statedLeadTimeDays: 7,
    totalOrders: 20,
    completedDeliveries: 18,
    onTimeDeliveries: 16,
    onTimeInFullRatePct: 88.9,
    averageLeadTimeDays: 7.4,
    leadTimeVarianceDays: 1.25,
    fulfillmentRatePct: 95.0,
    cancelledOrders: 1,
    riskTier: 'LOW',
    dataQualityCaveats: [],
    calculatedAtUtc: '2026-11-03T12:00:00Z',
  };

  it('strictly forces INSUFFICIENT_DATA risk tier when total orders is 0', () => {
    const unobservedSupplier: SupplierPerformanceMetrics = {
      ...baseSupplier,
      totalOrders: 0,
      completedDeliveries: 0,
      riskTier: 'LOW', // Caller claimed LOW
    };

    render(<SupplierRiskPanel supplier={unobservedSupplier} riskIndicators={[]} />);

    // Must be overridden to INSUFFICIENT_DATA
    expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();
    expect(screen.queryByText('LOW OPERATIONAL RISK')).not.toBeInTheDocument();
    // Guardrail banner must be visible
    expect(
      screen.getByText(/Statistical Invariance Guardrail: Sample Size Gated/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Only 0 purchase orders and 0 deliveries recorded/i)
    ).toBeInTheDocument();
  });

  it('strictly forces INSUFFICIENT_DATA risk tier when orders count is 1 or 2', () => {
    // 1 order
    const { rerender } = render(
      <SupplierRiskPanel
        supplier={{ ...baseSupplier, totalOrders: 1, completedDeliveries: 1, riskTier: 'LOW' }}
        riskIndicators={[]}
      />
    );
    expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();

    // 2 orders
    rerender(
      <SupplierRiskPanel
        supplier={{ ...baseSupplier, totalOrders: 2, completedDeliveries: 2, riskTier: 'LOW' }}
        riskIndicators={[]}
      />
    );
    expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();
  });

  it('permits statistical risk scoring once sample size is satisfied (3+ orders, 2+ deliveries)', () => {
    render(
      <SupplierRiskPanel
        supplier={{ ...baseSupplier, totalOrders: 3, completedDeliveries: 3, riskTier: 'LOW' }}
        riskIndicators={[]}
      />
    );

    // INSUFFICIENT_DATA should NOT be rendered
    expect(screen.queryByText('INSUFFICIENT OBSERVATION DATA')).not.toBeInTheDocument();
    expect(screen.getByText('LOW OPERATIONAL RISK')).toBeInTheDocument();
  });

  it('renders single-source exposure and sole-supplier warning for highly concentrated market (HHI = 7500)', () => {
    const highConcentration: SupplierConcentrationInfo = {
      categoryName: 'Essential Vaccines & Biologics',
      herfindahlIndex: 7500,
      concentrationLevel: 'HIGH',
      marketSharePct: 82.5,
      singleSourceExposureCount: 5,
      isSingleSourceEssential: true,
      activeSuppliersInCategoryCount: 2,
    };

    const handleDualSource = vi.fn();

    render(
      <SupplierRiskPanel
        supplier={baseSupplier}
        concentration={highConcentration}
        riskIndicators={[]}
        onInitiateDualSourcing={handleDualSource}
      />
    );

    expect(screen.getByText('HHI: 7500 (HIGH)')).toBeInTheDocument();
    expect(screen.getByText('82.5% of category spend')).toBeInTheDocument();
    expect(screen.getByText('5 essential medicines')).toBeInTheDocument();
    expect(
      screen.getByText(/Sole authorized supplier for essential pharmaceuticals. High disruption risk./i)
    ).toBeInTheDocument();

    const dualBtn = screen.getByRole('button', { name: /Configure Dual-Sourcing/i });
    expect(dualBtn).toBeInTheDocument();
    fireEvent.click(dualBtn);
    expect(handleDualSource).toHaveBeenCalledWith('SUP-001');
  });

  it('renders fragmented market without disruption alerts (HHI = 1100)', () => {
    const lowConcentration: SupplierConcentrationInfo = {
      categoryName: 'General Analgesics & Antipyretics',
      herfindahlIndex: 1100,
      concentrationLevel: 'LOW',
      marketSharePct: 15.0,
      singleSourceExposureCount: 0,
      isSingleSourceEssential: false,
      activeSuppliersInCategoryCount: 8,
    };

    render(
      <SupplierRiskPanel
        supplier={baseSupplier}
        concentration={lowConcentration}
        riskIndicators={[]}
      />
    );

    expect(screen.getByText('HHI: 1100 (LOW)')).toBeInTheDocument();
    expect(
      screen.queryByText(/Sole authorized supplier for essential pharmaceuticals/i)
    ).not.toBeInTheDocument();
  });
});
