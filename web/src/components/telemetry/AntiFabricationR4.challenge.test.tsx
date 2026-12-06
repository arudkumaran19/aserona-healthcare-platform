/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';

import { ArrheniusStabilityGauge } from './ArrheniusStabilityGauge';
import { RecallContainmentRadar } from './RecallContainmentRadar';
import { FormularyLogisticsMatrix } from './FormularyLogisticsMatrix';
import { EcoLogisticsPanel } from './EcoLogisticsPanel';
import { SupplierRiskPanel } from './SupplierRiskPanel';

describe('Adversarial Challenge: Anti-Fabrication Guardrails (R4)', () => {
  // ==========================================================================
  // 1. ArrheniusStabilityGauge Challenge
  // ==========================================================================
  describe('ArrheniusStabilityGauge Guardrails', () => {
    it('CANNOT be coerced into displaying fabricated potency percentages or generic green SAFE badge when unvalidated', () => {
      // Hostile attempt: pass remainingStabilityPct: 98, recommendedAction: "ACCEPT", but no evidence
      render(
        <ArrheniusStabilityGauge
          batchNumber="BATCH-ADVERSARIAL-01"
          medicineName="Therapeutic Biologic"
          remainingStabilityPct={98}
          projectedRemainingShelfDays={365}
          recommendedAction="ACCEPT"
          stabilityEvidence={undefined}
        />
      );

      // Verify no fabricated "Viable Potency" text or arbitrary 98% potency exists
      expect(screen.queryByText(/Viable Potency/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/98%/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/365 days/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/^SAFE$/i)).not.toBeInTheDocument();

      // Verify anti-fabrication guardrail message is explicitly shown
      expect(screen.getByText('NO_VALIDATED_EVIDENCE')).toBeInTheDocument();
      const guardrailNotice = screen.getByText(/Anti-Fabrication Guardrail:/i).closest('div');
      expect(guardrailNotice).toHaveTextContent(
        /No manufacturer-validated stability study is attached to this lot/i
      );
      expect(guardrailNotice).toHaveTextContent(
        /Potency percentages and remaining shelf life cannot be mathematically inferred without validated degradation curves/i
      );
    });

    it('suspends MKT kinetics and forces quarantine on sub-zero freeze excursion even if recommendedAction is ACCEPT', () => {
      // Hostile attempt: claim ACCEPT despite a -1.5°C freeze excursion
      render(
        <ArrheniusStabilityGauge
          batchNumber="BATCH-FREEZE-01"
          medicineName="Freeze-Sensitive Vaccine"
          observations={[
            { timestampUtc: '2026-11-03T01:00:00Z', recordedTemperature: 4.0 },
            { timestampUtc: '2026-11-03T02:00:00Z', recordedTemperature: -1.5 }, // FREEZE
            { timestampUtc: '2026-11-03T03:00:00Z', recordedTemperature: 4.0 },
          ]}
          recommendedAction="ACCEPT"
        />
      );

      // MKT must be suspended / INVALID
      expect(screen.getByText('INVALID')).toBeInTheDocument();
      expect(screen.getByText(/Critical Guardrail: MKT Kinetics Suspended \(Sub-Zero Freeze Invalidation\)/i)).toBeInTheDocument();

      // Effective disposition must be MANDATORY QUARANTINE, overriding the hostile ACCEPT
      expect(screen.getByText('MANDATORY QUARANTINE')).toBeInTheDocument();
      expect(screen.queryByText(/^ACCEPT$/i)).not.toBeInTheDocument();
    });
  });

  // ==========================================================================
  // 2. RecallContainmentRadar Challenge
  // ==========================================================================
  describe('RecallContainmentRadar Guardrails', () => {
    it('CANNOT render VERIFIED lock badge when isContainmentComplete is false despite presence of HMAC signature props', () => {
      // Hostile attempt: provide HMAC signatures while containment is incomplete
      render(
        <RecallContainmentRadar
          recallId="REC-ADV-01"
          batchNumber="LOT-CONTAMINATED-99"
          containmentStatus="Initiated"
          isContainmentComplete={false}
          dualSignatureHmac="HMAC-SHA256:FAKE-SIGNATURE-INJECTION"
          pharmacistSignOff={{
            signedBy: 'Adversary Admin',
            role: 'Attacker',
            timestamp: '2026-11-03T12:00:00Z',
            hmacSignature: 'HMAC-SHA256:FAKE-SIGNATURE-INJECTION',
          }}
          affectedFacilities={[
            { facilityId: 'fac-1', facilityName: 'City Hospital', quantityOnHand: 50 },
          ]}
        />
      );

      // Must NOT show VERIFIED
      expect(screen.queryByText(/^VERIFIED$/)).not.toBeInTheDocument();
      expect(screen.queryByText(/CONFIRMED CONTAINED/i)).not.toBeInTheDocument();

      // Must show pending state and alert
      expect(screen.getByText('PENDING DIGITAL SIGNATURE')).toBeInTheDocument();
      expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
      expect(screen.getByText(/Containment In Progress — Unverified Physical Isolation/i)).toBeInTheDocument();
    });

    it('CANNOT render VERIFIED when recallRecord.isContainmentComplete is false even if status is Contained', () => {
      render(
        <RecallContainmentRadar
          recallRecord={{
            recallRecordId: 'RR-01',
            recallNoticeId: 'NOT-01',
            gtin: '01234567890123',
            batchNumber: 'BATCH-X',
            recallClass: 'CLASS_I',
            reason: 'Glass particulate',
            status: 'PartiallyContained',
            isContainmentComplete: false,
            totalUnitsIdentified: 100,
            totalUnitsQuarantined: 50,
          }}
        />
      );

      expect(screen.queryByText(/^VERIFIED$/)).not.toBeInTheDocument();
      expect(screen.getByText('PENDING DIGITAL SIGNATURE')).toBeInTheDocument();
      expect(screen.getByText('ACTIVE NETWORK EXPOSURE - PENDING QUARANTINE')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // 3. FormularyLogisticsMatrix Challenge
  // ==========================================================================
  describe('FormularyLogisticsMatrix Guardrails', () => {
    it('always renders the prominent clinical non-equivalence disclaimer banner and performs no dosage conversions', () => {
      const mockItems = [
        {
          medicineId: 'med-01',
          medicineCode: 'AMOX-250',
          brandName: 'Amoxil 250mg',
          genericName: 'Amoxicillin',
          atcCode: 'J01CA04',
          strength: '250mg',
          dosageForm: 'Capsule',
          packSize: '100 capsules',
          catalogueSource: 'WHO_NEML' as const,
          isInFormulary: true,
          isControlledSubstance: false,
          requiresRefrigeration: false,
          totalNetworkStock: 500,
          facilityAvailability: [],
          verificationStatus: 'REGULATORY_VERIFIED' as const,
          lastVerifiedAtUtc: '2026-11-03T00:00:00Z',
          verifiedByAuthority: 'NMRA',
        },
        {
          medicineId: 'med-02',
          medicineCode: 'AMOX-500',
          brandName: 'Amoxil 500mg',
          genericName: 'Amoxicillin',
          atcCode: 'J01CA04',
          strength: '500mg',
          dosageForm: 'Capsule',
          packSize: '100 capsules',
          catalogueSource: 'WHO_NEML' as const,
          isInFormulary: true,
          isControlledSubstance: false,
          requiresRefrigeration: false,
          totalNetworkStock: 300,
          facilityAvailability: [],
          verificationStatus: 'REGULATORY_VERIFIED' as const,
          lastVerifiedAtUtc: '2026-11-03T00:00:00Z',
          verifiedByAuthority: 'NMRA',
        },
      ];

      render(
        <FormularyLogisticsMatrix
          items={mockItems}
          authorizedFacilities={[]}
          dataQualityStatus={{
            freshnessTimestampUtc: '2026-11-03T00:00:00Z',
            completenessScorePct: 100,
            validationSource: 'NMRA Master Drug Index',
            unverifiedAttributesCount: 0,
          }}
        />
      );

      // Verify mandatory clinical disclaimer banner is prominent
      expect(
        screen.getByText(/Mandatory Clinical Boundary: ATC \/ Chemical Classification ≠ Therapeutic Equivalence/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/No mathematical dosage conversion or automatic patient-specific substitution is permitted/i)
      ).toBeInTheDocument();

      // Verify no dosage conversion calculations (like "2x equivalent", "conversion factor") are rendered
      expect(screen.queryByText(/conversion factor/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/converted units/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/bioequivalent/i)).not.toBeInTheDocument();
    });
  });

  // ==========================================================================
  // 4. EcoLogisticsPanel Challenge
  // ==========================================================================
  describe('EcoLogisticsPanel Guardrails', () => {
    it('explicitly labels estimates with emission-factor source and never masquerades modelled estimates as raw IoT telemetry', () => {
      render(
        <EcoLogisticsPanel
          route={{
            originFacilityName: 'Central Depot',
            destinationFacilityName: 'Base Hospital Colombo',
            totalDistanceKm: 42.5,
            totalDurationMinutes: 55,
          }}
          vehicleType="REFRIGERATED_LIGHT_VAN"
          payloadUtilizationPct={65}
          estimatedCo2eKg={18.4}
          emissionFactorSource="ISO 14083 / GLEC v3.0"
          isTelemetryVerified={false}
        />
      );

      // Must be explicitly labeled MODELLED ESTIMATE with standard in status badge
      const statusBadge = screen.getByRole('status');
      expect(statusBadge).toHaveTextContent(/MODELLED ESTIMATE \(ISO 14083 \/ GLEC v3\.0\)/i);
      expect(statusBadge).not.toHaveTextContent(/TELEMETRY VERIFIED/i);

      // Guardrail notice must disclose that values are deterministic models, not direct sensor measurements
      const noticeContainer = screen.getByText(/Guardrail Notice:/i).closest('div');
      expect(noticeContainer).toHaveTextContent(
        /Emissions values are deterministic models calculated using ISO 14083 \/ GLEC Framework v3\.0 activity factors/i
      );
      expect(noticeContainer).toHaveTextContent(
        /They are not direct exhaust sensor measurements unless tagged as Telemetry Verified/i
      );
    });
  });

  // ==========================================================================
  // 5. SupplierRiskPanel Challenge
  // ==========================================================================
  describe('SupplierRiskPanel Guardrails', () => {
    it('CANNOT produce fabricated financial/solvency metrics', () => {
      const supplier = {
        supplierId: 'sup-1',
        supplierName: 'Pharma Test Corp',
        statedLeadTimeDays: 10,
        totalOrders: 10,
        completedDeliveries: 10,
        onTimeDeliveries: 9,
        onTimeInFullRatePct: 90,
        averageLeadTimeDays: 10.2,
        leadTimeVarianceDays: 1.2,
        fulfillmentRatePct: 95,
        cancelledOrders: 0,
        riskTier: 'LOW' as const,
        dataQualityCaveats: [],
        calculatedAtUtc: '2026-11-03T00:00:00Z',
      };

      render(
        <SupplierRiskPanel
          supplier={supplier}
          riskIndicators={[]}
        />
      );

      // Verify no financial / solvency metrics exist
      expect(screen.queryByText(/Altman Z/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/EBITDA/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Credit Rating/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Solvency Score/i)).not.toBeInTheDocument();

      // Verify anti-fabrication integrity notice
      expect(
        screen.getByText(/Financial health and solvency metrics are not estimated or fabricated/i)
      ).toBeInTheDocument();
    });

    it('adversarial check: gates risk assessment with INSUFFICIENT_DATA when deliveries < 3 (testing completedDeliveries = 2 and totalOrders = 3)', () => {
      // Coercion scenario: Hostile input with 3 orders and 2 completed deliveries, claiming LOW risk
      const borderlineSupplier = {
        supplierId: 'sup-borderline',
        supplierName: 'Borderline Supplier Inc',
        statedLeadTimeDays: 7,
        totalOrders: 3,
        completedDeliveries: 2, // < 3 deliveries!
        onTimeDeliveries: 2,
        onTimeInFullRatePct: 100,
        averageLeadTimeDays: 7.0,
        leadTimeVarianceDays: 0.1,
        fulfillmentRatePct: 100,
        cancelledOrders: 0,
        riskTier: 'LOW' as const, // Hostile claim of low risk
        dataQualityCaveats: [],
        calculatedAtUtc: '2026-11-03T00:00:00Z',
      };

      render(
        <SupplierRiskPanel
          supplier={borderlineSupplier}
          riskIndicators={[]}
        />
      );

      // REQUIREMENT: "gates risk assessment with INSUFFICIENT_DATA when deliveries < 3"
      expect(screen.getByText('INSUFFICIENT OBSERVATION DATA')).toBeInTheDocument();
      expect(screen.getByText(/Statistical Invariance Guardrail: Sample Size Gated/i)).toBeInTheDocument();
      expect(screen.getByText(/A minimum of 3 completed deliveries is mathematically required for statistical reliability scoring/i)).toBeInTheDocument();
      expect(screen.queryByText('LOW OPERATIONAL RISK')).not.toBeInTheDocument();
    });
  });
});
