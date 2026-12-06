import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { useAuth } from '@/hooks/useAuth';
import { approvalApi } from '@/services/approvalApi';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('Empirical Adversarial Challenge Suite - Governance & Dual Approval Invariants', () => {
  const independentOfficer = {
    userId: 'usr-independent-auditor-99',
    id: 'usr-independent-auditor-99',
    email: 'auditor.general@healthnet.gov.lk',
    name: 'Auditor General',
    roles: ['Administrator', 'Pharmacist'],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    approvalApi.resetMemoryStore();
    (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      user: independentOfficer,
    });
  });

  afterEach(() => {
    cleanup();
  });

  // =========================================================================
  // 1. INITIATOR SELF-APPROVAL ADVERSARIAL STRESS (INVARIANT 1)
  // =========================================================================
  describe('1. Initiator Self-Approval Invariant 1', () => {
    it('CHALLENGE 1.1: Blocks self-approval when userId matches but email is completely different', async () => {
      // REQ-2026-002 initiator is userId: 'usr-m-fernando', email: 'm.fernando@healthnet.gov.lk'
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-m-fernando',
          email: 'adversary.spoofed@shadow-domain.org',
          name: 'Spoofed Actor',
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

      // Check both attestations
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
      expect(submitBtn).toBeDisabled();

      // Attempt hostile click
      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });

    it('CHALLENGE 1.2: Blocks self-approval when email matches (case/whitespace agnostic) but userId is completely different', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-different-random-id-8821',
          email: '   M.FERNANDO@HEALTHNET.GOV.LK   ',
          name: 'Adversary Matching Email Only',
          roles: ['FacilityManager'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[1]); // REQ-2026-002

      expect(screen.getByText(/Separation of Duties Policy \(Invariant 1 Violation\)/i)).toBeInTheDocument();

      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
      expect(submitBtn).toBeDisabled();

      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });

    it('CHALLENGE 1.3: Blocks self-approval when user object provides id instead of userId', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          id: 'usr-m-fernando', // Polymorphic id property
          email: 'm.fernando.alias@healthnet.gov.lk',
          name: 'M. Fernando Alias',
          roles: ['FacilityManager'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[1]);

      expect(screen.getByText(/Separation of Duties Policy \(Invariant 1 Violation\)/i)).toBeInTheDocument();
      const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
      expect(submitBtn).toBeDisabled();

      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 2. IDENTICAL SECONDARY APPROVER ADVERSARIAL STRESS (INVARIANT 2)
  // =========================================================================
  describe('2. Identical Secondary Approver Invariant 2', () => {
    it('CHALLENGE 2.1: Blocks dual-signature when userId matches primary signatory but email differs', async () => {
      // REQ-2026-001 firstSignatory is userId: 'usr-d-silva', email: 'd.silva@healthnet.gov.lk'
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-d-silva',
          email: 'd.silva.secondary-spoof@shadow-domain.org',
          name: 'Dilshan Silva Alt',
          roles: ['Store Officer', 'Executive'],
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

      // Check attestations & acquire step-up token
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

      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });

    it('CHALLENGE 2.2: Blocks dual-signature when email matches primary signatory (with casing/whitespace) but userId differs', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          userId: 'usr-unrelated-exec-999',
          email: '  D.SILVA@HEALTHNET.GOV.LK  ',
          name: 'Adversary Matching First Signatory Email',
          roles: ['Store Officer', 'Executive'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]);

      expect(screen.getByText(/Separation of Duties Policy \(Invariant 2 Violation\)/i)).toBeInTheDocument();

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

      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });

    it('CHALLENGE 2.3: Blocks dual-signature when primary signatory matches via id property', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
        user: {
          id: 'usr-d-silva',
          email: 'dilshan.another.email@test.com',
          name: 'Dilshan Silva Alt Id',
          roles: ['Store Officer'],
        },
      });

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]);

      expect(screen.getByText(/Separation of Duties Policy \(Invariant 2 Violation\)/i)).toBeInTheDocument();
      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      expect(submitBtn).toBeDisabled();

      fireEvent.click(submitBtn);
      expect(spyApprove).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // 3. STEP-UP TOKEN AUTHENTICATION INVARIANTS
  // =========================================================================
  describe('3. Step-Up Token Invariants', () => {
    it('CHALLENGE 3.1: Tier 3 Critical request strictly requires Step-Up Token before enabling authorization', async () => {
      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]); // REQ-2026-001 (requiresStepUpAuth = true)

      expect(screen.getByText(/Tier 3 Cryptographic Step-Up Authentication Required/i)).toBeInTheDocument();

      // Check both attestations WITHOUT requesting step-up token
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      expect(submitBtn).toBeDisabled();

      // Now request step-up token
      const stepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
      fireEvent.click(stepUpBtn);

      await waitFor(() => {
        expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      });

      // Submit button should now become enabled
      expect(submitBtn).not.toBeDisabled();
    });

    it('CHALLENGE 3.2: Generated step-up token contains valid cryptographic prefix and valid expiration ISO string', async () => {
      const tokenInfo = await approvalApi.requestStepUpToken('STEP_UP_OP_REQ-2026-001');
      expect(tokenInfo.stepUpToken).toMatch(/^st-stepup-crypto-[a-z0-9]+$/);
      expect(tokenInfo.operationContext).toBe('STEP_UP_OP_REQ-2026-001');
      expect(new Date(tokenInfo.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });
  });

  // =========================================================================
  // 4. CONSEQUENTIAL ACTION DIALOGS CANNOT BE BYPASSED
  // =========================================================================
  describe('4. Consequential Action Dialog Guardrails', () => {
    it('CHALLENGE 4.1: Irreversible action CANNOT be executed directly; opens ConfirmDialog gate', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]); // REQ-2026-001 (Irreversible PENDING_SECOND)

      // Request step-up token
      const stepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
      fireEvent.click(stepUpBtn);

      await waitFor(() => {
        expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      });

      // Check attestations
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      expect(submitBtn).not.toBeDisabled();

      // Click submit
      fireEvent.click(submitBtn);

      // Crucial: approveRequestStage MUST NOT be called yet!
      expect(spyApprove).not.toHaveBeenCalled();

      // ConfirmDialog MUST be open
      const dialog = screen.getByRole('alertdialog');
      expect(within(dialog).getByText('Authorize Irreversible High-Consequence Action')).toBeInTheDocument();
      expect(within(dialog).getByText(/Warning: This operation commits irreversible physical inventory movements/i)).toBeInTheDocument();

      // Cancel dialog
      const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });
      fireEvent.click(cancelBtn);

      // ConfirmDialog closes without committing
      await waitFor(() => {
        expect(screen.queryByText('Authorize Irreversible High-Consequence Action')).not.toBeInTheDocument();
      });
      expect(spyApprove).not.toHaveBeenCalled();
    });

    it('CHALLENGE 4.2: Confirming the ConfirmDialog permanently executes the dual approval', async () => {
      const spyApprove = vi.spyOn(approvalApi, 'approveRequestStage');

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[0]);

      const stepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
      fireEvent.click(stepUpBtn);

      await waitFor(() => {
        expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      });

      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]);
      fireEvent.click(checkboxes[1]);

      const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
      fireEvent.click(submitBtn);

      const confirmBtn = screen.getByRole('button', { name: /Confirm & Permanently Execute/i });
      fireEvent.click(confirmBtn);

      // Must now execute with valid parameters
      await waitFor(() => {
        expect(spyApprove).toHaveBeenCalledWith(
          'REQ-2026-001',
          expect.objectContaining({
            authorizerId: 'usr-independent-auditor-99',
            authorizerEmail: 'auditor.general@healthnet.gov.lk',
            stepUpToken: expect.stringMatching(/^st-stepup-crypto-/),
          })
        );
      });
    });

    it('CHALLENGE 4.3: Mandatory rejection reason cannot be bypassed by blank or whitespace strings', async () => {
      const spyReject = vi.spyOn(approvalApi, 'rejectRequest');

      render(<ApprovalWorkspace />);

      await waitFor(() => {
        expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
      });

      const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
      fireEvent.click(reviewButtons[1]);

      const rejectBtn = screen.getByRole('button', { name: /Reject Request/i });
      fireEvent.click(rejectBtn);

      expect(screen.getByText('Reject Authorization Request')).toBeInTheDocument();

      // Empty rejection reason attempt
      const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i });
      fireEvent.click(confirmRejectBtn);
      expect(spyReject).not.toHaveBeenCalled();

      // Whitespace-only rejection reason attempt
      const textarea = screen.getByPlaceholderText(/Initiator attempted self-approval/i);
      fireEvent.change(textarea, { target: { value: '    \n\t   ' } });
      fireEvent.click(confirmRejectBtn);
      expect(spyReject).not.toHaveBeenCalled();

      // Valid rejection reason
      fireEvent.change(textarea, { target: { value: 'MKT kinetic threshold exceeded in transit storage.' } });
      fireEvent.click(confirmRejectBtn);

      await waitFor(() => {
        expect(spyReject).toHaveBeenCalledWith(
          'REQ-2026-002',
          'MKT kinetic threshold exceeded in transit storage.',
          'auditor.general@healthnet.gov.lk'
        );
      });
    });

    it('CHALLENGE 4.4: Irreversible operations throw an error when undo execution is attempted', async () => {
      // REQ-2026-001 is isReversible: false
      await expect(approvalApi.undoExecution('REQ-2026-001')).rejects.toThrow(
        /This operation is irreversible and cannot be undone/i
      );
    });
  });
});
