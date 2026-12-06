import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { RecommendationEvidencePanel } from './RecommendationEvidencePanel';
import { MOCK_RAG_CITATIONS } from '@/fixtures/agentActivityFixtures';

describe('RecommendationEvidencePanel Component', () => {
  const defaultProps = {
    recommendationTitle: 'Execute 2,400-Unit Amoxicillin Inter-Facility Transfer',
    recommendationSummary:
      'Reallocate 2,400 units of Amoxicillin 250mg suspension from Kandy General Hospital to Colombo Central Hospital.',
    strategyType: 'REDISTRIBUTION' as const,
    urgencyLevel: 'CRITICAL' as const,
  };

  it('T2.1: renders actionable recommendation title, strategy badge, and urgency level', () => {
    render(<RecommendationEvidencePanel {...defaultProps} />);
    expect(screen.getByText('Execute 2,400-Unit Amoxicillin Inter-Facility Transfer')).toBeInTheDocument();
    expect(screen.getByText(/STRATEGY: REDISTRIBUTION/i)).toBeInTheDocument();
    expect(screen.getByText('CRITICAL')).toBeInTheDocument();
  });

  it('T2.2: renders Governed RAG citations with citation tag and expands excerpt', () => {
    render(<RecommendationEvidencePanel {...defaultProps} ragCitations={MOCK_RAG_CITATIONS} />);
    expect(screen.getByText('[GDP-WHO-961-V1 §4.2]')).toBeInTheDocument();
    expect(screen.getByText(/WHO Good Distribution Practices/i)).toBeInTheDocument();
    expect(screen.getByText('94% Match')).toBeInTheDocument();

    // Click to toggle second citation
    const secondCitationBtn = screen.getByText('[USP-1150-MKT §2.1]');
    fireEvent.click(secondCitationBtn);

    expect(screen.getByText(/Mean Kinetic Temperature \(MKT\) calculates single-temperature/i)).toBeInTheDocument();
  });

  it('T2.3: renders multi-dimensional uncertainty bounds and confidence intervals', () => {
    render(<RecommendationEvidencePanel {...defaultProps} />);
    expect(screen.getByText('Refrigerated Transit Arrival Duration')).toBeInTheDocument();
    expect(screen.getByText('5.5 hours')).toBeInTheDocument();
    expect(screen.getByText('[4.8 – 6.2 hours]')).toBeInTheDocument();
  });

  it('T2.4: renders hard constraint checks with PASSED/VIOLATED states and rationale', () => {
    render(<RecommendationEvidencePanel {...defaultProps} />);
    expect(screen.getByText('Donor Retention Safety Buffer >= 30 Days')).toBeInTheDocument();
    const passedBadges = screen.getAllByText('PASSED');
    expect(passedBadges.length).toBeGreaterThanOrEqual(1);
  });

  it('T2.5: renders proposed action gate with idempotency key and reversibility badge', () => {
    render(<RecommendationEvidencePanel {...defaultProps} />);
    expect(screen.getByText('Key: idem-transfer-col-knd-amox-2026')).toBeInTheDocument();
    expect(screen.getByText('IRREVERSIBLE')).toBeInTheDocument();
    expect(screen.getByText('2,400 units')).toBeInTheDocument();
  });

  it('T2.6: opens confirmation dialog and triggers onApprove with idempotency key', async () => {
    const onApprove = vi.fn();
    render(<RecommendationEvidencePanel {...defaultProps} onApprove={onApprove} />);

    const approveBtn = screen.getByRole('button', { name: /Approve Recommendation/i });
    fireEvent.click(approveBtn);

    // Confirm dialog should open
    expect(screen.getByText('Authorize Consequential Operation')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Confirm & Execute/i });
    fireEvent.click(confirmBtn);

    expect(onApprove).toHaveBeenCalledWith('idem-transfer-col-knd-amox-2026', '');
  });

  it('T2.7: opens reject dialog and triggers onReject with mandatory reason', async () => {
    const onReject = vi.fn();
    render(<RecommendationEvidencePanel {...defaultProps} onReject={onReject} />);

    const rejectBtn = screen.getByRole('button', { name: /Reject Proposal/i });
    fireEvent.click(rejectBtn);

    expect(screen.getByText('Reject Proposed Recommendation')).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(/Donor facility buffer falls below/i);
    fireEvent.change(textarea, { target: { value: 'Cold chain vehicle unavailable' } });

    const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i });
    fireEvent.click(confirmRejectBtn);

    expect(onReject).toHaveBeenCalledWith('idem-transfer-col-knd-amox-2026', 'Cold chain vehicle unavailable');
  });

  it('T2.8: triggers onRequestClarification when clicked', () => {
    const onClarify = vi.fn();
    render(<RecommendationEvidencePanel {...defaultProps} onRequestClarification={onClarify} />);

    const clarifyBtn = screen.getByRole('button', { name: /Clarification/i });
    fireEvent.click(clarifyBtn);

    expect(onClarify).toHaveBeenCalledTimes(1);
  });
});
