import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EnterpriseRoiReportModal } from './EnterpriseRoiReportModal';

vi.mock('@/services/subscriptionApi', () => ({
  subscriptionApi: {
    getEnterpriseRoiReport: vi.fn().mockResolvedValue({
      totalAnnualSavingsUsd: 594450,
      annualSoftwareCostUsd: 9588,
      netAnnualBenefitUsd: 584862,
      returnOnInvestmentMultiple: 61.0,
      paybackPeriodDays: 6,
      valueDrivers: [
        {
          driverName: 'Pharmaceutical Expiry Scrappage Reduction',
          estimatedAnnualSavingsUsd: 340200,
          basisDescription: '45% reduction in expired biologic waste achieved via automated FEFO inventory cycling.',
          metricIndicator: '45% Waste Reduction',
        },
        {
          driverName: 'Emergency Courier Freight Avoidance',
          estimatedAnnualSavingsUsd: 74250,
          basisDescription: 'Consolidated inter-facility transfers avoided high-priority hot-shot commercial courier expenses.',
          metricIndicator: '55% Courier Avoidance',
        },
        {
          driverName: 'Clinical & Warehouse Labor Efficiency',
          estimatedAnnualSavingsUsd: 65000,
          basisDescription: '40% reduction in manual cycle count and stock reconciliation time via 2D DataMatrix scanning.',
          metricIndicator: '40% Labor Recovered',
        },
        {
          driverName: 'Cold-Chain Biologic Spoilage Mitigation',
          estimatedAnnualSavingsUsd: 180000,
          basisDescription: 'Predictive thermal drift alerting prevented critical temperature excursions in vaccine and insulin storage.',
          metricIndicator: 'Zero Spoilage Incidents',
        },
      ],
      totalTransfersCompleted: 142,
      excursionsMitigatedCount: 18,
      wasteReductionPercentage: 45.0,
    }),
  },
}));

describe('EnterpriseRoiReportModal Component', () => {
  it('renders modal with executive metrics, value drivers, and ROI figures', async () => {
    const handleClose = vi.fn();

    render(
      <EnterpriseRoiReportModal
        isOpen={true}
        onClose={handleClose}
        organizationName="St. Jude Regional Health"
      />
    );

    expect(screen.getByText('Enterprise ROI & Value Realization Report')).toBeInTheDocument();
    expect(screen.getByText(/St. Jude Regional Health/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('$594,450')).toBeInTheDocument();
      expect(screen.getByText('61x')).toBeInTheDocument();
      expect(screen.getByText('Pharmaceutical Expiry Scrappage Reduction')).toBeInTheDocument();
      expect(screen.getByText('Cold-Chain Biologic Spoilage Mitigation')).toBeInTheDocument();
    });

    // Close button works
    const closeBtn = screen.getByRole('button', { name: /Close Report/i });
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalled();
  });
});
