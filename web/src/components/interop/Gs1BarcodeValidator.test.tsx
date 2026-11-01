/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { Gs1BarcodeValidator, calculateGs1CheckDigit } from './Gs1BarcodeValidator';

describe('Gs1BarcodeValidator', () => {
  it('correctly calculates GS1 Modulo 10 check digit', () => {
    // 0030001234567 -> check digit 1 (Sum = 69, next 10 is 70, 70-69=1)
    expect(calculateGs1CheckDigit('0030001234567')).toBe(1);
    // 084123456789 -> check digit 7 (Sum = 123, next 10 is 130, 130-123=7)
    expect(calculateGs1CheckDigit('084123456789')).toBe(7);
  });

  it('renders validator heading and default example barcode', () => {
    render(<Gs1BarcodeValidator />);
    expect(screen.getByText('GS1 GTIN & GLN Check-Digit Validator')).toBeInTheDocument();
    expect(screen.getByDisplayValue('00300012345671')).toBeInTheDocument();
    expect(screen.getByText(/Modulo 10 Match/i)).toBeInTheDocument();
  });

  it('detects check digit mismatch when invalid barcode is entered', () => {
    render(<Gs1BarcodeValidator />);
    const input = screen.getByPlaceholderText(/e.g. 00300012345678/i);
    fireEvent.change(input, { target: { value: '00300012345679' } });
    expect(screen.getByText(/Check Digit Mismatch/i)).toBeInTheDocument();
  });

  it('switches between preset examples smoothly', () => {
    render(<Gs1BarcodeValidator />);
    const glnBtn = screen.getByText('Example GLN-13');
    fireEvent.click(glnBtn);
    expect(screen.getByDisplayValue('0841234567897')).toBeInTheDocument();
    expect(screen.getByText(/Modulo 10 Match/i)).toBeInTheDocument();
  });
});
