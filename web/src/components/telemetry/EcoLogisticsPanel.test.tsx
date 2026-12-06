/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  EcoLogisticsPanel,
  type EcoLogisticsPanelProps,
  type RouteAlternativeScenario,
  type CalculationAssumptions,
} from './EcoLogisticsPanel';

describe('EcoLogisticsPanel', () => {
  const sampleAlternatives: RouteAlternativeScenario[] = [
    {
      id: 'alt-baseline',
      scenarioName: 'Direct Point-to-Point Baseline',
      routeMode: 'DIRECT_POINT_TO_POINT',
      totalDistanceKm: 120.0,
      totalDurationMinutes: 150,
      estimatedCo2eKg: 142.8,
      co2eSavingsPct: 0,
      donorRetentionSafe: true,
      rationale: 'Dedicated single-origin route without backhaul consolidation.',
    },
    {
      id: 'alt-milkrun',
      scenarioName: 'Consolidated Cold-Chain Milk-Run',
      routeMode: 'CONSOLIDATED_MILK_RUN',
      totalDistanceKm: 148.5,
      totalDurationMinutes: 195,
      estimatedCo2eKg: 92.8,
      co2eSavingsPct: 35,
      donorRetentionSafe: true,
      donorRetentionDays: 45,
      rationale: 'Multi-stop consolidation increases payload utilization to 85%.',
    },
  ];

  const sampleAssumptions: CalculationAssumptions = {
    standardsFramework: 'ISO 14083:2023 / GLEC Framework v3.0',
    fuelType: 'Ultra-Low Sulfur Diesel (B7 blend)',
    emptyRunningBackhaulFactorPct: 20,
    wellToWheelFactorPct: 21,
    coolingSetpointCelsius: 4.0,
    ambientDeltaCelsius: 26.0,
    truAuxiliaryDrawLPerHour: 1.4,
  };

  const baseProps: EcoLogisticsPanelProps = {
    route: {
      originFacilityName: 'Colombo Central Depot',
      destinationFacilityName: 'Kandy Base Hospital',
      totalDistanceKm: 120.0,
      totalDurationMinutes: 150,
      stopsCount: 1,
    },
    vehicleType: 'RIGID_REEFER_TRUCK',
    payloadUtilizationPct: 82,
    estimatedCo2eKg: 92.8,
    emissionFactorSource: 'ISO 14083 / GLEC v3.0 Rigid Reefer Diesel',
    refrigerationEnergyKwh: 18.5,
    alternatives: sampleAlternatives,
    assumptions: sampleAssumptions,
  };

  it('renders primary metrics: distance, duration, payload utilization, and emissions', () => {
    render(<EcoLogisticsPanel {...baseProps} />);

    expect(screen.getByText('EcoLogistics Green Freight & Emissions Accounting')).toBeInTheDocument();
    expect(screen.getByText('120.0')).toBeInTheDocument();
    expect(screen.getByText('82%')).toBeInTheDocument();
    expect(screen.getByText('18.5')).toBeInTheDocument();
    expect(screen.getByText('92.8')).toBeInTheDocument();
    expect(screen.getByText('MODELLED ESTIMATE (ISO 14083 / GLEC v3.0 Rigid Reefer Diesel)')).toBeInTheDocument();
  });

  it('displays vehicle classification strip and fuel specifications', () => {
    render(<EcoLogisticsPanel {...baseProps} />);

    expect(screen.getByText('Rigid Reefer Truck (7.5t–12t)')).toBeInTheDocument();
    expect(screen.getByText(/4.5 Tonne Payload/)).toBeInTheDocument();
    expect(screen.getByText(/Diesel \(B7\)/)).toBeInTheDocument();
  });

  it('renders telemetry verified badge when isTelemetryVerified is true', () => {
    render(
      <EcoLogisticsPanel
        {...baseProps}
        isTelemetryVerified={true}
        sensorId="IOT-TRU-991"
      />
    );

    expect(screen.getByText(/TELEMETRY VERIFIED \(IOT-TRU-991\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/MODELLED ESTIMATE/i)).not.toBeInTheDocument();
  });

  it('renders alternative consolidation scenarios and allows switching', () => {
    const handleSelect = vi.fn();
    render(<EcoLogisticsPanel {...baseProps} onSelectAlternative={handleSelect} />);

    expect(screen.getByText('Direct Point-to-Point Baseline')).toBeInTheDocument();
    expect(screen.getByText('Consolidated Cold-Chain Milk-Run')).toBeInTheDocument();
    expect(screen.getByText('-35% CO2e')).toBeInTheDocument();
    expect(screen.getByText(/Donor retention safe \(45d buffer\)/i)).toBeInTheDocument();

    const milkRunCard = screen.getByRole('button', { name: /Consolidated Cold-Chain Milk-Run/i });
    fireEvent.click(milkRunCard);
    expect(handleSelect).toHaveBeenCalledWith('alt-milkrun');
  });

  it('toggles calculation assumptions drawer', () => {
    render(<EcoLogisticsPanel {...baseProps} />);

    const toggleButton = screen.getByRole('button', { name: /Calculation Assumptions & Mathematical Factors/i });
    expect(toggleButton).toBeInTheDocument();

    // Drawer is closed initially
    expect(screen.queryByText(/Ultra-Low Sulfur Diesel \(B7 blend\)/i)).not.toBeInTheDocument();

    // Click to open
    fireEvent.click(toggleButton);
    expect(screen.getByText(/Ultra-Low Sulfur Diesel \(B7 blend\)/i)).toBeInTheDocument();
    expect(screen.getByText(/20% return allowance/i)).toBeInTheDocument();
    expect(screen.getByText(/\+21% \(Well-to-Tank WTT\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1.4 L\/hour auxiliary diesel/i)).toBeInTheDocument();
  });

  it('displays anti-fabrication guardrail disclaimer', () => {
    render(<EcoLogisticsPanel {...baseProps} />);

    expect(
      screen.getByText(/Emissions values are deterministic models calculated using ISO 14083 \/ GLEC Framework v3.0/i)
    ).toBeInTheDocument();
  });
});
