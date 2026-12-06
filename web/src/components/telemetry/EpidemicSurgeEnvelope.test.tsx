/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import {
  EpidemicSurgeEnvelope,
  type SurgeScenario,
  type TimeSeriesPoint,
  type SourceFreshness,
} from './EpidemicSurgeEnvelope';

describe('EpidemicSurgeEnvelope', () => {
  it('renders critical epidemic surge envelope with days to stockout and breach date (legacy contract)', () => {
    render(
      <EpidemicSurgeEnvelope
        diseaseCategory="RESPIRATORY_VIRAL"
        r0Rate={2.85}
        surgeMultiplier={3.8}
        baselineDailyConsumption={25}
        projectedPeakDailyConsumption={95}
        currentStock={80}
        daysToStockout={2.5}
        bufferDeficitUnits={420}
        bufferBreachDate="2026-11-06"
        recommendations={['Initiate emergency replenishment']}
      />
    );

    expect(screen.getByText('Epidemic Transmission Dynamics & Stock Surge')).toBeInTheDocument();
    expect(screen.getByText(/Breach: 2026-11-06/i)).toBeInTheDocument();
    expect(screen.getByText('CRITICAL SURGE DEFICIT')).toBeInTheDocument();
    expect(screen.getByText('3.80x')).toBeInTheDocument();
    expect(screen.getByText('2.5')).toBeInTheDocument();
    expect(screen.getByText('-420')).toBeInTheDocument();
    expect(screen.getByText('Initiate emergency replenishment')).toBeInTheDocument();
  });

  it('renders buffer adequate state when stock cover is sufficient', () => {
    render(
      <EpidemicSurgeEnvelope
        diseaseCategory="CHOLERA_WATERBORNE"
        r0Rate={1.4}
        surgeMultiplier={1.5}
        baselineDailyConsumption={10}
        projectedPeakDailyConsumption={15}
        currentStock={500}
        daysToStockout={33.3}
        bufferDeficitUnits={0}
      />
    );

    expect(screen.getByText('BUFFER ADEQUATE')).toBeInTheDocument();
    expect(screen.queryByText(/Breach:/i)).not.toBeInTheDocument();
  });

  it('dynamically calculates stock cover days when neither stockCoverDays nor daysToStockout is passed', () => {
    render(
      <EpidemicSurgeEnvelope
        currentStock={300}
        baselineDailyConsumption={15}
        bufferDeficitUnits={0}
      />
    );

    expect(screen.getByText('20.0')).toBeInTheDocument();
  });

  it('visually differentiates observed historical demand from modelled SEIR projections', () => {
    const history: TimeSeriesPoint[] = [
      { date: '2026-10-25', value: 28, isObserved: true },
      { date: '2026-10-28', value: 32, isObserved: true },
    ];

    render(
      <EpidemicSurgeEnvelope
        historicalDemand={history}
        projectedRunRate={30}
      />
    );

    expect(screen.getByText('T0: Current Date')).toBeInTheDocument();
    expect(screen.getByText(/Day -7 \(Observed\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Day 0 \(T0 Surveillance\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Day 7 \(Peak Surge\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Observed History/i)).toBeInTheDocument();
    expect(screen.getByText(/Modelled Surge \(SEIR\)/i)).toBeInTheDocument();
  });

  it('allows switching between epidemic surge scenarios', () => {
    const scenarios: SurgeScenario[] = [
      {
        id: 'sc-moderate',
        name: 'Moderate (R0=1.6)',
        r0Rate: 1.6,
        surgeMultiplier: 2.1,
        peakDailyDemand: 63,
        projectionPoints: [],
      },
      {
        id: 'sc-unmitigated',
        name: 'Unmitigated (R0=2.8)',
        r0Rate: 2.8,
        surgeMultiplier: 4.2,
        peakDailyDemand: 126,
        projectionPoints: [],
      },
    ];

    render(
      <EpidemicSurgeEnvelope
        scenarios={scenarios}
      />
    );

    expect(screen.getByText('Moderate (R0=1.6)')).toBeInTheDocument();
    expect(screen.getByText('Unmitigated (R0=2.8)')).toBeInTheDocument();
    expect(screen.getByText('2.10x')).toBeInTheDocument();

    // Click to switch scenario
    fireEvent.click(screen.getByText('Unmitigated (R0=2.8)'));
    expect(screen.getByText('4.20x')).toBeInTheDocument();
    expect(screen.getByText(/Peak: 126 units\/day/i)).toBeInTheDocument();
  });

  it('renders data freshness and custom scenario assumptions', () => {
    const freshness: SourceFreshness = {
      lastUpdatedUtc: '2026-11-03T14:00:00Z',
      telemetrySource: 'National HMIS DHIS2',
      isStale: false,
    };

    const assumptions = [
      'Vaccination coverage in target province estimated at 42%.',
      'Effective contact rate modeled with school attendance factor 1.25.',
    ];

    render(
      <EpidemicSurgeEnvelope
        sourceFreshness={freshness}
        assumptions={assumptions}
      />
    );

    expect(screen.getByText(/National HMIS DHIS2/i)).toBeInTheDocument();
    expect(screen.getByText('Vaccination coverage in target province estimated at 42%.')).toBeInTheDocument();
  });

  it('toggles accessible projection data table for WCAG 2.2 AA numerical inspection', () => {
    render(
      <EpidemicSurgeEnvelope
        baselineDailyConsumption={30}
      />
    );

    const toggleButton = screen.getByRole('button', { name: /Accessible Projection Data Table/i });
    expect(toggleButton).toBeInTheDocument();

    // Table initially hidden
    expect(screen.queryByLabelText('Surge Demand and Stock Cover Table')).not.toBeInTheDocument();

    // Toggle open
    fireEvent.click(toggleButton);
    expect(screen.getByLabelText('Surge Demand and Stock Cover Table')).toBeInTheDocument();
    expect(screen.getByText('Day -7')).toBeInTheDocument();
    expect(screen.getByText('Day 0 (T0)')).toBeInTheDocument();
    expect(screen.getByText('Projected Peak')).toBeInTheDocument();
  });

  it('renders recommended surge pre-positioning transfers correctly', () => {
    render(
      <EpidemicSurgeEnvelope
        prepositionProposals={[
          {
            donorDepotId: 'DEPOT-SOUTH',
            donorDepotName: 'Southern Regional Logistics Hub',
            unitsToTransfer: 350,
            donorRetainedBufferDays: 45,
            estimatedTransitHours: 3.5,
            urgencyLevel: 'HIGH',
          },
        ]}
      />
    );

    expect(screen.getByText('Southern Regional Logistics Hub')).toBeInTheDocument();
    expect(screen.getByText('+350 units')).toBeInTheDocument();
    expect(screen.getByText(/~3.5h transit/i)).toBeInTheDocument();
    expect(screen.getByText(/Retains 45d local reserve/i)).toBeInTheDocument();
  });
});
