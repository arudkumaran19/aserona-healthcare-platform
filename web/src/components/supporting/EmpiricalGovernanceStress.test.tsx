import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AgentActivityPanel } from './AgentActivityPanel';
import { RecommendationEvidencePanel } from './RecommendationEvidencePanel';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { DocumentGovernancePanel } from './DocumentGovernancePanel';
import { useAuth } from '@/hooks/useAuth';
import { approvalApi } from '@/services/approvalApi';
import { documentGovernanceApi } from '@/services/documentGovernanceApi';
import {
  MOCK_RAG_CITATIONS,
  type SpecialistAgentExecution,
  type ActivityEvent,
} from '@/fixtures/agentActivityFixtures';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('Milestone 3 Empirical Verification & Stress Test Suite', () => {
  const independentOfficer = {
    userId: 'usr-independent-evaluator',
    id: 'usr-independent-evaluator',
    email: 'independent.auditor@healthnet.gov.lk',
    name: 'Independent Auditor',
    roles: ['Administrator', 'Pharmacist'],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    approvalApi.resetMemoryStore();
    documentGovernanceApi.resetMemoryStore();
    (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      user: independentOfficer,
    });
  });

  afterEach(() => {
    cleanup();
  });

  // =========================================================================
  // 1. AgentActivityPanel Stress Testing
  // =========================================================================
  describe('1. AgentActivityPanel Stress Testing', () => {
    it('1.1: renders all 10 specialist agents with their respective icons, tools count, and latency counters', () => {
      render(<AgentActivityPanel />);

      const expectedSpecialists = [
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

      expect(screen.getByText(/Specialist Agents Participating \(10\)/i)).toBeInTheDocument();

      expectedSpecialists.forEach((agentName) => {
        const agentElement = screen.getAllByText(agentName);
        expect(agentElement.length).toBeGreaterThanOrEqual(1);
      });

      // Verify tool counts and latency counters are rendered
      expect(screen.getAllByText(/tools/i).length).toBeGreaterThanOrEqual(10);
      expect(screen.getAllByText('310ms').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('440ms')).toBeInTheDocument();
    });

    it('1.2: handles unexpected or unknown specialist agents and unusual statuses gracefully', () => {
      const customSpecialists: SpecialistAgentExecution[] = [
        {
          agentName: 'CustomExperimentalAgent',
          roleTitle: 'Custom Neural Sorter',
          category: 'analytics',
          status: 'RUNNING',
          latencyMs: 95,
          toolCallCount: 1,
          summary: 'Testing fallback icon handling and running animation.',
        },
        {
          agentName: 'FailedSpecialistAgent',
          roleTitle: 'Failure Handler',
          category: 'governance',
          status: 'FAILED',
          latencyMs: 500,
          toolCallCount: 0,
          summary: 'Specialist encountered an unhandled upstream timeout.',
        },
        {
          agentName: 'IdleSpecialistAgent',
          roleTitle: 'Standby Unit',
          category: 'logistics',
          status: 'IDLE',
          toolCallCount: 0,
        },
      ];

      render(<AgentActivityPanel specialists={customSpecialists} />);

      expect(screen.getByText('CustomExperimentalAgent')).toBeInTheDocument();
      expect(screen.getByText('FailedSpecialistAgent')).toBeInTheDocument();
      expect(screen.getByText('IdleSpecialistAgent')).toBeInTheDocument();
      expect(screen.getByText(/Specialist Agents Participating \(3\)/i)).toBeInTheDocument();
    });

    it('1.3: verifies DAG dependency ordering, dependency lists, and priority styling', () => {
      render(<AgentActivityPanel defaultTab="dag" />);

      expect(screen.getByRole('tabpanel', { name: /SubTask DAG Plan/i })).toBeInTheDocument();

      // st_01_demand has no dependencies -> should render None (Root)
      expect(screen.getByText('None (Root)')).toBeInTheDocument();

      // st_02_surplus depends on st_01_demand (appears in table rows)
      expect(screen.getAllByText('st_01_demand').length).toBeGreaterThanOrEqual(1);

      // Check subtask priority badges
      const criticalBadges = screen.getAllByText('CRITICAL');
      expect(criticalBadges.length).toBeGreaterThanOrEqual(1);

      // Verify table headers
      expect(screen.getByText('SubTask ID')).toBeInTheDocument();
      expect(screen.getByText('Objective')).toBeInTheDocument();
      expect(screen.getByText('Assigned Agent')).toBeInTheDocument();
      expect(screen.getByText('Dependencies')).toBeInTheDocument();
    });

    it('1.4: verifies filter switching without layout shifts and ensures correct event isolation', () => {
      const { container } = render(<AgentActivityPanel defaultTab="stream" />);

      const streamPanel = screen.getByRole('tabpanel', { name: /Live Activity Stream/i });
      expect(streamPanel).toBeInTheDocument();

      // Initially ALL is selected
      expect(screen.getAllByText('TOOL_INVOKED').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('EVIDENCE_RECORDED').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('CONSTRAINT_CHECKED').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('APPROVAL_REQUESTED').length).toBeGreaterThanOrEqual(1);

      // Switch to TOOLS
      fireEvent.click(screen.getByRole('button', { name: 'TOOLS' }));
      expect(screen.getAllByText('TOOL_INVOKED').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('EVIDENCE_RECORDED')).not.toBeInTheDocument();
      expect(screen.queryByText('CONSTRAINT_CHECKED')).not.toBeInTheDocument();

      // Switch to EVIDENCE
      fireEvent.click(screen.getByRole('button', { name: 'EVIDENCE' }));
      expect(screen.getAllByText('EVIDENCE_RECORDED').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('TOOL_INVOKED')).not.toBeInTheDocument();
      expect(screen.queryByText('CONSTRAINT_CHECKED')).not.toBeInTheDocument();

      // Switch to CONSTRAINTS
      fireEvent.click(screen.getByRole('button', { name: 'CONSTRAINTS' }));
      expect(screen.getAllByText('CONSTRAINT_CHECKED').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('TOOL_INVOKED')).not.toBeInTheDocument();
      expect(screen.queryByText('EVIDENCE_RECORDED')).not.toBeInTheDocument();

      // Switch to APPROVALS
      fireEvent.click(screen.getByRole('button', { name: 'APPROVALS' }));
      expect(screen.getAllByText('APPROVAL_REQUESTED').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByText('TOOL_INVOKED')).not.toBeInTheDocument();

      // Verify container region is maintained without layout collapse
      expect(container.querySelector('[role="region"]')).toBeInTheDocument();
    });

    it('1.4b: displays empty state cleanly when event filter produces zero matches', () => {
      const customEvents: ActivityEvent[] = [
        {
          event_id: 'evt_only_tools',
          event_type: 'TOOL_INVOKED',
          agent_name: 'DemandAgent',
          status: 'COMPLETED',
          message: 'Tool call only.',
          evidence_refs: [],
          progress_pct: 50,
          timestamp_utc: 1714800000,
        },
      ];

      render(<AgentActivityPanel activityEvents={customEvents} defaultTab="stream" />);
      fireEvent.click(screen.getByRole('button', { name: 'APPROVALS' }));
      expect(screen.getByText('No activity stream events matching filter.')).toBeInTheDocument();
    });

    it('1.5: inspects Tool Invocations table with parameters, latencies, and statuses', () => {
      render(<AgentActivityPanel defaultTab="tools" />);

      const toolsPanel = screen.getByRole('tabpanel', { name: /Tool & Skill Invocations/i });
      expect(toolsPanel).toBeInTheDocument();

      // Verify table headers
      expect(screen.getByText('Timestamp')).toBeInTheDocument();
      expect(screen.getByText('Tool Name')).toBeInTheDocument();
      expect(screen.getByText('Specialist Agent')).toBeInTheDocument();
      expect(screen.getByText('Category')).toBeInTheDocument();
      expect(screen.getByText('Parameters Snippet')).toBeInTheDocument();
      expect(screen.getByText('Latency')).toBeInTheDocument();

      // Verify tool records
      expect(screen.getByText('erp_query_inventory_levels')).toBeInTheDocument();
      expect(screen.getByText('math_calculate_stockout_horizon')).toBeInTheDocument();
      expect(screen.getByText('rag_search_distribution_standards')).toBeInTheDocument();
      expect(screen.getByText('gate_validate_donor_safety_buffer')).toBeInTheDocument();
      expect(screen.getByText('145ms')).toBeInTheDocument();
    });

    it('1.6: verifies that private chain-of-thought, hidden monologues, and theatrical narrations are strictly absent', () => {
      const { container } = render(
        <AgentActivityPanel
          defaultTab="raw"
          factualSummary="Validated cold-chain compliance and approved 2,400-unit inter-depot redistribution."
          verifiedFacts={[
            'Current warehouse balance: 8,400 units at Kandy General Hospital.',
            'Batch AMX-2024-B1 passed sub-zero freeze and Arrhenius kinetic MKT criteria.',
          ]}
          backendResultJson={JSON.stringify({ status: 'SUCCESS', allocated_units: 2400 })}
        />
      );

      const pageText = container.textContent?.toLowerCase() || '';

      // Hostile checks for AI slop / raw CoT leakage
      expect(pageText).not.toContain('<thought>');
      expect(pageText).not.toContain('</thought>');
      expect(pageText).not.toContain('internal monologue');
      expect(pageText).not.toContain('scratchpad');
      expect(pageText).not.toContain('let me think');
      expect(pageText).not.toContain('i will now ponder');
      expect(pageText).not.toContain('as an ai assistant');
      expect(pageText).not.toContain('system prompt:');

      // Factual data is cleanly displayed
      expect(screen.getByText(/Validated cold-chain compliance/i)).toBeInTheDocument();
      expect(screen.getByText(/Current warehouse balance: 8,400 units/i)).toBeInTheDocument();
    });
  });

  // =========================================================================
  // 2. RecommendationEvidencePanel Stress Testing
  // =========================================================================
  describe('2. RecommendationEvidencePanel Stress Testing', () => {
    const baseProps = {
      recommendationTitle: 'Redistribute 2,400 Units Amoxicillin 250mg Suspension',
      recommendationSummary: 'Transfer emergency buffer from Kandy Depot to Colombo Central to avert pediatric stockout.',
      strategyType: 'REDISTRIBUTION' as const,
      urgencyLevel: 'CRITICAL' as const,
    };

    it('2.1: renders Governed RAG citations, collapsible excerpts, and SHA-256 verification hashes', () => {
      render(<RecommendationEvidencePanel {...baseProps} ragCitations={MOCK_RAG_CITATIONS} />);

      // Citations present
      expect(screen.getByText('[GDP-WHO-961-V1 §4.2]')).toBeInTheDocument();
      expect(screen.getByText('[USP-1150-MKT §2.1]')).toBeInTheDocument();
      expect(screen.getByText('[NEML-2023-ED8 §6.1]')).toBeInTheDocument();

      // Check SHA-256 truncated hash
      expect(screen.getByText(/SHA-256: 9f86d081884c7d65/i)).toBeInTheDocument();

      // Toggle collapse/expand of second citation
      const uspCitation = screen.getByText('[USP-1150-MKT §2.1]');
      fireEvent.click(uspCitation);

      expect(screen.getByText(/Mean Kinetic Temperature \(MKT\) calculates single-temperature/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Jurisdiction: GLOBAL/i).length).toBeGreaterThanOrEqual(1);
    });

    it('2.2: displays relevance scores accurately and handles edge case scores (0% and 100%)', () => {
      const edgeCitations = [
        {
          ...MOCK_RAG_CITATIONS[0],
          chunkId: 'chk_perfect_100',
          citationTag: '[PERFECT-100]',
          relevanceScore: 1.0,
        },
        {
          ...MOCK_RAG_CITATIONS[1],
          chunkId: 'chk_zero_00',
          citationTag: '[ZERO-00]',
          relevanceScore: 0.0,
        },
      ];

      render(<RecommendationEvidencePanel {...baseProps} ragCitations={edgeCitations} />);

      expect(screen.getByText('100% Match')).toBeInTheDocument();
      expect(screen.getByText('0% Match')).toBeInTheDocument();
    });

    it('2.3: verifies multi-dimensional uncertainty bounds and confidence intervals formatting', () => {
      render(
        <RecommendationEvidencePanel
          {...baseProps}
          confidenceIntervals={[
            {
              metricName: 'Refrigerated Transit Arrival Duration',
              pointEstimate: 5.5,
              lowerBound: 4.8,
              upperBound: 6.2,
              confidenceLevel: 0.95,
              unit: 'hours',
            },
            {
              metricName: 'Post-Transfer Donor Retained Stock Horizon',
              pointEstimate: 34.5,
              lowerBound: 31.0,
              upperBound: 38.0,
              confidenceLevel: 0.9,
              unit: 'days',
            },
          ]}
        />
      );

      expect(screen.getByText('5.5 hours')).toBeInTheDocument();
      expect(screen.getByText('[4.8 – 6.2 hours]')).toBeInTheDocument();
      expect(screen.getByText('95% CI')).toBeInTheDocument();

      expect(screen.getByText('34.5 days')).toBeInTheDocument();
      expect(screen.getByText('[31 – 38 days]')).toBeInTheDocument();
      expect(screen.getByText('90% CI')).toBeInTheDocument();
    });

    it('2.4: renders hard regulatory constraint evaluations with PASSED and VIOLATED states', () => {
      render(
        <RecommendationEvidencePanel
          {...baseProps}
          hardConstraints={[
            {
              constraintName: 'Donor Retention Safety Buffer >= 30 Days',
              threshold: '>= 30.0 days',
              observed: '34.5 days',
              passed: true,
              rationale: 'Kandy General Hospital retains 34.5 days of buffer.',
            },
            {
              constraintName: 'Maximum Allowable Ambient Excursion Duration',
              threshold: '<= 120 minutes',
              observed: '185 minutes',
              passed: false,
              rationale: 'Excursion exceeded 120m limit; mandatory cold-room quarantine enforced.',
            },
          ]}
        />
      );

      expect(screen.getByText('PASSED')).toBeInTheDocument();
      expect(screen.getByText('VIOLATED')).toBeInTheDocument();
      expect(screen.getByText('Threshold: >= 30.0 days')).toBeInTheDocument();
      expect(screen.getByText('Observed: 185 minutes')).toBeInTheDocument();
    });

    it('2.5: tests idempotency key confirmation gate and mandatory rejection rationale', async () => {
      const onApprove = vi.fn();
      const onReject = vi.fn();

      render(
        <RecommendationEvidencePanel
          {...baseProps}
          proposedAction={{
            actionType: 'INTER_FACILITY_TRANSFER',
            idempotencyKey: 'idem-test-key-uuid-9999',
            targetEntityId: 'fac-colombo-central',
            targetEntityName: 'Colombo Central Hospital',
            quantity: 2400,
            financialImpactLkr: 720000,
            isReversible: false,
            parameters: {},
          }}
          onApprove={onApprove}
          onReject={onReject}
        />
      );

      expect(screen.getByText('Key: idem-test-key-uuid-9999')).toBeInTheDocument();
      expect(screen.getByText('IRREVERSIBLE')).toBeInTheDocument();

      // 1. Approval Flow with Confirmation Dialog (alertdialog)
      const approveBtn = screen.getByRole('button', { name: /Approve Recommendation/i });
      fireEvent.click(approveBtn);

      // Verify dialog appears
      const dialog = screen.getByRole('alertdialog');
      expect(within(dialog).getByText(/Authorize Consequential Operation/i)).toBeInTheDocument();
      expect(within(dialog).getByText(/idem-test-key-uuid-9999/i)).toBeInTheDocument();

      // Add optional GxP note
      const notesInput = within(dialog).getByPlaceholderText(/Verified cold-room stock balance/i);
      fireEvent.change(notesInput, { target: { value: 'GxP Signoff by Auditor' } });

      const confirmApproveBtn = within(dialog).getByRole('button', { name: /Confirm & Execute/i });
      fireEvent.click(confirmApproveBtn);

      expect(onApprove).toHaveBeenCalledWith('idem-test-key-uuid-9999', 'GxP Signoff by Auditor');

      // Wait for approval dialog to close
      await waitFor(() => {
        expect(screen.queryByText(/Authorize Consequential Operation/i)).not.toBeInTheDocument();
      });

      // 2. Rejection Flow with Mandatory Reason Gate
      const rejectBtn = screen.getByRole('button', { name: /Reject Proposal/i });
      fireEvent.click(rejectBtn);

      const rejectDialog = screen.getByRole('alertdialog');
      expect(within(rejectDialog).getByText(/Reject Proposed Recommendation/i)).toBeInTheDocument();

      // Attempting to submit blank rejection must NOT invoke onReject
      const confirmRejectBtn = within(rejectDialog).getByRole('button', { name: /Confirm Rejection/i });
      fireEvent.click(confirmRejectBtn);
      expect(onReject).not.toHaveBeenCalled();

      // Enter valid rejection reason
      const reasonTextarea = within(rejectDialog).getByPlaceholderText(/Donor facility buffer falls below/i);
      fireEvent.change(reasonTextarea, { target: { value: 'Vehicle cooling compressor broken.' } });
      fireEvent.click(confirmRejectBtn);

      expect(onReject).toHaveBeenCalledWith('idem-test-key-uuid-9999', 'Vehicle cooling compressor broken.');
    });
  });

  // =========================================================================
  // 3. ApprovalWorkspace Stress Testing
  // =========================================================================
  describe('3. ApprovalWorkspace Stress Testing', () => {
    it('3.1: strictly blocks Initiator Self-Approval across mixed casing and whitespace (Invariant 1)', async () => {
      // Initiator for REQ-2026-002 is m.fernando@healthnet.gov.lk
      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-m-fernando',
          email: '  M.Fernando@HealthNet.Gov.LK  ',
          name: 'M. Fernando',
          roles: ['FacilityManager'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[1]); // REQ-2026-002

      // Must display Invariant 1 violation
      expect(screen.getByText(/Separation of Duties Policy \(Invariant 1 Violation\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Initiators cannot self-approve their own requests/i)).toBeInTheDocument();

      // Even if attacker checks both attestation boxes, submit button MUST remain disabled
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
      expect(submitBtn).toBeDisabled();
    });

    it('3.2: strictly blocks Identical Secondary Approver across mixed casing (Invariant 2)', async () => {
      // First signatory for REQ-2026-001 (PENDING_SECOND) is d.silva@healthnet.gov.lk
      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-d-silva',
          email: 'D.SILVA@healthnet.gov.lk',
          name: 'Dilshan Silva',
          roles: ['Store Officer'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]); // REQ-2026-001

      // Must display Invariant 2 violation
      expect(screen.getByText(/Separation of Duties Policy \(Invariant 2 Violation\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Secondary authorizer must be a distinct authorized officer/i)).toBeInTheDocument();

      // Check attestations and acquire step-up token
      const stepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
      fireEvent.click(stepUpBtn);

      await waitFor(() => {
        expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      });

      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      expect(submitBtn).toBeDisabled();
    });

    it('3.3: enforces 10-second undo countdown and abort rollback for reversible operations', async () => {
      render(<ApprovalWorkspace />);

      // Switch to ALL tab so REQ-2026-005 (EXECUTING) is visible
      const allTab = screen.getByRole('button', { name: 'All Requests' });
      fireEvent.click(allTab);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-005')).toBeInTheDocument();
      });

      // Verify countdown badge is rendered
      expect(screen.getByText(/UNDO \(10s\)/i)).toBeInTheDocument();

      // Find and click Abort button
      const abortBtn = screen.getByRole('button', { name: 'Abort' });
      fireEvent.click(abortBtn);

      // Verify status transitions to REVERSED
      await waitFor(() => {
        expect(screen.getByText('REVERSED')).toBeInTheDocument();
      });
    });

    it('3.4: displays ConfirmDialog before committing irreversible operations and completes dual approval', async () => {
      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]); // REQ-2026-001 is PENDING_SECOND and IRREVERSIBLE

      // Request step-up token
      const stepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
      fireEvent.click(stepUpBtn);

      await waitFor(() => {
        expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      });

      // Fill attestations
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      expect(submitBtn).not.toBeDisabled();
      fireEvent.click(submitBtn);

      // Irreversible ConfirmDialog must be opened
      expect(screen.getByText('Authorize Irreversible High-Consequence Action')).toBeInTheDocument();

      const confirmBtn = screen.getByRole('button', { name: /Confirm & Permanently Execute/i });
      fireEvent.click(confirmBtn);

      // Modal closes and operation is finalized
      await waitFor(() => {
        expect(screen.queryByText('Authorize Irreversible High-Consequence Action')).not.toBeInTheDocument();
      });
    });
  });

  // =========================================================================
  // 4. DocumentGovernancePanel Stress Testing
  // =========================================================================
  describe('4. DocumentGovernancePanel Stress Testing', () => {
    it('4.1: renders monograph registry with compliance stamps and truncated SHA-256 hashes', async () => {
      render(<DocumentGovernancePanel />);

      await waitFor(() => {
        expect(screen.getByText('GDP-WHO-961-V1')).toBeInTheDocument();
        expect(screen.getByText('REC-FDA-21CFR-V2')).toBeInTheDocument();
      });

      // Verify compliance stamps
      expect(screen.getByText('WHO TRS 961 Annex 9')).toBeInTheDocument();
      expect(screen.getByText('21 CFR Part 11 / Part 7')).toBeInTheDocument();

      // Verify SHA-256 copy action
      const copyButtons = screen.getAllByTitle('Copy SHA-256 hash');
      expect(copyButtons.length).toBeGreaterThanOrEqual(1);

      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.assign(navigator, {
        clipboard: {
          writeText: writeTextMock,
        },
      });

      fireEvent.click(copyButtons[0]);
      expect(writeTextMock).toHaveBeenCalled();
    });

    it('4.2: verifies draft approval workflow and status transition to APPROVED', async () => {
      render(<DocumentGovernancePanel />);

      await waitFor(() => {
        expect(screen.getByText('SOP-CLIN-2026-DRAFT')).toBeInTheDocument();
      });

      // Find Approve button for draft monograph
      const approveBtn = screen.getByRole('button', { name: 'Approve' });
      fireEvent.click(approveBtn);

      // Status should transition and Approve button should disappear
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
      });
    });

    it('4.3: verifies revocation workflow with mandatory audit reason and successor document', async () => {
      render(<DocumentGovernancePanel />);

      await waitFor(() => {
        expect(screen.getByText('GDP-WHO-961-V1')).toBeInTheDocument();
      });

      const revokeButtons = screen.getAllByRole('button', { name: 'Revoke' });
      fireEvent.click(revokeButtons[0]);

      expect(screen.getByText('Revoke Institutional SOP Monograph')).toBeInTheDocument();

      // Enter reason in textarea
      const reasonTextarea = screen.getByPlaceholderText(/Superseded by GDP-WHO-961-V1/i);
      fireEvent.change(reasonTextarea, { target: { value: 'Updated to WHO GDP 2026 Revision' } });

      // Enter successor document ID in input
      const successorInput = screen.getByPlaceholderText('e.g. GDP-WHO-961-V1');
      fireEvent.change(successorInput, { target: { value: 'GDP-WHO-961-V2' } });

      const confirmRevokeBtn = screen.getByRole('button', { name: /Confirm Revocation/i });
      fireEvent.click(confirmRevokeBtn);

      await waitFor(() => {
        expect(screen.queryByText('Revoke Institutional SOP Monograph')).not.toBeInTheDocument();
        expect(screen.getAllByText('REVOKED').length).toBeGreaterThanOrEqual(1);
      });
    });

    it('4.4: executes interactive retrieval sandbox query and verifies 6 filter rejection counters', async () => {
      render(<DocumentGovernancePanel />);

      const sandboxTab = screen.getByRole('tab', { name: /Interactive Retrieval Sandbox/i });
      fireEvent.click(sandboxTab);

      expect(screen.getByRole('tabpanel', { name: /Interactive Retrieval Sandbox/i })).toBeInTheDocument();

      // Verify the 6 diagnostic rejection counters
      expect(screen.getByText('Tenant Filtered')).toBeInTheDocument();
      expect(screen.getByText('Revocation Filtered')).toBeInTheDocument();
      expect(screen.getByText('Expiry Filtered')).toBeInTheDocument();
      expect(screen.getByText('Approval Filtered')).toBeInTheDocument();
      expect(screen.getByText('Capability Filtered')).toBeInTheDocument();
      expect(screen.getByText('Passed & Scored')).toBeInTheDocument();

      // Execute search
      const input = screen.getByPlaceholderText(/Enter clinical or regulatory query/i);
      fireEvent.change(input, { target: { value: 'oxytocin thermal sensitivity storage' } });

      const submitBtn = screen.getByRole('button', { name: /Run Retrieval/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/Top Scored Chunks Returned/i)).toBeInTheDocument();
        expect(screen.getByText('[GDP-WHO-961-V1 §4.2]')).toBeInTheDocument();
      });
    });
  });
});
