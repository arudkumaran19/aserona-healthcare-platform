/** @vitest-environment jsdom */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  SupplierRiskPanel,
  type SupplierPerformanceMetrics,
  type DualSourcingScenario,
  type EvidenceRiskIndicator,
  type SupplierConcentrationInfo,
} from './SupplierRiskPanel';

describe('SupplierRiskPanel', () => {
  const sampleSupplier: SupplierPerformanceMetrics = {
    supplierId: 'sup-state-pharma',
    supplierName: 'State Pharmaceuticals Manufacturing Corp (SPMC)',
    statedLeadTimeDays: 14,
    totalOrders: 18,
    completedDeliveries: 16,
    onTimeDeliveries: 15,
    onTimeInFullRatePct: 93.8,
    averageLeadTimeDays: 14.5,
    leadTimeVarianceDays: 1.85,
    fulfillmentRatePct: 94.4,
    cancelledOrders: 1,
    riskTier: 'LOW',
    dataQualityCaveats: [],
    calculatedAtUtc: '2026-11-03T10:00:00Z',
    history: [
      {
        deliveryId: 'del-001',
        purchaseOrderId: 'PO-2026-8812',
        expectedDateUtc: '2026-10-15T00:00:00Z',
        deliveredDateUtc: '2026-10-15T02:30:00Z',
        leadTimeDays: 14.1,
        isOnTime: true,
        isInFull: true,
        temperatureExcursionDetected: false,
      },
      {
        deliveryId: 'del-002',
        purchaseOrderId: 'PO-2026-8834',
        expectedDateUtc: '2026-10-22T00:00:00Z',
        deliveredDateUtc: '2026-10-24T08:00:00Z',
        leadTimeDays: 16.3,
        isOnTime: false,
        isInFull: false,
        temperatureExcursionDetected: true,
      },
    ],
  };

  const sampleDualSourcing: DualSourcingScenario = {
    planId: 'DSP-AMOX-01',
    medicineName: 'Amoxicillin Trihydrate 500mg',
    totalRequiredQuantity: 10000,
    primarySupplierName: 'State Pharmaceuticals Manufacturing Corp (SPMC)',
    primarySplitPercent: 70,
    primaryAllocatedQuantity: 7000,
    primarySupplierRiskScore: 0.22,
    secondarySupplierName: 'Kelun Lifesciences Lanka',
    secondarySplitPercent: 30,
    secondaryAllocatedQuantity: 3000,
    secondarySupplierRiskScore: 0.35,
    estimatedTotalCost: 14500,
    requiresDualApproval: true,
    riskMitigationRationale: 'Prevents single-point manufacturing stoppage for essential broad-spectrum antibiotic.',
  };

  const sampleConcentration: SupplierConcentrationInfo = {
    categoryName: 'Essential Antibiotics & Anti-Infectives',
    herfindahlIndex: 2850,
    concentrationLevel: 'HIGH',
    marketSharePct: 58.5,
    singleSourceExposureCount: 3,
    isSingleSourceEssential: true,
    activeSuppliersInCategoryCount: 2,
  };

  const sampleIndicators: EvidenceRiskIndicator[] = [
    {
      indicatorKey: 'lead-time-slippage',
      title: 'Persistent 2-Day Lead Time Lag',
      severity: 'MEDIUM',
      metricValue: '+0.5d SLA slippage',
      evidenceSource: 'ASN-DOCK-RECEIPT-PO-8834',
      observedTimestampUtc: '2026-10-24T08:00:00Z',
      impactDescription: 'Delivery delayed beyond 4-hour grace window during monsoon transport corridor.',
    },
  ];

  it('renders empirical operational metrics: OTIF, variance, lead time, and fulfillment', () => {
    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        riskIndicators={sampleIndicators}
      />
    );

    expect(screen.getByText('State Pharmaceuticals Manufacturing Corp (SPMC)')).toBeInTheDocument();
    expect(screen.getByText('LOW OPERATIONAL RISK')).toBeInTheDocument();
    expect(screen.getByText('93.8%')).toBeInTheDocument();
    expect(screen.getByText('1.85')).toBeInTheDocument();
    expect(screen.getByText('14.5')).toBeInTheDocument();
    expect(screen.getByText('94.4%')).toBeInTheDocument();
  });

  it('enforces sample-size gating guardrail (INSUFFICIENT_DATA when deliveries < 3)', () => {
    const limitedSupplier: SupplierPerformanceMetrics = {
      ...sampleSupplier,
      totalOrders: 2,
      completedDeliveries: 1,
      riskTier: 'LOW', // attempt to claim low risk despite inadequate data
    };

    render(
      <SupplierRiskPanel
        supplier={limitedSupplier}
        riskIndicators={[]}
      />
    );

    expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();
    expect(screen.getByText(/Statistical Invariance Guardrail: Sample Size Gated/i)).toBeInTheDocument();
    expect(screen.queryByText('LOW OPERATIONAL RISK')).not.toBeInTheDocument();
  });

  it('enforces sample-size gating when totalOrders is 3 but completedDeliveries is 2', () => {
    const borderlineSupplier: SupplierPerformanceMetrics = {
      ...sampleSupplier,
      totalOrders: 3,
      completedDeliveries: 2,
      riskTier: 'LOW',
    };

    render(
      <SupplierRiskPanel
        supplier={borderlineSupplier}
        riskIndicators={[]}
      />
    );

    expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();
    expect(screen.getByText(/Statistical Invariance Guardrail: Sample Size Gated/i)).toBeInTheDocument();
    expect(screen.getByText(/A minimum of 3 completed deliveries is mathematically required/i)).toBeInTheDocument();
    expect(screen.queryByText('LOW OPERATIONAL RISK')).not.toBeInTheDocument();
  });

  it('permits statistical risk tier evaluation once minimum 3 orders and 3 completed deliveries are met', () => {
    const validSupplier: SupplierPerformanceMetrics = {
      ...sampleSupplier,
      totalOrders: 3,
      completedDeliveries: 3,
      riskTier: 'LOW',
    };

    render(
      <SupplierRiskPanel
        supplier={validSupplier}
        riskIndicators={[]}
      />
    );

    expect(screen.queryByText('INSUFFICIENT OBSERVATION DATA')).not.toBeInTheDocument();
    expect(screen.getByText('LOW OPERATIONAL RISK')).toBeInTheDocument();
  });

  it('renders supplier concentration (HHI) and single-source exposure warnings', () => {
    const handleDualSource = vi.fn();

    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        concentration={sampleConcentration}
        riskIndicators={sampleIndicators}
        onInitiateDualSourcing={handleDualSource}
      />
    );

    expect(screen.getByText(/Category Concentration \(HHI\): Essential Antibiotics/i)).toBeInTheDocument();
    expect(screen.getByText('HHI: 2850 (HIGH)')).toBeInTheDocument();
    expect(screen.getByText('3 essential medicines')).toBeInTheDocument();
    expect(screen.getByText(/Sole authorized supplier for essential pharmaceuticals/i)).toBeInTheDocument();

    const configButton = screen.getByRole('button', { name: /Configure Dual-Sourcing/i });
    fireEvent.click(configButton);
    expect(handleDualSource).toHaveBeenCalledWith('sup-state-pharma');
  });

  it('renders dual-sourcing allocation model with 70/30 split', () => {
    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        dualSourcingPlan={sampleDualSourcing}
        riskIndicators={sampleIndicators}
      />
    );

    expect(screen.getByText(/Dual-Sourcing Allocation Model: Amoxicillin Trihydrate 500mg/i)).toBeInTheDocument();
    expect(screen.getByText('Primary Supplier (70%)')).toBeInTheDocument();
    expect(screen.getByText('Secondary Supplier (30%)')).toBeInTheDocument();
    expect(screen.getByText('Kelun Lifesciences Lanka')).toBeInTheDocument();
    expect(screen.getByText(/Allocation: 7000 units/i)).toBeInTheDocument();
    expect(screen.getByText(/Allocation: 3000 units/i)).toBeInTheDocument();
  });

  it('renders evidence-backed operational risk indicators with citations', () => {
    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        riskIndicators={sampleIndicators}
      />
    );

    expect(screen.getByText('Persistent 2-Day Lead Time Lag')).toBeInTheDocument();
    expect(screen.getByText('[ASN-DOCK-RECEIPT-PO-8834]')).toBeInTheDocument();
    expect(screen.getByText('+0.5d SLA slippage')).toBeInTheDocument();
  });

  it('toggles physical delivery history log', () => {
    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        riskIndicators={sampleIndicators}
      />
    );

    const toggleButton = screen.getByRole('button', { name: /Delivery History Log/i });
    expect(toggleButton).toBeInTheDocument();

    // Table initially hidden
    expect(screen.queryByLabelText('Supplier Delivery History Table')).not.toBeInTheDocument();

    // Open table
    fireEvent.click(toggleButton);
    expect(screen.getByLabelText('Supplier Delivery History Table')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-8812')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-8834')).toBeInTheDocument();
    expect(screen.getByText('EXCURSION')).toBeInTheDocument();
  });

  it('displays supply chain integrity notice (no financial fabrication)', () => {
    render(
      <SupplierRiskPanel
        supplier={sampleSupplier}
        riskIndicators={sampleIndicators}
      />
    );

    expect(
      screen.getByText(/All risk indicators and OTIF calculations are strictly derived from physical order delivery timestamps/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Financial health and solvency metrics are not estimated or fabricated/i)
    ).toBeInTheDocument();
  });
});
