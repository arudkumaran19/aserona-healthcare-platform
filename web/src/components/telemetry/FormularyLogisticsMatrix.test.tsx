/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  FormularyLogisticsMatrix,
  type FormularyItem,
  type Facility,
  type DataQualityRecord,
} from './FormularyLogisticsMatrix';

describe('FormularyLogisticsMatrix', () => {
  const sampleFacilities: Facility[] = [
    { id: 'fac-1', code: 'COL-01', name: 'Colombo Central Depot', isActive: true },
    { id: 'fac-2', code: 'KAN-02', name: 'Kandy Base Hospital', isActive: true },
  ];

  const sampleItems: FormularyItem[] = [
    {
      medicineId: 'med-amox-500',
      medicineCode: 'MED-AMOX-500',
      brandName: 'Amoxil 500mg',
      genericName: 'Amoxicillin Trihydrate',
      atcCode: 'J01CA04',
      atcClassificationName: 'Penicillins with extended spectrum',
      strength: '500 mg',
      dosageForm: 'Oral Capsule',
      packSize: '100 capsules/bottle',
      catalogueSource: 'WHO_NEML',
      catalogueReference: 'WHO NEML 23rd List (Section 6.2.1)',
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 12500,
      facilityAvailability: [
        {
          facilityId: 'fac-1',
          facilityName: 'Colombo Central Depot',
          quantityOnHand: 8000,
          quantityQuarantined: 0,
          availableQuantity: 8000,
          stockStatus: 'OPTIMAL',
        },
        {
          facilityId: 'fac-2',
          facilityName: 'Kandy Base Hospital',
          quantityOnHand: 4500,
          quantityQuarantined: 0,
          availableQuantity: 4500,
          stockStatus: 'OPTIMAL',
        },
      ],
      verificationStatus: 'REGULATORY_VERIFIED',
      lastVerifiedAtUtc: '2026-11-01T00:00:00Z',
      verifiedByAuthority: 'National Medicines Regulatory Authority (NMRA)',
    },
    {
      medicineId: 'med-amp-500',
      medicineCode: 'MED-AMP-500',
      brandName: 'Ampicillin 500mg',
      genericName: 'Ampicillin Sodium',
      atcCode: 'J01CA01',
      atcClassificationName: 'Penicillins with extended spectrum',
      strength: '500 mg',
      dosageForm: 'Powder for Injection',
      packSize: '10 vials/box',
      catalogueSource: 'NATIONAL_FORMULARY',
      isInFormulary: true,
      isControlledSubstance: false,
      requiresRefrigeration: false,
      totalNetworkStock: 3200,
      facilityAvailability: [
        {
          facilityId: 'fac-1',
          facilityName: 'Colombo Central Depot',
          quantityOnHand: 3200,
          quantityQuarantined: 0,
          availableQuantity: 3200,
          stockStatus: 'OPTIMAL',
        },
      ],
      verificationStatus: 'REGULATORY_VERIFIED',
      lastVerifiedAtUtc: '2026-11-01T00:00:00Z',
      verifiedByAuthority: 'NMRA Sri Lanka',
    },
  ];

  const sampleDataQuality: DataQualityRecord = {
    freshnessTimestampUtc: '2026-11-03T10:00:00Z',
    completenessScorePct: 98.5,
    validationSource: 'National Drug Formulary Registry v4.2',
    unverifiedAttributesCount: 0,
  };

  it('renders verified product metadata accurately', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    expect(screen.getByText('Amoxil 500mg')).toBeInTheDocument();
    expect(screen.getByText('MED-AMOX-500')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin Trihydrate')).toBeInTheDocument();
    expect(screen.getByText('ATC: J01CA04')).toBeInTheDocument();
    expect(screen.getByText('100 capsules/bottle')).toBeInTheDocument();
    expect(screen.getByText('12500 units')).toBeInTheDocument();
  });

  it('displays mandatory clinical and anti-conflation guardrail banner', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    expect(
      screen.getByText(/Mandatory Clinical Boundary: ATC \/ Chemical Classification ≠ Therapeutic Equivalence/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/No mathematical dosage conversion/i)).toBeInTheDocument();
  });

  it('enforces zero dosage conversion invariant (no conversion factors or calculated replacement units)', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    // Verify absence of legacy dosage conversion texts
    expect(screen.queryByText(/Conversion:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Equivalent Required/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Candidate Bio-Equivalent Formulations/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Clinical Substitution Approved/i)).not.toBeInTheDocument();
  });

  it('renders authorized facility stock distribution breakdown', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    expect(screen.getByText('Authorized Network Distribution Nodes')).toBeInTheDocument();
    expect(screen.getAllByText('Colombo Central Depot')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Kandy Base Hospital')[0]).toBeInTheDocument();
  });

  it('renders data quality and verification authority badge', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    expect(screen.getByText('Completeness: 98.5%')).toBeInTheDocument();
    expect(screen.getByText('National Drug Formulary Registry v4.2')).toBeInTheDocument();
    expect(screen.getByText('National Medicines Regulatory Authority (NMRA)')).toBeInTheDocument();
  });

  it('supports selecting products and triggers onCompare callback with comparison view', () => {
    const handleCompare = vi.fn();

    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
        onCompare={handleCompare}
      />
    );

    // Select the first item
    const checkbox1 = screen.getByLabelText(/Select Amoxil 500mg/i);
    fireEvent.click(checkbox1);

    const compareButton = screen.getByRole('button', { name: /Compare Selected Products/i });
    expect(compareButton).toBeEnabled();

    fireEvent.click(compareButton);
    expect(handleCompare).toHaveBeenCalledWith(['med-amox-500']);
    expect(screen.getByText(/Logistics Metadata Comparison/i)).toBeInTheDocument();
  });

  it('filters items by search input and catalogue source', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    const searchInput = screen.getByLabelText('Search Formulary Items');
    fireEvent.change(searchInput, { target: { value: 'Ampicillin' } });

    expect(screen.getByText('Ampicillin 500mg')).toBeInTheDocument();
    expect(screen.queryByText('Amoxil 500mg')).not.toBeInTheDocument();
  });

  it('provides accessible semantic table markup with caption and headers (WCAG 2.2 AA)', () => {
    render(
      <FormularyLogisticsMatrix
        items={sampleItems}
        authorizedFacilities={sampleFacilities}
        dataQualityStatus={sampleDataQuality}
      />
    );

    expect(screen.getByRole('table', { name: /Verified Formulary Items/i })).toBeInTheDocument();
    expect(screen.getByText(/Product & Identifier/i)).toBeInTheDocument();
    expect(screen.getByText(/Active INN & ATC/i)).toBeInTheDocument();
  });
});
