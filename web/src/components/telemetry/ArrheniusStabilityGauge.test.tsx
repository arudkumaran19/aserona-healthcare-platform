/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { ArrheniusStabilityGauge } from './ArrheniusStabilityGauge';

describe('ArrheniusStabilityGauge', () => {
  it('renders optimal batch evaluation with normal action', () => {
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

  it('renders critical quarantine state when excursion occurs', () => {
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
});

