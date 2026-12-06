/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  RecallContainmentRadar,
  type RecallRecord,
  type FacilityImpact,
  type BarcodeMatch,
  type DeliveryShipment,
  type ReverseLogisticsLeg,
} from './RecallContainmentRadar';

describe('RecallContainmentRadar', () => {
  const baseRecallRecord: RecallRecord = {
    recallRecordId: 'REC-REC-001',
    recallNoticeId: 'REC-2026-X1',
    gtin: '00300012345671',
    batchNumber: 'BAT-CONTAM-01',
    medicineName: 'Amoxicillin Trihydrate 500mg',
    recallClass: 'CLASS_I',
    reason: 'Particulate contamination detected in visual inspection',
    status: 'Contained',
    isContainmentComplete: true,
    totalUnitsIdentified: 500,
    totalUnitsQuarantined: 500,
    reverseLogisticsPlanId: 'RMA-RECALL-REC-2026-X1-A1B2',
    containedAtUtc: '2026-11-03T12:00:00Z',
    authorizedBy: 'Dr. S. Jayawardene (Director QA)',
  };

  const sampleFacilities: FacilityImpact[] = [
    {
      facilityId: 'fac-colombo',
      facilityName: 'Colombo National Hospital',
      quantityOnHand: 350,
      isAlreadyQuarantined: true,
      acknowledgedAt: '2026-11-03T11:30:00Z',
      acknowledgedBy: 'Chief Pharmacist Fernando',
      storageLocation: 'Ward 4B Dispensary',
    },
    {
      facilityId: 'fac-kandy',
      facilityName: 'Kandy General Hospital',
      quantityOnHand: 150,
      isAlreadyQuarantined: false,
      storageLocation: 'Central Cold Vault',
    },
  ];

  it('renders confirmed backend containment state when isContainmentComplete is true', () => {
    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        affectedFacilities={sampleFacilities}
        isContainmentComplete={true}
      />
    );

    expect(screen.getByText('GS1 Serialization Containment Radar')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED CONTAINED (BACKEND VERIFIED)')).toBeInTheDocument();
    expect(screen.getByText('VERIFIED')).toBeInTheDocument();
    expect(screen.getByText('Dr. S. Jayawardene (Director QA)')).toBeInTheDocument();
    expect(screen.getByText('500')).toBeInTheDocument();
  });

  it('renders active exposure warning and prevents verified containment lock when containment is incomplete (Anti-Fabrication Guardrail)', () => {
    const incompleteRecord: RecallRecord = {
      ...baseRecallRecord,
      status: 'PartiallyContained',
      isContainmentComplete: false,
      totalUnitsQuarantined: 350,
    };

    render(
      <RecallContainmentRadar
        recallRecord={incompleteRecord}
        affectedFacilities={sampleFacilities}
        isContainmentComplete={false}
      />
    );

    expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
    expect(screen.getByText(/Containment In Progress/i)).toBeInTheDocument();
    expect(screen.queryByText('CONFIRMED CONTAINED (BACKEND VERIFIED)')).not.toBeInTheDocument();
    expect(screen.getByText('PENDING DIGITAL SIGNATURE')).toBeInTheDocument();
  });

  it('renders suspect barcode scans and potential matches table', () => {
    const matches: BarcodeMatch[] = [
      {
        barcode: '010030001234567121BAT01',
        gtin: '00300012345671',
        batchNumber: 'BAT-CONTAM-01',
        serialNumber: 'SN-88129',
        scannedAt: '2026-11-03T09:15:00Z',
        facilityId: 'fac-galle',
        facilityName: 'Galle Base Hospital',
        matchType: 'EXACT_BATCH_MATCH',
        quarantineStatus: 'QUARANTINED',
      },
    ];

    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        potentialMatches={matches}
      />
    );

    expect(screen.getByText(/Suspect Barcode Scans/i)).toBeInTheDocument();
    expect(screen.getByText('010030001234567121BAT01')).toBeInTheDocument();
    expect(screen.getByText('Galle Base Hospital')).toBeInTheDocument();
    expect(screen.getByText('EXACT BATCH MATCH')).toBeInTheDocument();
  });

  it('renders in-transit delivery shipments carrying recalled batches with hold warning', () => {
    const shipments: DeliveryShipment[] = [
      {
        deliveryId: 'del-901',
        trackingNumber: 'TRK-COL-KAN-09',
        originFacilityName: 'Central Depot',
        destinationFacilityName: 'Kandy General Hospital',
        status: 'InTransit',
        quantity: 80,
        carrierName: 'MedExpress Fleet 4',
      },
    ];

    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        inTransitShipments={shipments}
      />
    );

    expect(screen.getByText(/Active In-Transit Shipments Carrying Recalled Batch/i)).toBeInTheDocument();
    expect(screen.getByText('TRK-COL-KAN-09')).toBeInTheDocument();
    expect(screen.getByText('HOLD AT DESTINATION')).toBeInTheDocument();
    expect(screen.getByText('80 units')).toBeInTheDocument();
  });

  it('triggers onAcknowledge callback when facility acknowledgement button is clicked', async () => {
    const handleAcknowledge = vi.fn().mockResolvedValue(undefined);

    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        affectedFacilities={sampleFacilities}
        onAcknowledge={handleAcknowledge}
      />
    );

    // Kandy General Hospital has pending sign-off
    const ackButtons = screen.getAllByRole('button', { name: /Acknowledge Quarantine/i });
    expect(ackButtons.length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(ackButtons[0]);
    });
    expect(handleAcknowledge).toHaveBeenCalledWith('fac-kandy');
  });

  it('renders reverse logistics progress, depot routing, and custody seal hash', () => {
    const reverseLegs: ReverseLogisticsLeg[] = [
      {
        pickupFacilityId: 'fac-kandy',
        pickupFacilityName: 'Kandy General Hospital',
        destinationDepotName: 'Central Quarantine Vault',
        unitsToReturn: 150,
        custodySealHash: 'SHA256-7C89F0A11B',
        estimatedTransitHours: 2.2,
        status: 'SCHEDULED',
      },
    ];

    render(
      <RecallContainmentRadar
        recallRecord={{
          ...baseRecallRecord,
          reverseLegs,
        }}
      />
    );

    expect(screen.getByText(/Reverse Logistics Transit & Chain-of-Custody Seals/i)).toBeInTheDocument();
    expect(screen.getByText('Kandy General Hospital')).toBeInTheDocument();
    expect(screen.getByText('Central Quarantine Vault')).toBeInTheDocument();
    expect(screen.getByText('SHA256-7C89F0A11B')).toBeInTheDocument();
    expect(screen.getByText(/150 units/)).toBeInTheDocument();
  });

  it('toggles accessible tabular view of blast radius for screen readers and keyboard users (WCAG 2.2 AA)', () => {
    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        affectedFacilities={sampleFacilities}
      />
    );

    const toggleButton = screen.getByRole('button', { name: /Toggle Tabular View of Radar Map/i });
    expect(toggleButton).toBeInTheDocument();

    // Initially in radar SVG view
    expect(screen.getByRole('img', { name: /Concentric Radar Map/i })).toBeInTheDocument();
    expect(screen.queryByLabelText('Blast Radius Facilities Table')).not.toBeInTheDocument();

    // Click to switch to tabular view
    fireEvent.click(toggleButton);
    expect(screen.getByLabelText('Blast Radius Facilities Table')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Concentric Radar Map/i })).not.toBeInTheDocument();
    expect(screen.getAllByText('Colombo National Hospital')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Kandy General Hospital')[0]).toBeInTheDocument();
  });

  it('supports legacy props contract and preserves backwards compatibility', () => {
    render(
      <RecallContainmentRadar
        recallId="REC-LEGACY-01"
        batchNumber="BAT-LEGACY-88"
        gtin="00300099999999"
        recallClass="CLASS_II"
        containmentStatus="FULLY_CONTAINED"
        totalUnitsQuarantined={120}
        affectedFacilities={[
          {
            facilityId: 'fac-1',
            facilityName: 'Legacy Health Post',
            unitsOnHand: 120,
            storageLocation: 'Shelf 2',
            isFrozen: true,
            quantityOnHand: 120,
            isAlreadyQuarantined: true,
          },
        ]}
      />
    );

    expect(screen.getByText('REC-LEGACY-01')).toBeInTheDocument();
    expect(screen.getByText('BAT-LEGACY-88')).toBeInTheDocument();
    expect(screen.getByText('CLASS II')).toBeInTheDocument();
    expect(screen.getAllByText('Legacy Health Post')[0]).toBeInTheDocument();
  });

  it('allows switching steps in guided progressive disclosure wizard (REC-MED-02)', () => {
    render(
      <RecallContainmentRadar
        recallRecord={baseRecallRecord}
        affectedFacilities={sampleFacilities}
      />
    );

    // Initial state has nav buttons
    expect(screen.getByRole('button', { name: /Integrated Radar/i })).toBeInTheDocument();
    const step3Btn = screen.getByRole('button', { name: /3\. Ward Sign-Off/i });
    expect(step3Btn).toBeInTheDocument();

    // Click step 3
    fireEvent.click(step3Btn);
    expect(screen.getByText('Impacted Health Nodes & Physical Quarantine Sign-Off')).toBeInTheDocument();
    // Scope KPI grid is hidden in Step 3
    expect(screen.queryByText('Dispensing disabled network-wide')).not.toBeInTheDocument();
  });
});
