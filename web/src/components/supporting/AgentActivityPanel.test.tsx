import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AgentActivityPanel } from './AgentActivityPanel';

describe('AgentActivityPanel Component', () => {
  it('T1.1: renders without crashing with default props', () => {
    render(<AgentActivityPanel />);
    expect(screen.getByRole('region', { name: /Agent Activity & LangGraph Orchestration Panel/i })).toBeInTheDocument();
    expect(screen.getAllByText(/Amoxicillin/i).length).toBeGreaterThanOrEqual(1);
  });

  it('T1.2: renders all 10 specialist agent cards with their names and icons', () => {
    render(<AgentActivityPanel />);
    const specialistNames = [
      'DemandAgent',
      'InventoryAgent',
      'ProcurementAgent',
      'RedistributionAgent',
      'ColdChainComplianceAgent',
      'EpidemicSurgeAgent',
      'RecallContainmentAgent',
      'SupplierRiskAgent',
      'FormularyAgent',
      'EcoLogisticsAgent',
    ];

    specialistNames.forEach((agent) => {
      expect(screen.getAllByText(agent).length).toBeGreaterThanOrEqual(1);
    });
  });

  it('T1.3: renders the SubTask DAG Plan tab and displays dependencies', () => {
    render(<AgentActivityPanel defaultTab="dag" />);
    expect(screen.getByRole('tabpanel', { name: /SubTask DAG Plan/i })).toBeInTheDocument();
    expect(screen.getAllByText('st_01_demand').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('st_02_surplus').length).toBeGreaterThanOrEqual(1);
  });

  it('T1.4: filters live activity stream events by category', () => {
    render(<AgentActivityPanel defaultTab="stream" />);
    expect(screen.getByRole('tabpanel', { name: /Live Activity Stream/i })).toBeInTheDocument();

    const toolsFilterBtn = screen.getByRole('button', { name: 'TOOLS' });
    fireEvent.click(toolsFilterBtn);

    // After filtering to TOOLS, tool events should be visible
    expect(screen.getAllByText('TOOL_INVOKED').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('TOOL_COMPLETED').length).toBeGreaterThanOrEqual(1);
  });

  it('T1.5: renders tool invocations table and parameter details', () => {
    render(<AgentActivityPanel defaultTab="tools" />);
    expect(screen.getByRole('tabpanel', { name: /Tool & Skill Invocations/i })).toBeInTheDocument();
    expect(screen.getByText('erp_query_inventory_levels')).toBeInTheDocument();
    expect(screen.getByText('math_calculate_stockout_horizon')).toBeInTheDocument();
    expect(screen.getByText('145ms')).toBeInTheDocument();
  });

  it('T1.6: verifies anti-slop integrity — internal CoT strings are never exposed', () => {
    const { container } = render(<AgentActivityPanel />);
    const domText = container.textContent?.toLowerCase() || '';

    // Verify absence of AI slop/monologue
    expect(domText).not.toContain('let me ponder');
    expect(domText).not.toContain('internal monologue');
    expect(domText).not.toContain('the ai is thinking');
  });

  it('T1.7: provides accessible ARIA roles and tab switching', () => {
    render(<AgentActivityPanel />);
    const tablist = screen.getByRole('tablist', { name: /Agent Activity Sections/i });
    expect(tablist).toBeInTheDocument();

    const rawTab = screen.getByRole('tab', { name: /Execution Audit & Output/i });
    fireEvent.click(rawTab);

    expect(screen.getByRole('tabpanel', { name: /Execution Audit & Output/i })).toBeInTheDocument();
    expect(screen.getByText(/Verified Ground-Truth Facts/i)).toBeInTheDocument();
  });

  it('T1.8: triggers onRefresh and handles cancel execution when in progress', () => {
    const onRefresh = vi.fn();
    const onCancel = vi.fn();
    render(
      <AgentActivityPanel
        status="IN_PROGRESS"
        onRefresh={onRefresh}
        onCancelExecution={onCancel}
      />
    );

    const refreshBtn = screen.getByTitle('Refresh Orchestration State');
    fireEvent.click(refreshBtn);
    expect(onRefresh).toHaveBeenCalledTimes(1);

    const cancelBtn = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelBtn);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
