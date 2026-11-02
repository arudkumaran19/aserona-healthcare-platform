/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { MullingThinkingIndicator } from './MullingThinkingIndicator';

describe('MullingThinkingIndicator', () => {
  it('renders cognitive reasoning indicator with active phase and elapsed time', () => {
    const handleCancel = vi.fn();

    render(
      <MullingThinkingIndicator
        prompt="Transfer 500 units of Amoxicillin from Colombo to Kandy"
        phaseText="Sleuthing inventory telemetry across target nodes"
        subagentName="COLD_CHAIN_SPECIALIST"
        elapsedSeconds={4}
        onCancel={handleCancel}
      />
    );

    expect(screen.getByText('Sleuthing inventory telemetry across target nodes')).toBeInTheDocument();
    expect(screen.getByText('COLD_CHAIN_SPECIALIST')).toBeInTheDocument();
    expect(screen.getByText('4s')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Cancel'));
    expect(handleCancel).toHaveBeenCalledTimes(1);
  });

  it('toggles sub-step trace accordion on expand button click', () => {
    render(
      <MullingThinkingIndicator
        prompt="Cold-chain temperature excursion analysis"
        elapsedSeconds={3}
      />
    );

    const expandBtn = screen.getByTitle('Expand reasoning steps');
    expect(expandBtn).toBeInTheDocument();

    // Expand accordion
    fireEvent.click(expandBtn);

    // Verify sub-steps are rendered
    expect(screen.getByTitle('Collapse reasoning steps')).toBeInTheDocument();
  });
});
