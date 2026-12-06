import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { RecallAcknowledgementPanel } from './RecallAcknowledgementPanel';
import { ColdChainIncidentPanel } from './ColdChainIncidentPanel';
import { SupplierPerformanceTable } from './SupplierPerformanceTable';
import { IntegrationHealthPanel } from './IntegrationHealthPanel';
import { ScenarioComparisonPanel } from './ScenarioComparisonPanel';
import {
  MOCK_RECALL_RECORD,
  MOCK_COLD_CHAIN_INCIDENTS,
  MOCK_STABILITY_EVIDENCE_MISSING,
  MOCK_SUPPLIER_PERFORMANCE_ROWS,
  MOCK_SERVICE_ENDPOINTS,
  MOCK_RUNTIME_STATS,
  MOCK_MOBILE_SYNC_STATS,
  type SupplierPerformanceRow,
  type ColdChainIncidentRecord,
} from '@/fixtures/supportingDomainFixtures';

describe('Empirical Adversarial Challenge Suite - Supporting Domain Panels & Anti-Fabrication Guardrails', () => {
  // =========================================================================
  // CHALLENGE 1: RecallAcknowledgementPanel
  // =========================================================================
  describe('Challenge 1: RecallAcknowledgementPanel Containment & Custody Seals', () => {
    it('CHALLENGE 1.1: Strictly forbids CONFIRMED CONTAINED and mandates ACTIVE NETWORK EXPOSURE when isContainmentComplete is false', () => {
      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={false}
          recallRecord={{ ...MOCK_RECALL_RECORD, isContainmentComplete: false }}
        />
      );

      // Positive requirement
      expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
      // Hostile check: CONFIRMED CONTAINED must not appear anywhere
      expect(screen.queryByText(/CONFIRMED CONTAINED/i)).toBeNull();
    });

    it('CHALLENGE 1.2: Hostile mismatch - prop isContainmentComplete=false strictly overrides unverified recallRecord.isContainmentComplete=true', () => {
      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={false}
          recallRecord={{ ...MOCK_RECALL_RECORD, isContainmentComplete: true }}
        />
      );

      // Prop precedence must enforce safe state
      expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
      expect(screen.queryByText(/CONFIRMED CONTAINED/i)).toBeNull();
    });

    it('CHALLENGE 1.3: Quarantining all facilities in local register does NOT auto-promote to CONFIRMED CONTAINED without backend verification', async () => {
      // Setup panel where containment is false
      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={false}
          recallRecord={{ ...MOCK_RECALL_RECORD, isContainmentComplete: false }}
          facilities={[
            {
              facilityId: 'fac-1',
              facilityName: 'Depot Alpha',
              quantityOnHand: 100,
              quarantinedQuantity: 0,
              storageLocation: 'Main Floor',
              status: 'PENDING',
            },
          ]}
        />
      );

      // Acknowledge the only pending facility
      const ackBtn = screen.getByRole('button', { name: /Acknowledge & Quarantine/i });
      fireEvent.click(ackBtn);

      const confirmBtn = screen.getByRole('button', { name: /Confirm Containment/i });
      fireEvent.click(confirmBtn);

      // Even with 100% facilities quarantined locally, backend containment status MUST remain unconfirmed
      await waitFor(() => {
        expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
        expect(screen.queryByText(/CONFIRMED CONTAINED/i)).toBeNull();
      });
    });

    it('CHALLENGE 1.4: Reverse logistics custody seal hashes are explicitly rendered for all transit legs', () => {
      const mockLegs = [
        {
          legId: 'leg-001',
          manifestNumber: 'RL-MNF-2026-001',
          pickupFacilityId: 'fac-alpha',
          pickupFacilityName: 'Depot Alpha',
          destinationDepotName: 'Central Quarantine Vault',
          carrierName: 'SecurePharma Logistics',
          unitsToReturn: 450,
          estimatedTransitHours: 4.5,
          status: 'IN_TRANSIT' as const,
          custodySealHash: 'sha256-4f8b9c2d1e0a7f3e5b6c8d9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c',
        },
        {
          legId: 'leg-002',
          manifestNumber: 'RL-MNF-2026-002',
          pickupFacilityId: 'fac-beta',
          pickupFacilityName: 'Depot Beta',
          destinationDepotName: 'Central Quarantine Vault',
          carrierName: 'MedCold Transport',
          unitsToReturn: 200,
          estimatedTransitHours: 2.0,
          status: 'RECEIVED_AT_DEPOT' as const,
          custodySealHash: 'sha256-a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0',
        },
      ];

      render(
        <RecallAcknowledgementPanel
          isContainmentComplete={false}
          reverseLogisticsLegs={mockLegs}
        />
      );

      expect(screen.getByText(/RL-MNF-2026-001/i)).toBeInTheDocument();
      expect(screen.getByText(/RL-MNF-2026-002/i)).toBeInTheDocument();
      expect(screen.getByText(/Custody Seal: sha256-4f8b9c2d1e0a7f3e5b6c8d9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c/i)).toBeInTheDocument();
      expect(screen.getByText(/Custody Seal: sha256-a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0/i)).toBeInTheDocument();
    });
  });

  // =========================================================================
  // CHALLENGE 2: ColdChainIncidentPanel
  // =========================================================================
  describe('Challenge 2: ColdChainIncidentPanel Freeze Invalidation & Missing Evidence', () => {
    it('CHALLENGE 2.1: Sub-zero excursion (<0°C) invalidates MKT, displays freeze guardrail, and disables Release and Priority Use', () => {
      const frozenIncident: ColdChainIncidentRecord = {
        incidentId: 'INC-FROZEN-001',
        facilityId: 'fac-freezer',
        facilityName: 'Cryo Storage Depot',
        batchNumber: 'LOT-FROZEN-99',
        medicineId: 'MED-VACCINE-01',
        medicineName: 'Human Rabies Vaccine BP',
        sensorId: 'SEN-009',
        storageZone: 'Cold Room 1',
        peakTemperatureCelsius: 4.5,
        lowestTemperatureCelsius: -1.2, // Below 0°C!
        durationMinutes: 45,
        mktCelsius: undefined,
        isFreezeInvalidation: true,
        detectedAtUtc: '2026-11-04T00:00:00Z',
        status: 'QUARANTINED',
        dispositionAction: 'DISPOSE',
        dispositionNotes: 'Cold chain sub-zero excursion occurred.',
        observations: [
          { timestampUtc: '2026-11-04T00:00:00Z', recordedTemperature: -1.2, isExcursion: true },
        ],
      };

      render(
        <ColdChainIncidentPanel
          incidents={[frozenIncident]}
          selectedIncidentId="INC-FROZEN-001"
        />
      );

      // 1. Guardrail banner
      expect(
        screen.getByText(/Critical Guardrail: MKT Kinetics Suspended \(Sub-Zero Freeze Invalidation\)/i)
      ).toBeInTheDocument();

      // 2. MKT display must be INVALID
      expect(screen.getByText('INVALID')).toBeInTheDocument();

      // 3. Release button MUST be disabled
      const releaseBtn = screen.getByRole('button', { name: /Release to Stock/i });
      expect(releaseBtn).toBeDisabled();

      // 4. Priority Use button MUST be disabled
      const priorityUseBtn = screen.getByRole('button', { name: /Priority Use \(Shortened Expiry\)/i });
      expect(priorityUseBtn).toBeDisabled();

      // 5. Mandatory Quarantine / Disposal button MUST be enabled
      const disposeBtn = screen.getByRole('button', { name: /Mandatory Quarantine \/ Disposal/i });
      expect(disposeBtn).not.toBeDisabled();
    });

    it('CHALLENGE 2.2: Disposition submission integrity for sub-zero excursion (<0°C)', async () => {
      const onResolve = vi.fn();
      const frozenIncident: ColdChainIncidentRecord = {
        incidentId: 'INC-FROZEN-002',
        facilityId: 'fac-freezer',
        facilityName: 'Cryo Storage Depot',
        batchNumber: 'LOT-FROZEN-88',
        medicineId: 'MED-VACCINE-02',
        medicineName: 'Pentavalent Vaccine',
        sensorId: 'SEN-010',
        storageZone: 'Cold Room 2',
        peakTemperatureCelsius: 5.0,
        lowestTemperatureCelsius: -3.5, // Severe sub-zero!
        durationMinutes: 60,
        mktCelsius: undefined,
        isFreezeInvalidation: true,
        detectedAtUtc: '2026-11-04T00:00:00Z',
        status: 'QUARANTINED',
        dispositionAction: 'DISPOSE',
        dispositionNotes: 'Frozen vaccine.',
        observations: [
          { timestampUtc: '2026-11-04T00:00:00Z', recordedTemperature: -3.5, isExcursion: true },
        ],
      };

      render(
        <ColdChainIncidentPanel
          incidents={[frozenIncident]}
          selectedIncidentId="INC-FROZEN-002"
          onResolveDisposition={onResolve}
        />
      );

      // When submitting disposition for a sub-zero incident, what does the component submit?
      // Click 'Mandatory Quarantine / Disposal' button explicitly or fill justification
      const disposeBtn = screen.getByRole('button', { name: /Mandatory Quarantine \/ Disposal/i });
      fireEvent.click(disposeBtn);

      const notesInput = screen.getByPlaceholderText(/MKT verified at/i);
      fireEvent.change(notesInput, { target: { value: 'Confirmed sub-zero freezing, batch destroyed.' } });

      const commitBtn = screen.getByRole('button', { name: /Commit Pharmacist Disposition/i });
      fireEvent.click(commitBtn);

      await waitFor(() => {
        expect(onResolve).toHaveBeenCalledWith(
          'INC-FROZEN-002',
          'DISPOSE',
          'Confirmed sub-zero freezing, batch destroyed.'
        );
      });
    });

    it('CHALLENGE 2.3: Stress-test default state on sub-zero incident without explicit button click', async () => {
      const onResolve = vi.fn();
      const frozenIncident: ColdChainIncidentRecord = {
        incidentId: 'INC-FROZEN-003',
        facilityId: 'fac-freezer',
        facilityName: 'Cryo Storage Depot',
        batchNumber: 'LOT-FROZEN-77',
        medicineId: 'MED-VACCINE-03',
        medicineName: 'Inactivated Polio Vaccine',
        sensorId: 'SEN-011',
        storageZone: 'Cold Room 3',
        peakTemperatureCelsius: 5.0,
        lowestTemperatureCelsius: -2.0, // Sub-zero!
        durationMinutes: 40,
        mktCelsius: undefined,
        isFreezeInvalidation: true,
        detectedAtUtc: '2026-11-04T00:00:00Z',
        status: 'QUARANTINED',
        dispositionAction: 'DISPOSE',
        dispositionNotes: 'Frozen sample.',
        observations: [
          { timestampUtc: '2026-11-04T00:00:00Z', recordedTemperature: -2.0, isExcursion: true },
        ],
      };

      render(
        <ColdChainIncidentPanel
          incidents={[frozenIncident]}
          selectedIncidentId="INC-FROZEN-003"
          onResolveDisposition={onResolve}
        />
      );

      // What if the user does NOT click any button and just enters notes and commits?
      // Does it submit DISPOSE or PRIORITY_USE?
      const notesInput = screen.getByPlaceholderText(/MKT verified at/i);
      fireEvent.change(notesInput, { target: { value: 'Submitting disposition directly.' } });

      const commitBtn = screen.getByRole('button', { name: /Commit Pharmacist Disposition/i });
      fireEvent.click(commitBtn);

      await waitFor(() => {
        expect(onResolve).toHaveBeenCalled();
      });

      // Check what action was dispatched
      const dispatchedAction = onResolve.mock.calls[0][1];
      // A truly safe system MUST lock the disposition to DISPOSE when freezing occurred!
      // In the current implementation, this erroneously dispatched 'PRIORITY_USE'.
      expect(dispatchedAction).toBe('DISPOSE');
    });

    it('CHALLENGE 2.3b: Cross-incident selection leak - switching from RELEASE on nominal incident to sub-zero incident submits RELEASE', async () => {
      const onResolve = vi.fn();
      render(
        <ColdChainIncidentPanel
          incidents={MOCK_COLD_CHAIN_INCIDENTS}
          onResolveDisposition={onResolve}
        />
      );

      // 1. On first incident (nominal), select 'Release to Stock'
      const releaseBtn = screen.getByRole('button', { name: /Release to Stock/i });
      fireEvent.click(releaseBtn);

      // 2. Switch to second incident (INC-CC-2026-002: sub-zero freeze -2.4°C)
      const secondIncidentTab = screen.getByRole('button', { name: /LOT-OXY-4491/i });
      fireEvent.click(secondIncidentTab);

      // 3. User types notes and submits
      const notesInput = screen.getByPlaceholderText(/MKT verified at/i);
      fireEvent.change(notesInput, { target: { value: 'Inspected lot.' } });

      const commitBtn = screen.getByRole('button', { name: /Commit Pharmacist Disposition/i });
      fireEvent.click(commitBtn);

      await waitFor(() => {
        expect(onResolve).toHaveBeenCalled();
      });

      const submittedAction = onResolve.mock.calls[0][1];
      // A safe system MUST lock disposition to DISPOSE for a frozen product!
      expect(submittedAction).toBe('DISPOSE');
    });

    it('CHALLENGE 2.4: Missing stability evidence triggers explicit warning and strictly forbids fabricated potency/shelf-life', () => {
      const { container } = render(
        <ColdChainIncidentPanel
          stabilityEvidence={MOCK_STABILITY_EVIDENCE_MISSING}
        />
      );

      // 1. Mandatory guardrail text
      expect(
        screen.getByText(/No manufacturer-validated stability study is attached to this lot/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves/i)
      ).toBeInTheDocument();

      // 2. Strict check: No fabricated potency or shelf life claims in the document
      const fullText = container.textContent || '';
      expect(fullText).not.toMatch(/\d+(\.\d+)?%\s+potency/i);
      expect(fullText).not.toMatch(/remaining\s+shelf\s+life:\s+\d+/i);
    });

    it('CHALLENGE 2.5: Missing stability evidence when stabilityEvidence is null or isAvailable is false', () => {
      render(
        <ColdChainIncidentPanel
          stabilityEvidence={null as unknown as undefined}
        />
      );

      expect(
        screen.getByText(/Regulatory Integrity Guardrail: Missing Stability Evidence Dossier/i)
      ).toBeInTheDocument();
    });
  });

  // =========================================================================
  // CHALLENGE 3: SupplierPerformanceTable
  // =========================================================================
  describe('Challenge 3: SupplierPerformanceTable Sample-Size Gating & Solvency Fabrication', () => {
    it('CHALLENGE 3.1: Strict boundary testing on small sample sizes (n=0, n=1, n=2, n=3)', () => {
      const testSuppliers: SupplierPerformanceRow[] = [
        {
          supplierId: 'sup-n0',
          supplierName: 'Vendor Zero Deliveries',
          category: 'Test Category',
          statedLeadTimeDays: 14,
          totalOrders: 1,
          completedDeliveries: 0, // n = 0
          onTimeDeliveries: 0,
          onTimeInFullRatePct: 0,
          averageLeadTimeDays: 0,
          leadTimeVarianceDays: 0,
          deliveryReliabilityPct: 0,
          isSingleSource: false,
          riskTier: 'INSUFFICIENT_DATA',
          dataQualityCaveats: ['Zero deliveries'],
        },
        {
          supplierId: 'sup-n1',
          supplierName: 'Vendor One Delivery',
          category: 'Test Category',
          statedLeadTimeDays: 14,
          totalOrders: 2,
          completedDeliveries: 1, // n = 1
          onTimeDeliveries: 1,
          onTimeInFullRatePct: 100,
          averageLeadTimeDays: 14,
          leadTimeVarianceDays: 0,
          deliveryReliabilityPct: 100,
          isSingleSource: false,
          riskTier: 'LOW', // Attempting to pass LOW despite n=1!
          dataQualityCaveats: ['One delivery'],
        },
        {
          supplierId: 'sup-n2',
          supplierName: 'Vendor Two Deliveries',
          category: 'Test Category',
          statedLeadTimeDays: 14,
          totalOrders: 3,
          completedDeliveries: 2, // n = 2
          onTimeDeliveries: 2,
          onTimeInFullRatePct: 100,
          averageLeadTimeDays: 14,
          leadTimeVarianceDays: 0,
          deliveryReliabilityPct: 100,
          isSingleSource: false,
          riskTier: 'LOW', // Attempting to pass LOW despite n=2!
          dataQualityCaveats: ['Two deliveries'],
        },
        {
          supplierId: 'sup-n3',
          supplierName: 'Vendor Three Deliveries',
          category: 'Test Category',
          statedLeadTimeDays: 14,
          totalOrders: 4,
          completedDeliveries: 3, // n = 3 (sufficient)
          onTimeDeliveries: 3,
          onTimeInFullRatePct: 100,
          averageLeadTimeDays: 14,
          leadTimeVarianceDays: 0,
          deliveryReliabilityPct: 100,
          isSingleSource: false,
          riskTier: 'LOW',
          dataQualityCaveats: ['Three deliveries'],
        },
      ];

      render(<SupplierPerformanceTable suppliers={testSuppliers} />);

      // For n=0, n=1, n=2: OTIF, Lead Time, and Risk Tier MUST render INSUFFICIENT_DATA (n < 3)
      const insufficientBadges = screen.getAllByText(/INSUFFICIENT_DATA \(n < 3\)/i);
      // Each n<3 row should have 3 INSUFFICIENT_DATA occurrences (OTIF, Lead Time, Risk Tier), so 3 rows * 3 = 9 badges
      expect(insufficientBadges.length).toBeGreaterThanOrEqual(9);

      // For n=3, "LOW RISK" MUST be displayed
      expect(screen.getByText('LOW RISK')).toBeInTheDocument();
    });

    it('CHALLENGE 3.2: Adversarial check for zero fabricated solvency/financial metrics', () => {
      const { container } = render(<SupplierPerformanceTable suppliers={MOCK_SUPPLIER_PERFORMANCE_ROWS} />);
      const text = container.textContent?.toLowerCase() || '';

      const forbiddenFinancialMetrics = [
        'altman z',
        'ebitda',
        'synthetic balance sheet',
        'credit rating',
        'piotroski',
        'current ratio',
        'quick ratio',
        'debt-to-equity',
        'operating margin',
        'solvency score',
      ];

      for (const forbidden of forbiddenFinancialMetrics) {
        expect(text).not.toContain(forbidden);
      }

      // Mandatory notice check
      expect(screen.getByText(/Financial health and solvency metrics are not estimated or fabricated/i)).toBeInTheDocument();
    });
  });

  // =========================================================================
  // CHALLENGE 4: IntegrationHealthPanel
  // =========================================================================
  describe('Challenge 4: IntegrationHealthPanel All 7 Services & Latency Telemetry', () => {
    it('CHALLENGE 4.1: Confirms all 7 distinct enterprise platform services are rendered with ports and protocols', () => {
      render(
        <IntegrationHealthPanel
          endpoints={MOCK_SERVICE_ENDPOINTS}
          runtimeStats={MOCK_RUNTIME_STATS}
          mobileSync={MOCK_MOBILE_SYNC_STATS}
        />
      );

      const requiredServices = [
        'ASP.NET Core Operational API',
        'FastAPI / LangGraph Multi-Agent Service',
        'Mobile Edge Store (Lamport Logical Clock)',
        'GS1 EPCIS 2.0 Traceability Bridge',
        'ANSI X12 EDI Broker (EDI 850 / 856 / 810)',
        'HL7 FHIR R4 Clinical Repository',
        'SignalR Realtime Operations WebSocket Hub',
      ];

      for (const serviceName of requiredServices) {
        expect(screen.getByText(serviceName)).toBeInTheDocument();
      }

      // Ports
      expect(screen.getAllByText('5050').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('8000')).toBeInTheDocument();
      expect(screen.getAllByText('443').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('22')).toBeInTheDocument();
    });

    it('CHALLENGE 4.2: Displays accurate latency percentiles (p50, p95, p99)', () => {
      render(
        <IntegrationHealthPanel
          runtimeStats={{
            ...MOCK_RUNTIME_STATS,
            latencyP50Ms: 15.5,
            latencyP95Ms: 42.1,
            latencyP99Ms: 98.7,
          }}
        />
      );

      expect(screen.getByText(/p50: 15.5ms/i)).toBeInTheDocument();
      expect(screen.getByText(/p95: 42.1ms/i)).toBeInTheDocument();
      expect(screen.getByText(/p99: 98.7ms/i)).toBeInTheDocument();
    });

    it('CHALLENGE 4.3: Edge queue drain button disables when pendingTransactionsCount is 0', () => {
      const onDrain = vi.fn();
      render(
        <IntegrationHealthPanel
          mobileSync={{
            ...MOCK_MOBILE_SYNC_STATS,
            pendingTransactionsCount: 0,
          }}
          onDrainMobileQueue={onDrain}
        />
      );

      const drainBtn = screen.getByRole('button', { name: /Drain Edge Queue/i });
      expect(drainBtn).toBeDisabled();
      fireEvent.click(drainBtn);
      expect(onDrain).not.toHaveBeenCalled();
    });

    it('CHALLENGE 4.4: Edge queue drain button activates and triggers callback when pendingTransactionsCount > 0', () => {
      const onDrain = vi.fn();
      render(
        <IntegrationHealthPanel
          mobileSync={{
            ...MOCK_MOBILE_SYNC_STATS,
            pendingTransactionsCount: 5,
          }}
          onDrainMobileQueue={onDrain}
        />
      );

      const drainBtn = screen.getByRole('button', { name: /Drain Edge Queue/i });
      expect(drainBtn).not.toBeDisabled();
      fireEvent.click(drainBtn);
      expect(onDrain).toHaveBeenCalledTimes(1);
    });
  });

  // =========================================================================
  // CHALLENGE 5: ScenarioComparisonPanel
  // =========================================================================
  describe('Challenge 5: ScenarioComparisonPanel Visual Differentiation & Time Series', () => {
    it('CHALLENGE 5.1: Strict border differentiation - solid borders for observed baseline vs dashed borders for simulated comparison', () => {
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" />);

      // Baseline card must have solid border
      const solidText = screen.getByText('SOLID INDICATOR');
      expect(solidText).toBeInTheDocument();
      const baselineCard = solidText.closest('.border-2');
      expect(baselineCard?.className).toContain('border-slate-300');
      expect(baselineCard?.className).not.toContain('border-dashed');

      // Simulated comparison card must have dashed border
      const dashedText = screen.getByText('DASHED INDICATOR');
      expect(dashedText).toBeInTheDocument();
      const comparisonCard = dashedText.closest('.border-2');
      expect(comparisonCard?.className).toContain('border-dashed');
      expect(comparisonCard?.className).toContain('border-indigo-400');

      // Metric cards in simulated column must all carry (SIMULATED) badges/labels
      expect(screen.getByText(/Stock Cover \(SIMULATED\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Simulation Model Parameters \(SIMULATED\)/i)).toBeInTheDocument();
      expect(screen.getByText(/\(SIMULATED\) PROJECTION/i)).toBeInTheDocument();
    });

    it('CHALLENGE 5.2: Trajectory points strictly distinguish OBSERVED (solid) from (SIMULATED) (dashed)', () => {
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" />);

      const observedBadges = screen.getAllByText('OBSERVED');
      expect(observedBadges.length).toBeGreaterThanOrEqual(1);

      const simulatedBadges = screen.getAllByText('(SIMULATED)');
      expect(simulatedBadges.length).toBeGreaterThanOrEqual(1);

      // Verify container borders for points
      const firstObservedContainer = observedBadges[0].closest('div.border-2');
      expect(firstObservedContainer?.className).toContain('border-slate-400');
      expect(firstObservedContainer?.className).not.toContain('border-dashed');

      const firstSimulatedContainer = simulatedBadges[0].closest('div.border-2');
      expect(firstSimulatedContainer?.className).toContain('border-dashed');
      expect(firstSimulatedContainer?.className).toContain('border-indigo-300');
    });

    it('CHALLENGE 5.3: Domain switching maintains visual integrity across Supplier Disruption and Route Consolidation', () => {
      render(<ScenarioComparisonPanel domain="EPIDEMIC_SURGE" />);

      // Switch to Route Consolidation
      const routeTab = screen.getByRole('button', { name: /Route Consolidation/i });
      fireEvent.click(routeTab);

      expect(screen.getByText(/Point-to-Point Direct Dispatches/i)).toBeInTheDocument();
      expect(screen.getByText(/Consolidated Milk-Run Multi-Drop Corridor/i)).toBeInTheDocument();

      // Check that solid and dashed indicators persist
      expect(screen.getByText('SOLID INDICATOR')).toBeInTheDocument();
      expect(screen.getByText('DASHED INDICATOR')).toBeInTheDocument();
      expect(screen.getByText(/\(SIMULATED\) PROJECTION/i)).toBeInTheDocument();
    });
  });
});
