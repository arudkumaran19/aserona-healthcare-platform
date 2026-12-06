import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { DocumentGovernancePanel } from './DocumentGovernancePanel';
import { documentGovernanceApi } from '@/services/documentGovernanceApi';

describe('DocumentGovernancePanel Component', () => {
  beforeEach(() => {
    documentGovernanceApi.resetMemoryStore();
  });

  it('T4.1: renders document registry table with standards, compliance stamps, and SHA-256 hashes', async () => {
    render(<DocumentGovernancePanel />);

    expect(screen.getByText('Governed SOP & PGVector Document Governance')).toBeInTheDocument();
    expect(screen.getByText('Indexed PGVector Chunks')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('GDP-WHO-961-V1')).toBeInTheDocument();
      expect(screen.getByText('REC-FDA-21CFR-V2')).toBeInTheDocument();
      expect(screen.getByText('FORM-WHO-NEML-23')).toBeInTheDocument();
      expect(screen.getByText('ENV-ISO-14083-V1')).toBeInTheDocument();
    });
  });

  it('T4.2: filters registry by regulatory jurisdiction', async () => {
    render(<DocumentGovernancePanel />);

    await waitFor(() => {
      expect(screen.getByText('GDP-WHO-961-V1')).toBeInTheDocument();
    });

    const selects = screen.getAllByRole('combobox');
    const jurisdictionSelect = selects[0]; // first select is jurisdiction

    fireEvent.change(jurisdictionSelect, { target: { value: 'US_FDA' } });

    await waitFor(() => {
      expect(screen.getByText('REC-FDA-21CFR-V2')).toBeInTheDocument();
      expect(screen.queryByText('GDP-WHO-961-V1')).not.toBeInTheDocument();
    });
  });

  it('T4.3: approves draft monograph and updates status to APPROVED', async () => {
    render(<DocumentGovernancePanel />);

    await waitFor(() => {
      expect(screen.getByText('SOP-CLIN-2026-DRAFT')).toBeInTheDocument();
    });

    const approveBtn = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    });
  });

  it('T4.4: revokes an approved document with mandatory justification', async () => {
    render(<DocumentGovernancePanel />);

    await waitFor(() => {
      expect(screen.getByText('GDP-WHO-961-V1')).toBeInTheDocument();
    });

    const revokeButtons = screen.getAllByRole('button', { name: 'Revoke' });
    fireEvent.click(revokeButtons[0]);

    expect(screen.getByText('Revoke Institutional SOP Monograph')).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(/Superseded by GDP-WHO-961-V1/i);
    fireEvent.change(textarea, { target: { value: 'Standard updated with newer version' } });

    const confirmRevokeBtn = screen.getByRole('button', { name: /Confirm Revocation/i });
    fireEvent.click(confirmRevokeBtn);

    await waitFor(() => {
      expect(screen.queryByText('Revoke Institutional SOP Monograph')).not.toBeInTheDocument();
    });
  });

  it('T4.5: renders Agent Citation Audit Trail and opens chunk provenance modal', async () => {
    render(<DocumentGovernancePanel />);

    const citationTab = screen.getByRole('tab', { name: /Agent Citation Audit Trail/i });
    fireEvent.click(citationTab);

    expect(screen.getByRole('tabpanel', { name: /Agent Citation Audit Trail/i })).toBeInTheDocument();
    expect(screen.getByText('ColdChainComplianceAgent')).toBeInTheDocument();
    expect(screen.getByText('RecallContainmentAgent')).toBeInTheDocument();

    const viewChunkButtons = screen.getAllByRole('button', { name: /View Chunk/i });
    fireEvent.click(viewChunkButtons[0]);

    expect(screen.getByText(/Chunk Provenance: chk_who_gdp_01/i)).toBeInTheDocument();
  });

  it('T4.6: executes diagnostic sandbox search and displays rejection counters and scored chunks', async () => {
    render(<DocumentGovernancePanel />);

    const sandboxTab = screen.getByRole('tab', { name: /Interactive Retrieval Sandbox/i });
    fireEvent.click(sandboxTab);

    expect(screen.getByRole('tabpanel', { name: /Interactive Retrieval Sandbox/i })).toBeInTheDocument();
    expect(screen.getByText(/RAG Governance Filter Rejection Breakdown/i)).toBeInTheDocument();

    const runBtn = screen.getByRole('button', { name: /Run Retrieval/i });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText(/Top Scored Chunks Returned/i)).toBeInTheDocument();
      expect(screen.getByText('[GDP-WHO-961-V1 §4.2]')).toBeInTheDocument();
    });
  });
});
