/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  ArrheniusStabilityGauge,
  calculateUSP1150Mkt,
  type ColdChainObservation,
  type StoragePolicy,
} from './ArrheniusStabilityGauge';

describe('ArrheniusStabilityGauge', () => {
  it('renders optimal batch evaluation with normal action (legacy contract)', () => {
    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-VAX-01"
        medicineName="Rotavirus Vaccine"
        meanKineticTempCelsius={4.5}
        accelerationFactor={1.05}
        equivalentHoursLost={0.2}
        recommendedAction="ACCEPT"
        quarantineRequired={false}
      />
    );

    expect(screen.getByText('Arrhenius Thermal Degradation Kinetics')).toBeInTheDocument();
    expect(screen.getByText('4.50')).toBeInTheDocument();
    expect(screen.getByText('1.05x')).toBeInTheDocument();
    expect(screen.getByText('ACCEPT')).toBeInTheDocument();
    expect(screen.getByText(/Non-Clinical Operational Boundary/i)).toBeInTheDocument();
  });

  it('renders critical quarantine state when excursion occurs (legacy contract)', () => {
    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-VAX-FAIL"
        medicineName="Polio Vaccine"
        meanKineticTempCelsius={-1.5}
        accelerationFactor={4.5}
        equivalentHoursLost={180.0}
        recommendedAction="MANDATORY_QUARANTINE"
        quarantineRequired={true}
      />
    );

    expect(screen.getByText('MANDATORY QUARANTINE')).toBeInTheDocument();
    expect(screen.getByText('180.0')).toBeInTheDocument();
  });

  it('suspends MKT kinetics and triggers critical freeze invalidation banner when T <= 0°C', () => {
    const observations: ColdChainObservation[] = [
      { timestampUtc: '2026-11-03T10:00:00Z', recordedTemperature: 4.2 },
      { timestampUtc: '2026-11-03T10:15:00Z', recordedTemperature: -0.8 },
      { timestampUtc: '2026-11-03T10:30:00Z', recordedTemperature: 3.5 },
    ];

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-FREEZE-TEST"
        medicineName="Inactivated Biologic Vaccine"
        observations={observations}
      />
    );

    expect(screen.getByText(/Critical Guardrail: MKT Kinetics Suspended/i)).toBeInTheDocument();
    expect(screen.getByText('INVALID')).toBeInTheDocument();
    expect(screen.getByText(/Sub-Zero Freeze Invalidation/i)).toBeInTheDocument();
  });

  it('renders custom storage policy correctly', () => {
    const customPolicy: StoragePolicy = {
      policyId: 'ULTRA-COLD-POL',
      name: 'Ultra-Cold mRNA Corridor (-80°C to -60°C)',
      minTempCelsius: -80.0,
      maxTempCelsius: -60.0,
      freezeSensitive: false,
    };

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-MRNA-09"
        medicineName="mRNA COVID-19 Vaccine"
        policy={customPolicy}
        mktCelsius={-72.5}
        isExcursion={false}
      />
    );

    expect(screen.getByText('-80°C - -60°C')).toBeInTheDocument();
    expect(screen.getByText(/-72.50/)).toBeInTheDocument();
  });

  it('displays anti-fabrication guardrail notice when no validated evidence is attached', () => {
    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-NO-EVID"
        medicineName="Unverified Insulin Compound"
        meanKineticTempCelsius={5.0}
      />
    );

    expect(screen.getByText('NO_VALIDATED_EVIDENCE')).toBeInTheDocument();
    expect(screen.getByText(/Anti-Fabrication Guardrail:/i)).toBeInTheDocument();
  });

  it('renders product stability evidence when provided', () => {
    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-EVID-OK"
        medicineName="Validated Monoclonal Antibody"
        stabilityEvidence={{
          evidenceRef: 'WHO-PQS-E003-V4',
          dossierTitle: 'Adsorbed DTP-HepB-Hib Vaccine Monograph',
          isAvailable: true,
          assessmentStatus: 'VALIDATED_EVIDENCE_ATTACHED',
          summary: 'Cumulative excursion tolerance verified up to 48 hours at 25°C.',
        }}
      />
    );

    expect(screen.getByText('VALIDATED_EVIDENCE_ATTACHED')).toBeInTheDocument();
    expect(screen.getByText(/WHO-PQS-E003-V4/)).toBeInTheDocument();
  });

  it('toggles observed temperature history table when clicked', () => {
    const observations: ColdChainObservation[] = [
      { timestampUtc: '2026-11-03T08:00:00Z', recordedTemperature: 4.0, telemetrySource: 'BLE-Logger-1' },
      { timestampUtc: '2026-11-03T08:15:00Z', recordedTemperature: 9.5, telemetrySource: 'BLE-Logger-1' },
    ];

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-LOG-01"
        medicineName="BCG Vaccine"
        observations={observations}
      />
    );

    const toggleButton = screen.getByRole('button', { name: /Observed Temperature History/i });
    expect(toggleButton).toBeInTheDocument();

    // Table not visible initially
    expect(screen.queryByLabelText('Cold-Chain Observation Telemetry Table')).not.toBeInTheDocument();

    // Click to open table
    fireEvent.click(toggleButton);
    expect(screen.getByLabelText('Cold-Chain Observation Telemetry Table')).toBeInTheDocument();
    expect(screen.getByText('9.5°C')).toBeInTheDocument();
    expect(screen.getByText('Excursion (High)')).toBeInTheDocument();
  });

  it('renders predictive early warning when rapid thermal drift is detected prior to breach', () => {
    const driftingObservations: ColdChainObservation[] = [
      { timestampUtc: '2026-11-03T08:00:00Z', recordedTemperature: 5.0, telemetrySource: 'BLE-Logger-1' },
      { timestampUtc: '2026-11-03T08:15:00Z', recordedTemperature: 7.2, telemetrySource: 'BLE-Logger-1' },
    ];

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-DRIFT-01"
        medicineName="MMR Vaccine"
        observations={driftingObservations}
      />
    );

    expect(screen.getByRole('alert', { name: /Predictive Thermal Drift Warning/i })).toBeInTheDocument();
    expect(screen.getByText(/Predictive Early Warning: Rapid Thermal Drift/i)).toBeInTheDocument();
  });

  it('invokes onDispositionChange when Pharmacist releases or quarantines batch', () => {
    const handleDisposition = vi.fn();

    render(
      <ArrheniusStabilityGauge
        batchNumber="LOT-DISP-01"
        medicineName="Rabies Vaccine"
        meanKineticTempCelsius={4.0}
        onDispositionChange={handleDisposition}
      />
    );

    const releaseButton = screen.getByRole('button', { name: /Release Batch/i });
    fireEvent.click(releaseButton);
    expect(handleDisposition).toHaveBeenCalledWith('RELEASED');

    const quarantineButton = screen.getByRole('button', { name: /Quarantine Batch/i });
    fireEvent.click(quarantineButton);
    expect(handleDisposition).toHaveBeenCalledWith('MANDATORY_QUARANTINE');
  });

  it('calculateUSP1150Mkt helper computes accurate thermodynamic MKT and freeze detection', () => {
    // Normal refrigerated temperatures
    const resNormal = calculateUSP1150Mkt([4.0, 5.0, 4.5, 6.0]);
    expect(resNormal.isFreezeInvalid).toBe(false);
    expect(resNormal.mktCelsius).toBeGreaterThan(4.0);
    expect(resNormal.mktCelsius).toBeLessThan(6.5);

    // Sequence with sub-zero freezing
    const resFreeze = calculateUSP1150Mkt([4.0, -0.5, 3.5]);
    expect(resFreeze.isFreezeInvalid).toBe(true);
    expect(resFreeze.minTemp).toBe(-0.5);

    // Empty array edge case
    const resEmpty = calculateUSP1150Mkt([]);
    expect(resEmpty.mktCelsius).toBe(0);
  });
});
