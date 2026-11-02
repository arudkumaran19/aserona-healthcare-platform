/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom';
import { SubAgentTelemetry } from './SubAgentTelemetry';
import type { WorkflowRun } from '@/types/workflow';

describe('SubAgentTelemetry', () => {
  it('returns null when no workflow is provided', () => {
    const { container } = render(<SubAgentTelemetry workflow={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders specialized subagent cards when resultJson contains them', () => {
    const mockWorkflow: WorkflowRun = {
      id: 'wf-1',
      workflowType: 'ShortageResolution',
      objective: 'Resolve amoxicillin shortage',
      status: 'Completed',
      requiresApproval: false,
      createdAt: '2026-11-02T08:00:00Z',
      updatedAt: '2026-11-02T08:00:05Z',
      steps: [],
      approvals: [],
      resultJson: JSON.stringify({
        cold_chain_assessment: {
          batch_number: 'LOT-VAX-01',
          mean_kinetic_temperature_c: 4.8,
          status: 'NORMAL',
          action: 'ACCEPT',
          equivalent_hours_lost: 0.1,
        },
        recall_containment_plan: {
          recall_id: 'REC-01',
          target_lot_number: 'LOT-FAIL',
          containment_status: 'CONTAINED',
          total_units_quarantined: 300,
          affected_facility_count: 2,
        },
        formulary_recommendation: {
          origin_medicine_id: 'MED-AMX',
          atc_code: 'J01CA04',
          active_ingredient: 'Amoxicillin',
          candidates_count: 3,
        },
        epidemic_foresight_brief: {
          disease_profile: 'Dengue Wave',
          effective_r0: 2.3,
          surge_multiplier: 3.1,
          days_to_stockout: 4.5,
          buffer_deficit_units: 600,
        },
        supplier_risk_evaluation: {
          supplier_name: 'Apex Health Ltd',
          risk_tier: 'LOW',
          on_time_delivery_rate: 0.95,
        },
      }),
    };

    render(<SubAgentTelemetry workflow={mockWorkflow} />);

    expect(screen.getByText('Cold Chain & Thermal Kinetics')).toBeInTheDocument();
    expect(screen.getByText('LOT-VAX-01')).toBeInTheDocument();
    expect(screen.getByText('4.80 deg C')).toBeInTheDocument();

    expect(screen.getByText('Recall Containment')).toBeInTheDocument();
    expect(screen.getByText('300 units')).toBeInTheDocument();

    expect(screen.getByText('Formulary Equivalence')).toBeInTheDocument();
    expect(screen.getByText('3 options')).toBeInTheDocument();

    expect(screen.getByText('Epidemic Surge Foresight')).toBeInTheDocument();
    expect(screen.getByText('4.5 days')).toBeInTheDocument();

    expect(screen.getByText('Supplier Risk & Dual Sourcing')).toBeInTheDocument();
    expect(screen.getByText('Apex Health Ltd')).toBeInTheDocument();
  });
});
