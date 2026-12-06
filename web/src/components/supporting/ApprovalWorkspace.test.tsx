import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApprovalWorkspace } from './ApprovalWorkspace';
import { useAuth } from '@/hooks/useAuth';
import { approvalApi } from '@/services/approvalApi';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('ApprovalWorkspace Component', () => {
  const mockUserIndependent = {
    userId: 'usr-independent-approver',
    id: 'usr-independent-approver',
    email: 'chief.pharmacist@healthnet.gov.lk',
    name: 'Chief Pharmacist',
    roles: ['Pharmacist', 'Administrator'],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    approvalApi.resetMemoryStore();
    (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      user: mockUserIndependent,
    });
  });

  it('T3.1: renders 4 Bento KPI cards and queue table with initial pending approval rows', async () => {
    render(<ApprovalWorkspace />);

    expect(screen.getByText('Pending Signatures')).toBeInTheDocument();
    expect(screen.getByText('High-Risk Operations')).toBeInTheDocument();
    expect(screen.getByText('Reversible in Grace')).toBeInTheDocument();
    expect(screen.getByText('21 CFR Part 11 Audit Integrity')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
      expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
    });
  });

  it('T3.2: enforces Separation of Duties Invariant 1 (Prohibit Self-Approval)', async () => {
    // Current user is initiator of REQ-2026-002 (m.fernando@healthnet.gov.lk)
    (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      user: {
        userId: 'usr-m-fernando',
        id: 'usr-m-fernando',
        email: 'm.fernando@healthnet.gov.lk',
        name: 'M. Fernando',
        roles: ['FacilityManager'],
      },
    });

    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
    });

    // Find and click review on REQ-2026-002 row
    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[1]); // second row is REQ-2026-002

    // Warning banner should appear
    expect(screen.getByText(/Separation of Duties Policy \(Invariant 1 Violation\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Initiators cannot self-approve their own requests/i)).toBeInTheDocument();

    // Submit button should be disabled
    const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
    expect(submitBtn).toBeDisabled();
  });

  it('T3.3: enforces Separation of Duties Invariant 2 (Distinct Secondary Approver)', async () => {
    // Current user is the first signatory of REQ-2026-001 (d.silva@healthnet.gov.lk)
    (useAuth as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      user: {
        userId: 'usr-d-silva',
        id: 'usr-d-silva',
        email: 'd.silva@healthnet.gov.lk',
        name: 'Dilshan Silva',
        roles: ['Store Officer'],
      },
    });

    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
    });

    // Review REQ-2026-001
    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[0]);

    // Invariant 2 banner should appear
    expect(screen.getByText(/Separation of Duties Policy \(Invariant 2 Violation\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Secondary authorizer must be a distinct authorized officer/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
    expect(submitBtn).toBeDisabled();
  });

  it('T3.4: requires both electronic attestation checkboxes to enable approval', async () => {
    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
    });

    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[1]); // REQ-2026-002 (Tier 2, no step-up required)

    const submitBtn = screen.getByRole('button', { name: /Submit First Approval/i });
    expect(submitBtn).toBeDisabled();

    // Check first checkbox
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(submitBtn).toBeDisabled();

    // Check second checkbox
    fireEvent.click(checkboxes[1]);
    expect(submitBtn).not.toBeDisabled();
  });

  it('T3.5: requests cryptographic step-up token for Tier 3 Critical operations', async () => {
    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
    });

    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[0]); // REQ-2026-001 (Tier 3 Critical)

    expect(screen.getByText(/Tier 3 Cryptographic Step-Up Authentication Required/i)).toBeInTheDocument();

    const requestStepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
    fireEvent.click(requestStepUpBtn);

    await waitFor(() => {
      expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
      expect(screen.getByText(/Timer:/i)).toBeInTheDocument();
    });
  });

  it('T3.6: opens confirmation dialog for irreversible operations', async () => {
    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();
    });

    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[0]); // REQ-2026-001 (PENDING_SECOND, Irreversible)

    // Request step-up token
    const requestStepUpBtn = screen.getByRole('button', { name: /Request Cryptographic Step-Up Token/i });
    fireEvent.click(requestStepUpBtn);

    await waitFor(() => {
      expect(screen.getByText(/HMAC-SHA256 Token:/i)).toBeInTheDocument();
    });

    // Check both attestations
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);

    const submitBtn = screen.getByRole('button', { name: /Submit Dual Signature & Authorize/i });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    // Confirm dialog should appear
    expect(screen.getByText('Authorize Irreversible High-Consequence Action')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Confirm & Permanently Execute/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.queryByText('Authorize Irreversible High-Consequence Action')).not.toBeInTheDocument();
    });
  });

  it('T3.7: rejects request when a mandatory rejection reason is provided', async () => {
    render(<ApprovalWorkspace />);

    await waitFor(() => {
      expect(screen.getByText('REQ-2026-002')).toBeInTheDocument();
    });

    const reviewButtons = screen.getAllByRole('button', { name: /Review & Authorize/i });
    fireEvent.click(reviewButtons[1]);

    const rejectBtn = screen.getByRole('button', { name: /Reject Request/i });
    fireEvent.click(rejectBtn);

    expect(screen.getByText('Reject Authorization Request')).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(/Initiator attempted self-approval/i);
    fireEvent.change(textarea, { target: { value: 'Cold storage unit failed verification' } });

    const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i });
    fireEvent.click(confirmRejectBtn);

    await waitFor(() => {
      expect(screen.queryByText('Reject Authorization Request')).not.toBeInTheDocument();
    });
  });
});
