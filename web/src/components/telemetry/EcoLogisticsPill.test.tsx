/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { EcoLogisticsPill } from './EcoLogisticsPill';

describe('EcoLogisticsPill', () => {
  it('renders expanded bento card with emissions savings and capacity utilization', () => {
    render(
      <EcoLogisticsPill
        carbonEmissionsSavedKg={142.8}
        vehicleCapacityUtilizationPct={88}
        efficiencyScore={94.2}
        milkRunSavingsPct={31}
        routeCount={4}
      />
    );

    expect(screen.getByText('EcoLogistics Green Freight & Milk-Run Efficiency')).toBeInTheDocument();
    expect(screen.getByText('OPTIMAL ESG ROUTING')).toBeInTheDocument();
    expect(screen.getByText('142.8')).toBeInTheDocument();
    expect(screen.getByText('88%')).toBeInTheDocument();
    expect(screen.getByText('94.2')).toBeInTheDocument();
    expect(screen.getByText('31%')).toBeInTheDocument();
    expect(screen.getByText('Across 4 depots')).toBeInTheDocument();
  });

  it('renders compact status pill when compact prop is true', () => {
    render(
      <EcoLogisticsPill
        carbonEmissionsSavedKg={45.2}
        vehicleCapacityUtilizationPct={75}
        compact={true}
      />
    );

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('-45.2 kg CO2e')).toBeInTheDocument();
  });
});
