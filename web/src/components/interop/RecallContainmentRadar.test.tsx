/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { RecallContainmentRadar } from './RecallContainmentRadar';

describe('RecallContainmentRadar', () => {
  it('renders quarantine radar with exposed facilities and reverse legs', () => {
    const facilities = [
      {
        facilityId: 'fac-colombo',
        facilityName: 'Colombo National Hospital',
        unitsOnHand: 350,
        storageLocation: 'Ward 4B Dispensary',
        isFrozen: true,
      },
    ];

    const legs = [
      {
        pickupFacilityId: 'fac-colombo',
        pickupFacilityName: 'Colombo National Hospital',
        destinationDepotId: 'depot-central',
        destinationDepotName: 'Central Quarantine Depot',
        unitsToReturn: 350,
        chainOfCustodyHash: 'SHA256-A83F91B28C',
        estimatedTransitHours: 1.5,
      },
    ];

    render(
      <RecallContainmentRadar
        recallId="REC-2026-X1"
        batchNumber="BAT-CONTAM-01"
        gtin="00300012345671"
        recallClass="CLASS_I"
        containmentStatus="FULLY_CONTAINED"
        totalUnitsQuarantined={350}
        affectedFacilities={facilities}
        reverseManifestId="REV-99120"
        reverseLegs={legs}
      />
    );

    expect(screen.getByText('GS1 Serialization Containment Radar')).toBeInTheDocument();
    expect(screen.getByText('CLASS I')).toBeInTheDocument();
    expect(screen.getByText('FULLY CONTAINED')).toBeInTheDocument();
    expect(screen.getByText('350')).toBeInTheDocument();
    expect(screen.getAllByText('Colombo National Hospital')[0]).toBeInTheDocument();
    expect(screen.getByText('REV-99120')).toBeInTheDocument();
  });
});
