import React, { useState } from "react";
import { ShieldCheck, Award, FileText, CheckCircle2, Lock, ExternalLink } from "lucide-react";
import { GuidedTooltip } from "../ui/GuidedTooltip";

interface Accreditation {
  id: string;
  name: string;
  authority: string;
  code: string;
  description: string;
  details: string;
  badgeLabel: string;
}

const ACCREDITATIONS: Accreditation[] = [
  {
    id: "dscsa",
    name: "Drug Supply Chain Security Act (DSCSA)",
    authority: "United States Food & Drug Administration (US FDA)",
    code: "FDA-DSCSA-2024",
    description: "Unit-level pharmaceutical serialization, interoperable track-and-trace, and authorized trading partner verification.",
    details: "Validates 2D DataMatrix barcodes containing GTIN, Lot Number, Expiration Date, and Serial Number across all inter-facility transit movements.",
    badgeLabel: "Unit-Level Serialized",
  },
  {
    id: "fmd",
    name: "Falsified Medicines Directive (EU FMD)",
    authority: "European Medicines Agency (EMA)",
    code: "Directive 2011/62/EU",
    description: "Mandatory safety features, anti-tampering verification, and point-of-dispense unit decommissioning.",
    details: "Guarantees automated verification against national repositories to eliminate counterfeit, recalled, or diverted pharmaceuticals.",
    badgeLabel: "Point-of-Care Verified",
  },
  {
    id: "who-gdp",
    name: "Good Distribution Practices (WHO GDP)",
    authority: "World Health Organization (WHO)",
    code: "WHO TRS No. 986 Annex 5",
    description: "Cold-chain validation, continuous temperature logging, and ambient storage management.",
    details: "Enforces 2.0°C to 8.0°C continuous Bluetooth GATT telemetry with automated excursion quarantine protocols.",
    badgeLabel: "Cold-Chain Certified",
  },
  {
    id: "gs1-healthcare",
    name: "GS1 Healthcare Standards",
    authority: "GS1 Global Office",
    code: "EPCIS 2.0 / EDI X12",
    description: "Global standards for healthcare identification, capturing, and sharing of product data.",
    details: "Full native compliance with GTIN-14, GLN location keys, SSCC-18 logistics units, and JSON-LD EPCIS event exchange.",
    badgeLabel: "EPCIS 2.0 Native",
  },
  {
    id: "part11",
    name: "21 CFR Part 11 & EU Annex 11",
    authority: "FDA & EudraLex Vol 4",
    code: "Title 21 CFR Part 11",
    description: "Electronic records, cryptographic dual-signatory approvals, and immutable audit logs.",
    details: "Every operational stock mutation, quarantine override, and transfer dispatch requires cryptographic hash signatures.",
    badgeLabel: "Cryptographically Sealed",
  },
];

export function RegulatoryAccreditationPavilion() {
  const [selectedAccreditation, setSelectedAccreditation] = useState<Accreditation | null>(null);

  return (
    <div
      role="region"
      aria-label="International Regulatory Accreditation Pavilion"
      style={{
        padding: "48px 0",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: "36px" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px 12px",
            borderRadius: "20px",
            background: "var(--color-primary-50, #f0fdfa)",
            border: "1px solid var(--color-primary-200, #99f6e4)",
            color: "var(--color-primary-700, #0f766e)",
            fontSize: "0.75rem",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: "12px",
          }}
        >
          <Award size={14} />
          Global Regulatory Trust Framework
        </div>

        <h3
          style={{
            margin: "0 0 10px 0",
            fontSize: "1.75rem",
            fontWeight: 700,
            color: "var(--color-slate-900, #0f172a)",
            letterSpacing: "-0.02em",
          }}
        >
          Engineered to International Clinical & Compliance Standards
        </h3>

        <p
          style={{
            margin: "0 auto",
            fontSize: "0.9375rem",
            color: "var(--color-slate-600, #475569)",
            maxWidth: "680px",
            lineHeight: 1.6,
          }}
        >
          Aserona provides hospital networks and pharmaceutical authorities with audit-ready verification
          meeting the world's most stringent healthcare distribution directives.
        </p>
      </div>

      {/* Accreditation Cards Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "20px",
        }}
      >
        {ACCREDITATIONS.map((acc) => (
          <div
            key={acc.id}
            style={{
              background: "#ffffff",
              border: "1px solid var(--border-default, #e2e8f0)",
              borderRadius: "12px",
              padding: "24px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 6px -2px rgba(15, 23, 42, 0.02)",
              transition: "transform 150ms ease, box-shadow 150ms ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow =
                "0 8px 20px -4px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow =
                "0 1px 3px rgba(15, 23, 42, 0.04), 0 4px 6px -2px rgba(15, 23, 42, 0.02)";
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "14px",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "3px 8px",
                    borderRadius: "6px",
                    background: "var(--color-slate-100, #f1f5f9)",
                    border: "1px solid var(--border-default, #e2e8f0)",
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    color: "var(--color-slate-700, #334155)",
                  }}
                >
                  <Lock size={11} />
                  {acc.code}
                </span>

                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "3px 8px",
                    borderRadius: "6px",
                    background: "var(--status-optimal-bg, #ecfdf5)",
                    border: "1px solid var(--status-optimal-border, #a7f3d0)",
                    fontSize: "0.6875rem",
                    fontWeight: 600,
                    color: "var(--status-optimal-text, #059669)",
                  }}
                >
                  <CheckCircle2 size={11} />
                  {acc.badgeLabel}
                </span>
              </div>

              <h4
                style={{
                  margin: "0 0 6px 0",
                  fontSize: "1rem",
                  fontWeight: 600,
                  color: "var(--color-slate-900, #0f172a)",
                  lineHeight: 1.35,
                }}
              >
                {acc.name}
              </h4>

              <div
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  color: "var(--brand, #0f766e)",
                  marginBottom: "12px",
                }}
              >
                {acc.authority}
              </div>

              <p
                style={{
                  margin: "0 0 14px 0",
                  fontSize: "0.8125rem",
                  color: "var(--color-slate-600, #475569)",
                  lineHeight: 1.5,
                }}
              >
                {acc.description}
              </p>
            </div>

            <div
              style={{
                paddingTop: "14px",
                borderTop: "1px solid var(--border-subtle, #f1f5f9)",
                fontSize: "0.75rem",
                color: "var(--color-slate-500, #64748b)",
                lineHeight: 1.45,
              }}
            >
              <GuidedTooltip
                title={acc.name}
                content={acc.details}
                placement="top"
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    color: "var(--brand, #0f766e)",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Inspect Verification Architecture
                  <ExternalLink size={12} />
                </span>
              </GuidedTooltip>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

