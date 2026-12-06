import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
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
  getFhirMedicationRequests: vi.fn().mockResolvedValue({
    resourceType: 'Bundle',
    type: 'searchset',
    total: 1,
    entry: [
      {
        fullUrl: 'https://aserona.health/fhir/r4/MedicationRequest/medreq-1',
        resource: {
          id: 'medreq-1',
          resourceType: 'MedicationRequest',
          status: 'active',
          intent: 'order',
          authoredOn: new Date().toISOString(),
          medicationCodeableConcept: {
            text: 'Ceftriaxone 1g',
            coding: [{ system: 'https://aserona.health/catalog', code: 'CEFT-1G', display: 'Ceftriaxone 1g' }],
          },
          encounter: { reference: 'Location/fac-1', display: 'Central Pharmacy' },
          dispenseRequest: { quantity: { value: 100, unit: 'Vial' } },
        },
      },
    ],
  }),
  getFhirSupplyRequests: vi.fn().mockResolvedValue({
    resourceType: 'Bundle',
    type: 'searchset',
    total: 0,
    entry: [],
  }),
  getTelemetryMetricsJson: vi.fn().mockResolvedValue({
    timestamp: new Date().toISOString(),
    service: 'Aserona.EnterpriseCore',
    runtime: {
      uptimeSeconds: 3600,
      uptimeFormatted: '00.01:00:00',
      workingSetMegabytes: 128.5,
      managedHeapMegabytes: 42.1,
      gcCollections: { generation0: 10, generation1: 2, generation2: 0 },
    },
    database: { connected: true, provider: 'PostgreSQL / EF Core 8' },
    operations: { activeWorkflows: 3, pendingReplenishments: 5, quarantinedBatches: 1, openAlerts: 2 },
  }),
  packageOutboundAs2: vi.fn().mockResolvedValue({
    messageId: '<outbound-123@aserona.health>',
    as2From: 'ASERONAHUB',
    as2To: 'MCKESSON',
    contentType: 'application/pkcs7-mime; smime-type=enveloped-data',
    micSha256: '9b4e5a2f8c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f',
    envelopeHeaders: 'AS2-Version: 1.2\r\nMessage-ID: <outbound-123@aserona.health>',
    payload: 'ENCRYPTED_PAYLOAD',
  }),
  receiveInboundAs2: vi.fn().mockResolvedValue({
    success: true,
    messageId: '<inbound-test-999@mckesson.com>',
    as2From: 'MCKESSON',
    as2To: 'ASERONAHUB',
    micHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e',
    mdnDisposition: 'automatic-action/MDN-sent-automatically; processed',
    mdnRaw: 'Reporting-UA: Aserona-AS2-Gateway\nDisposition: automatic-action/MDN-sent-automatically; processed\nReceived-Content-MIC: a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e, sha256',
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

  it('switches to HL7 FHIR R4 tab and renders telemetry and medication request data', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <InteroperabilityConsolePage />
      </QueryClientProvider>
    );

    expect(await screen.findByText(/Healthcare Supply-Chain Compliance & Interoperability/i)).toBeInTheDocument();

    const fhirTabButton = await screen.findByRole('tab', { name: /HL7 FHIR R4 & Telemetry/i });
    fireEvent.click(fhirTabButton);

    expect(await screen.findByText(/HL7 FHIR Release 4 Medication & Supply Interoperability/i, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(await screen.findByText('API Uptime', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('PostgreSQL Status')).toBeInTheDocument();
    expect(await screen.findByText('Ceftriaxone 1g', {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('switches to EDI tab and exercises RFC 4130 AS2 transport adapter with synchronous MDN', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <InteroperabilityConsolePage />
      </QueryClientProvider>
    );

    const ediTabButton = await screen.findByRole('tab', { name: /EDI Gateway & Partners/i });
    fireEvent.click(ediTabButton);

    expect(await screen.findByText(/RFC 4130 AS2 Secure Transport Adapter/i)).toBeInTheDocument();
    expect(screen.getByText(/AS2 Endpoint Active: \/api\/edi\/as2\/receive/i)).toBeInTheDocument();
    expect(screen.getByText(/EDI Trading Partner Directory/i)).toBeInTheDocument();

    const transmitButton = screen.getByRole('button', { name: /Transmit AS2 & Verify MDN/i });
    fireEvent.click(transmitButton);

    expect(await screen.findByText(/Synchronous MDN Receipt Verified [—·] SHA-256 MIC Matches/i)).toBeInTheDocument();
    expect(screen.getByText(/STATUS 200 OK/i)).toBeInTheDocument();
    expect(screen.getByText(/Received-Content-MIC \(SHA-256\)/i)).toBeInTheDocument();
  });
});
