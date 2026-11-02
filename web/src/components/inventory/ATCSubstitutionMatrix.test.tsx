/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { ATCSubstitutionMatrix } from './ATCSubstitutionMatrix';

describe('ATCSubstitutionMatrix', () => {
  it('renders generic substitution candidates with dosage conversion', () => {
    const candidates = [
      {
        medicineCode: 'MED-AMX-250',
        brandName: 'Amoxicillin Trihydrate',
        activeIngredient: 'Amoxicillin',
        strength: '250 mg',
        dosageForm: 'Capsule',
        atcCode: 'J01CA04',
        conversionFactor: 2.0,
        nemlListed: true,
      },
    ];

    const onSelect = vi.fn();

    render(
      <ATCSubstitutionMatrix
        originMedicineId="MED-AMX-500"
        originMedicineName="Amoxicillin 500mg"
        activeIngredient="Amoxicillin"
        atcCode="J01CA04"
        candidates={candidates}
        neededQuantity={100}
        onSelectCandidate={onSelect}
      />
    );

    expect(screen.getByText('Formulary Generic Equivalence Matrix')).toBeInTheDocument();
    expect(screen.getByText('ATC J01CA04')).toBeInTheDocument();
    expect(screen.getByText('Amoxicillin Trihydrate')).toBeInTheDocument();
    expect(screen.getByText('200 units')).toBeInTheDocument();
    expect(screen.getByText(/Mandatory Non-Clinical Verification/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Amoxicillin Trihydrate'));
    expect(onSelect).toHaveBeenCalledWith(candidates[0]);
  });
});

