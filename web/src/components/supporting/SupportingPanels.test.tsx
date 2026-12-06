import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { RecallAcknowledgementPanel } from './RecallAcknowledgementPanel';
import { ColdChainIncidentPanel } from './ColdChainIncidentPanel';
import { SupplierPerformanceTable } from './SupplierPerformanceTable';
import { IntegrationHealthPanel } from './IntegrationHealthPanel';
import { ScenarioComparisonPanel } from './ScenarioComparisonPanel';
import {
  MOCK_RECALL_RECORD,
  MOCK_FACILITY_ACKNOWLEDGEMENTS,
  MOCK_COLD_CHAIN_INCIDENTS,
  MOCK_STABILITY_EVIDENCE_MISSING,
  MOCK_SUPPLIER_PERFORMANCE_ROWS,
  MOCK_SERVICE_ENDPOINTS,
  MOCK_RUNTIME_STATS,
  MOCK_MOBILE_SYNC_STATS,
} from '@/fixtures/supportingDomainFixtures';

describe('Supporting Domain Panels Suite (Milestone 3 / Requirement R5)', () => {
  // ----------------------------------------------------
  // 1. RecallAcknowledgementPanel Tests
  // ----------------------------------------------------
  describe('RecallAcknowledgementPanel', () => {
    it('renders ACTIVE NETWORK EXPOSURE banner when isContainmentComplete is false', () => {
      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={false}
          recallRecord={{ ...MOCK_RECALL_RECORD, isContainmentComplete: false }}
        />
      );
      expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
      expect(screen.queryByText('CONFIRMED CONTAINED (BACKEND VERIFIED)')).not.toBeInTheDocument();
    });

    it('renders CONFIRMED CONTAINED only when isContainmentComplete is true', () => {
      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={true}
          recallRecord={{ ...MOCK_RECALL_RECORD, isContainmentComplete: true }}
        />
      );
      expect(screen.getByText('CONFIRMED CONTAINED (BACKEND VERIFIED)')).toBeInTheDocument();
      expect(screen.queryByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).not.toBeInTheDocument();
    });

    it('submits facility physical quarantine acknowledgement via onAcknowledgeFacility', async () => {
      const onAck = vi.fn();
      render(
        <RecallAcknowledgementPanel
          facilities={MOCK_FACILITY_ACKNOWLEDGEMENTS}
          onAcknowledgeFacility={onAck}
        />
      );

      const ackBtn = screen.getByRole('button', { name: /Acknowledge & Quarantine/i });
      fireEvent.click(ackBtn);

      expect(screen.getByText('Acknowledge Physical Quarantine')).toBeInTheDocument();

      const locationInput = screen.getByPlaceholderText(/Quarantine Bay 2/i);
      fireEvent.change(locationInput, { target: { value: 'Quarantine Bay 2 (Red Vault)' } });

      const confirmBtn = screen.getByRole('button', { name: /Confirm Containment/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(onAck).toHaveBeenCalledWith(
          'fac-galle-karapitiya',
          expect.objectContaining({
            storageLocation: 'Quarantine Bay 2 (Red Vault)',
          })
        );
      });
    });
  });

  // ----------------------------------------------------
  // 2. ColdChainIncidentPanel Tests
  // ----------------------------------------------------
  describe('ColdChainIncidentPanel', () => {
    it('displays mandatory anti-fabrication notice when stability study is missing', () => {
      render(
        <ColdChainIncidentPanel
          stabilityEvidence={MOCK_STABILITY_EVIDENCE_MISSING}
        />
      );
      expect(
        screen.getByText(/No manufacturer-validated stability study is attached to this lot/i)
      ).toBeInTheDocument();
    });

    it('detects sub-zero freeze excursion, marks MKT as INVALID, and triggers freeze guardrail', () => {
      // Second mock incident has lowestTemperatureCelsius = -2.4C
      render(
        <ColdChainIncidentPanel
          incidents={MOCK_COLD_CHAIN_INCIDENTS}
          selectedIncidentId="INC-CC-2026-002"
        />
      );

      expect(
        screen.getByText(/Critical Guardrail: MKT Kinetics Suspended \(Sub-Zero Freeze Invalidation\)/i)
      ).toBeInTheDocument();
      expect(screen.getByText('INVALID')).toBeInTheDocument();

      // Release button should be disabled for frozen product
      const releaseBtn = screen.getByRole('button', { name: /Release to Stock/i });
      expect(releaseBtn).toBeDisabled();
    });

    it('commits pharmacist disposition via onResolveDisposition callback', async () => {
      const onResolve = vi.fn();
      render(
        <ColdChainIncidentPanel
          incidents={MOCK_COLD_CHAIN_INCIDENTS}
          selectedIncidentId="INC-CC-2026-001"
          onResolveDisposition={onResolve}
        />
      );

      const notesInput = screen.getByPlaceholderText(/MKT verified at/i);
      fireEvent.change(notesInput, { target: { value: 'MKT 9.4C within accelerated stability tolerance' } });

      const commitBtn = screen.getByRole('button', { name: /Commit Pharmacist Disposition/i });
      fireEvent.click(commitBtn);

      await waitFor(() => {
        expect(onResolve).toHaveBeenCalledWith(
          'INC-CC-2026-001',
          'PRIORITY_USE',
          'MKT 9.4C within accelerated stability tolerance'
        );
      });
    });
  });

  // ----------------------------------------------------
  // 3. SupplierPerformanceTable Tests
  // ----------------------------------------------------
  describe('SupplierPerformanceTable', () => {
    it('enforces sample-size gating: displays INSUFFICIENT_DATA (n < 3) when completedDeliveries < 3', () => {
      render(<SupplierPerformanceTable suppliers={MOCK_SUPPLIER_PERFORMANCE_ROWS} />);
      const insufficientBadges = screen.getAllByText(/INSUFFICIENT_DATA \(n < 3\)/i);
      expect(insufficientBadges.length).toBeGreaterThanOrEqual(1);
    });

    it('strictly avoids fabricated solvency indicators (Altman Z, EBITDA, credit ratings)', () => {
      const { container } = render(<SupplierPerformanceTable suppliers={MOCK_SUPPLIER_PERFORMANCE_ROWS} />);
      const text = container.textContent?.toLowerCase() || '';

      expect(text).not.toContain('altman z');
      expect(text).not.toContain('ebitda');
      expect(text).not.toContain('credit rating');
      expect(text).not.toContain('synthetic balance sheet');
    });

    it('renders the operational telemetry notice', () => {
      render(<SupplierPerformanceTable suppliers={MOCK_SUPPLIER_PERFORMANCE_ROWS} />);
      expect(screen.getByText(/Operational Telemetry Notice:/i)).toBeInTheDocument();
      expect(screen.getByText(/Financial health and solvency metrics are not estimated or fabricated/i)).toBeInTheDocument();
    });
  });

  // ----------------------------------------------------
  // 4. IntegrationHealthPanel Tests
  // ----------------------------------------------------
  describe('IntegrationHealthPanel', () => {
    it('renders all key platform endpoints with online status badges', () => {
      render(
        <IntegrationHealthPanel
          endpoints={MOCK_SERVICE_ENDPOINTS}
          runtimeStats={MOCK_RUNTIME_STATS}
          mobileSync={MOCK_MOBILE_SYNC_STATS}
        />
      );

      expect(screen.getByText('ASP.NET Core Operational API')).toBeInTheDocument();
      expect(screen.getByText('FastAPI / LangGraph Multi-Agent Service')).toBeInTheDocument();
      expect(screen.getByText('Mobile Edge Store (Lamport Logical Clock)')).toBeInTheDocument();
      expect(screen.getByText('GS1 EPCIS 2.0 Traceability Bridge')).toBeInTheDocument();
      expect(screen.getByText('ANSI X12 EDI Broker (EDI 850 / 856 / 810)')).toBeInTheDocument();
      expect(screen.getByText('HL7 FHIR R4 Clinical Repository')).toBeInTheDocument();
      expect(screen.getByText('SignalR Realtime Operations WebSocket Hub')).toBeInTheDocument();
    });

    it('displays mobile Lamport logical clock and triggers onDrainMobileQueue', async () => {
      const onDrain = vi.fn();
      render(
        <IntegrationHealthPanel
          mobileSync={{ ...MOCK_MOBILE_SYNC_STATS, lamportClock: 14208, pendingTransactionsCount: 3 }}
          onDrainMobileQueue={onDrain}
        />
      );

      expect(screen.getByText(/Lamport Clock: 14208/i)).toBeInTheDocument();
      expect(screen.getByText(/3 operations/i)).toBeInTheDocument();

      const drainBtn = screen.getByRole('button', { name: /Drain Edge Queue/i });
      fireEvent.click(drainBtn);

      expect(onDrain).toHaveBeenCalledTimes(1);
    });

    it('triggers onProbeAll when Run Diagnostics Probe is clicked', () => {
      const onProbeAll = vi.fn();
      render(<IntegrationHealthPanel onProbeAll={onProbeAll} />);

      const probeBtn = screen.getByRole('button', { name: /Run Diagnostics Probe/i });
      fireEvent.click(probeBtn);

      expect(onProbeAll).toHaveBeenCalledTimes(1);
    });
  });

  // ----------------------------------------------------
  // 5. ScenarioComparisonPanel Tests
  // ----------------------------------------------------
  describe('ScenarioComparisonPanel', () => {
    it('renders observed baseline with solid indicator and simulation with dashed (SIMULATED) badges', () => {
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" />);

      expect(screen.getByText('SOLID INDICATOR')).toBeInTheDocument();
      expect(screen.getByText('DASHED INDICATOR')).toBeInTheDocument();
      expect(screen.getByText(/\(SIMULATED\) PROJECTION/i)).toBeInTheDocument();
    });

    it('switches between domains and updates comparison cards', () => {
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" />);

      // Switch to Supplier Disruption
      const supplierTab = screen.getByRole('button', { name: /Supplier Disruption/i });
      fireEvent.click(supplierTab);

      expect(screen.getByText(/Single-Source Procurement \(100% SPMC\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Resilient Dual-Sourcing \(70\/30 Split Policy\)/i)).toBeInTheDocument();
    });

    it('triggers onApplyScenarioProposal when Stage This Proposal is clicked', async () => {
      const onApply = vi.fn();
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" onApplyScenarioProposal={onApply} />);

      const stageBtn = screen.getByRole('button', { name: /Stage This Proposal/i });
      fireEvent.click(stageBtn);

      expect(onApply).toHaveBeenCalledWith('scen-epi-surge');
    });
  });
});
