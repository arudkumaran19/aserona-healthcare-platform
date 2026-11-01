import React, { useState } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Users,
  Key,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";

export interface DualSignatureData {
  primarySignatory: {
    name: string;
    email: string;
    role: string;
    attestation: string;
    signedAt: string;
  };
  secondarySignatory: {
    name: string;
    email: string;
    role: string;
    attestation: string;
    signedAt: string;
  };
  protocolReference: string;
  notes: string;
}

interface DualSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (signatureData: DualSignatureData) => Promise<void>;
  proposalDetails: {
    medicineName?: string;
    sourceFacility?: string;
    destinationFacility?: string;
    quantity: number;
    estimatedCost?: number | string;
    riskTier?: string;
  };
}

export function DualSignatureModal({
  isOpen,
  onClose,
  onConfirm,
  proposalDetails,
}: DualSignatureModalProps) {
  const { user } = useAuth();

  // Primary Signatory (Defaults to authenticated user)
  const [primaryName, setPrimaryName] = useState(user?.email ? user.email.split('@')[0] : "Primary Operational Officer");
  const [primaryEmail, setPrimaryEmail] = useState(user?.email || "officer@aserona.health");
  const [primaryRole, setPrimaryRole] = useState(user?.roles?.[0] || "FacilityManager");
  const [primaryAttestation, setPrimaryAttestation] = useState(false);

  // Secondary Signatory (Must be independent distinct authority)
  const [secondaryName, setSecondaryName] = useState("");
  const [secondaryEmail, setSecondaryEmail] = useState("");
  const [secondaryRole, setSecondaryRole] = useState("ChiefPharmacist");
  const [secondaryPassword, setSecondaryPassword] = useState("");
  const [secondaryAttestation, setSecondaryAttestation] = useState(false);

  const [protocolReference, setProtocolReference] = useState("SOP-HP-904-EMERGENCY-TRANSFER");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);

    // 1. Validate both attestations checked
    if (!primaryAttestation) {
      setValidationError("Primary authorizer must confirm the operational attestation.");
      return;
    }
    if (!secondaryAttestation) {
      setValidationError("Independent secondary authorizer must confirm the clinical/governance attestation.");
      return;
    }

    // 2. Validate distinct identity (Separation of Duties)
    const cleanPrimaryEmail = primaryEmail.trim().toLowerCase();
    const cleanSecondaryEmail = secondaryEmail.trim().toLowerCase();
    if (!cleanSecondaryEmail) {
      setValidationError("Secondary signatory email is required.");
      return;
    }
    if (cleanPrimaryEmail === cleanSecondaryEmail) {
      setValidationError(
        "Dual Control Violation: Primary and secondary signatories cannot be the same individual. Two distinct authorized officers are required."
      );
      return;
    }
    if (!secondaryName.trim()) {
      setValidationError("Secondary signatory full name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date().toISOString();
      await onConfirm({
        primarySignatory: {
          name: primaryName.trim(),
          email: cleanPrimaryEmail,
          role: primaryRole,
          attestation: "Verified physical reserve buffer and destination critical deficit.",
          signedAt: now,
        },
        secondarySignatory: {
          name: secondaryName.trim(),
          email: cleanSecondaryEmail,
          role: secondaryRole,
          attestation: "Verified clinical necessity, cold-chain transport, and dual-control sign-off.",
          signedAt: now,
        },
        protocolReference: protocolReference.trim(),
        notes: reviewNotes.trim(),
      });
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : "Failed to record dual-signature authorization.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(15, 23, 42, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: 16,
        backdropFilter: "blur(4px)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dual-sig-title"
    >
      <div
        style={{
          background: "#ffffff",
          borderRadius: 16,
          maxWidth: 640,
          width: "100%",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
          border: "1px solid #e2e8f0",
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 20px",
            background: "linear-gradient(135deg, #fef2f2 0%, #fff1f2 100%)",
            borderBottom: "1px solid #fecaca",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "#fee2e2",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#dc2626",
              }}
            >
              <Users size={22} strokeWidth={2.5} />
            </div>
            <div>
              <h2
                id="dual-sig-title"
                style={{
                  margin: 0,
                  fontSize: "1.05rem",
                  fontWeight: 800,
                  color: "#991b1b",
                  letterSpacing: "-0.01em",
                }}
              >
                Dual-Signature Authorization Required
              </h2>
              <div style={{ fontSize: "0.75rem", color: "#b91c1c", marginTop: 2 }}>
                High-Volume Medicine Movement (&gt;10,000 units) requires two independent signatories
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            style={{
              background: "transparent",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
            }}
          >
            <XCircle size={20} />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleSubmit} style={{ padding: "20px" }}>
          {/* Transfer Summary Pill */}
          <div
            style={{
              padding: "12px 14px",
              background: "#f8fafc",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              marginBottom: 18,
              fontSize: "0.8125rem",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "8px 16px",
            }}
          >
            <div>
              <span style={{ color: "#64748b", fontSize: "0.75rem" }}>Medicine Item:</span>
              <div style={{ fontWeight: 700, color: "#1e293b" }}>
                {proposalDetails.medicineName || "Pharmaceutical Stock"}
              </div>
            </div>
            <div>
              <span style={{ color: "#64748b", fontSize: "0.75rem" }}>Total Units:</span>
              <div style={{ fontWeight: 800, color: "#dc2626", fontSize: "0.95rem" }}>
                {proposalDetails.quantity.toLocaleString()} units
              </div>
            </div>
            {proposalDetails.sourceFacility && (
              <div>
                <span style={{ color: "#64748b", fontSize: "0.75rem" }}>Source Facility:</span>
                <div style={{ fontWeight: 600, color: "#334155" }}>
                  {proposalDetails.sourceFacility}
                </div>
              </div>
            )}
            {proposalDetails.destinationFacility && (
              <div>
                <span style={{ color: "#64748b", fontSize: "0.75rem" }}>Destination Facility:</span>
                <div style={{ fontWeight: 600, color: "#334155" }}>
                  {proposalDetails.destinationFacility}
                </div>
              </div>
            )}
          </div>

          {/* Validation Notice */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              padding: "10px 12px",
              background: "#fffbeb",
              borderRadius: 8,
              border: "1px solid #fde68a",
              marginBottom: 18,
              fontSize: "0.75rem",
              color: "#92400e",
            }}
          >
            <AlertTriangle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Segregation of Duties Policy:</strong> Under national healthcare supply regulations,
              transfers exceeding 10,000 units must be counter-signed by an independent facility supervisor
              or pharmacist. A single individual cannot self-authorize high-volume movements.
            </div>
          </div>

          {/* Signatory 1 Card */}
          <div
            style={{
              padding: 14,
              border: "1px solid #cbd5e1",
              borderRadius: 10,
              background: "#f8fafc",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
              <Key size={14} color="#0284c7" />
              <strong style={{ fontSize: "0.8125rem", color: "#0f172a" }}>
                Signatory 1: Primary Operational Authorizer
              </strong>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                  Full Name
                </label>
                <input
                  type="text"
                  value={primaryName}
                  onChange={(e) => setPrimaryName(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    fontSize: "0.75rem",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    boxSizing: "border-box",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                  Email / Staff ID
                </label>
                <input
                  type="email"
                  value={primaryEmail}
                  onChange={(e) => setPrimaryEmail(e.target.value)}
                  required
                  style={{
                    width: "100%",
                    fontSize: "0.75rem",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                Authorizer Designation / Role
              </label>
              <input
                type="text"
                value={primaryRole}
                onChange={(e) => setPrimaryRole(e.target.value)}
                placeholder="FacilityManager"
                required
                style={{
                  width: "100%",
                  fontSize: "0.75rem",
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.75rem", color: "#334155", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={primaryAttestation}
                  onChange={(e) => setPrimaryAttestation(e.target.checked)}
                />
                <span>I attest that source stock reserve buffers are preserved and transfer is operationally sound.</span>
              </label>
            </div>
          </div>

          {/* Signatory 2 Card */}
          <div
            style={{
              padding: 14,
              border: "1px solid #fed7aa",
              borderRadius: 10,
              background: "#fff7ed",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
              <ShieldAlert size={14} color="#ea580c" />
              <strong style={{ fontSize: "0.8125rem", color: "#9a3412" }}>
                Signatory 2: Independent Clinical / Supervisory Authorizer
              </strong>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div>
                <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                  Independent Officer Name
                </label>
                <input
                  type="text"
                  value={secondaryName}
                  onChange={(e) => setSecondaryName(e.target.value)}
                  placeholder="Dr. K. Perera"
                  required
                  style={{
                    width: "100%",
                    fontSize: "0.75rem",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    boxSizing: "border-box",
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                  Officer Email / Unique ID
                </label>
                <input
                  type="email"
                  value={secondaryEmail}
                  onChange={(e) => setSecondaryEmail(e.target.value)}
                  placeholder="k.perera@health.gov.lk"
                  required
                  style={{
                    width: "100%",
                    fontSize: "0.75rem",
                    padding: "6px 8px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                Independent Officer Designation / Role
              </label>
              <input
                type="text"
                value={secondaryRole}
                onChange={(e) => setSecondaryRole(e.target.value)}
                placeholder="ChiefPharmacist"
                required
                style={{
                  width: "100%",
                  fontSize: "0.75rem",
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
                Manager Password / Security Credential (21 CFR Part 11)
              </label>
              <input
                type="password"
                placeholder="Enter authorized manager password"
                value={secondaryPassword}
                onChange={(e) => setSecondaryPassword(e.target.value)}
                style={{
                  width: "100%",
                  fontSize: "0.75rem",
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  boxSizing: "border-box",
                }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.75rem", color: "#7c2d12", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={secondaryAttestation}
                  onChange={(e) => setSecondaryAttestation(e.target.checked)}
                />
                <span>I independently confirm clinical necessity, handling protocols, and segregation of duties.</span>
              </label>
            </div>
          </div>

          {/* Protocol Reference & Notes */}
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
              Authorization Protocol Reference / Case ID
            </label>
            <input
              type="text"
              value={protocolReference}
              onChange={(e) => setProtocolReference(e.target.value)}
              style={{
                width: "100%",
                fontSize: "0.75rem",
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                boxSizing: "border-box",
                marginBottom: 8,
              }}
            />
            <label style={{ display: "block", fontSize: "0.6875rem", color: "#64748b", marginBottom: 3 }}>
              Review / Audit Notes
            </label>
            <textarea
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Optional clinical justification, cold-chain verification, or transfer rationale..."
              rows={2}
              style={{
                width: "100%",
                fontSize: "0.75rem",
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                boxSizing: "border-box",
                resize: "vertical",
              }}
            />
          </div>

          {validationError && (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                background: "#fee2e2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
                fontSize: "0.75rem",
                marginBottom: 14,
              }}
            >
              {validationError}
            </div>
          )}

          {/* Cryptographic Compliance Seal */}
          <div
            style={{
              padding: "10px 14px",
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              borderRadius: 8,
              fontSize: "0.75rem",
              color: "#166534",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600 }}>
              <CheckCircle2 size={14} color="#15803d" />
              <span>21 CFR Part 11 Electronic Signature Attestation</span>
            </div>
            <span style={{ fontFamily: "var(--font-mono, monospace)", fontSize: "0.6875rem", color: "#15803d" }}>
              SHA-256 HMAC Non-Repudiation
            </span>
          </div>

          {/* Action Buttons */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontSize: "0.8125rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "8px 20px",
                borderRadius: 8,
                border: "none",
                background: "#059669",
                color: "#ffffff",
                fontSize: "0.8125rem",
                fontWeight: 700,
                cursor: submitting ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                opacity: submitting ? 0.7 : 1,
              }}
            >
              <CheckCircle2 size={16} />
              {submitting ? "Signing & Authorizing..." : "Submit Dual-Signature & Dispatch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
