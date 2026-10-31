import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { InteroperabilityConsolePage } from './InteroperabilityConsolePage';

vi.mock('../services/interoperabilityApi', () => ({
  getEffectiveCompliance: vi.fn().mockResolvedValue({
    id: 'p-1',
    profileName: 'Built-in US DSCSA Profile',
    jurisdictionCode: 'US_FDA',
    requiresUnitLevelSerialization: true,
    requiresDualApprovalForQuarantineRelease: true,
    requiresDualApprovalForHighValueTransfer: true,
    highValueThreshold: 5000,
    auditRetentionYears: 6,
    requiresEpcisCapture: true,
    requiresEdiExchange: true,
    requiresHashChainedAudit: true,
    isDefault: false,
    effectiveFromUtc: new Date().toISOString(),
  }),
  getDscsaAssessment: vi.fn().mockResolvedValue({
    frameworkName: 'US Drug Supply Chain Security Act (DSCSA)',
    jurisdiction: 'United States (FDA)',
    evaluationTimestampUtc: new Date().toISOString(),
    capabilitiesAssessedCount: 5,
    capabilitiesMetCount: 5,
    technicalReadinessPercentage: 100,
    detailedAssessments: [
      {
        requirementArea: 'Product Identification',
        standardReference: 'DSCSA § 582(b)(2)',
        technicalCapability: 'Standardized Numerical Identifier (SNI)',
        implementationStatus: 'TECHNICAL_CAPABILITY_IMPLEMENTED',
        evidenceSummary: 'Gs1Validator & Gs1DataMatrixParser support GTIN-14, serials, and expiry.',
      },
    ],
    disclaimer: 'Aserona provides technical capabilities and verifiable records for healthcare supply chain interoperability.',
  }),
  getPart11Assessment: vi.fn().mockResolvedValue({
    frameworkName: 'FDA 21 CFR Part 11',
    jurisdiction: 'United States (FDA)',
    evaluationTimestampUtc: new Date().toISOString(),
    capabilitiesAssessedCount: 5,
    capabilitiesMetCount: 5,
    technicalReadinessPercentage: 100,
    detailedAssessments: [],
    disclaimer: 'Technical capability assessment only.',
  }),
  getEpcisEvents: vi.fn().mockResolvedValue([]),
  getEdiPartners: vi.fn().mockResolvedValue([]),
  getEdiTransactions: vi.fn().mockResolvedValue([]),
  verifyAuditIntegrity: vi.fn().mockResolvedValue({
    isValid: true,
    totalRecordsChecked: 10,
    lastSequenceNumber: 10,
    expectedMerkleRoot: '0123456789abcdef',
    verificationTimestampUtc: new Date().toISOString(),
  }),
}));

describe('InteroperabilityConsolePage', () => {
  it('renders standard badges, statutory disclaimer and readiness reports', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <InteroperabilityConsolePage />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/Healthcare Supply-Chain Compliance & Interoperability/i)).toBeInTheDocument();
    expect(screen.getByText('Phase 09 Enterprise')).toBeInTheDocument();
    expect(screen.getByText(/GS1 \/ SGTIN-96/i)).toBeInTheDocument();
    expect(screen.getAllByText(/EPCIS 2.0/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Regulatory Scope & Non-Clinical Invariant/i)).toBeInTheDocument();
    expect(await screen.findByText('US DSCSA Technical Readiness')).toBeInTheDocument();
    expect(await screen.findByText('FDA 21 CFR Part 11 Readiness')).toBeInTheDocument();
  });
});
