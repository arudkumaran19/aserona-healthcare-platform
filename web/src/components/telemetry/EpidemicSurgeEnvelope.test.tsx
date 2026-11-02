/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { EpidemicSurgeEnvelope } from './EpidemicSurgeEnvelope';

describe('EpidemicSurgeEnvelope', () => {
  it('renders epidemic surge forecast with prepositioning proposals', () => {
    const proposals = [
      {
        donorDepotId: 'depot-01',
        donorDepotName: 'Central Medical Store',
        unitsToTransfer: 500,
        donorRetainedBufferDays: 45,
        estimatedTransitHours: 2.5,
        urgencyLevel: 'CRITICAL',
      },
    ];

    render(
      <EpidemicSurgeEnvelope
        diseaseCategory="VECTOR_BORNE_DENGUE"
        r0Rate={2.4}
        surgeMultiplier={3.24}
        baselineDailyConsumption={30}
        projectedPeakDailyConsumption={97}
        currentStock={120}
        daysToStockout={4.2}
        bufferDeficitUnits={450}
        prepositionProposals={proposals}
        recommendations={['Immediate buffer stock transfer required']}
      />
    );

    expect(screen.getByText('Epidemic Transmission Dynamics & Stock Surge')).toBeInTheDocument();
    expect(screen.getByText('3.24x')).toBeInTheDocument();
    expect(screen.getByText('4.2')).toBeInTheDocument();
    expect(screen.getByText('-450')).toBeInTheDocument();
    expect(screen.getByText('Central Medical Store')).toBeInTheDocument();
    expect(screen.getByText('+500 units')).toBeInTheDocument();
  });
});

