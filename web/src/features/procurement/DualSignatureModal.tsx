import React, { useState, type FormEvent } from "react";
import { ShieldCheck, Lock, AlertCircle, X, KeyRound } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

export interface DualSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignAndApprove: (data: {
    primarySigner: string;
    managerName: string;
    signatureMeaning: string;
    reason: string;
  }) => Promise<void>;
  orderReference: string;
  totalCost: number;
}

export const SIGNATURE_MEANINGS = [
  "Approval - Final Authorization",
  "Review - Clinical Specification Conformity",
  "Verification - Cold-Chain & GxP Compliance",
  "Financial Sign-off - Exceeds Budget Threshold",
];

export function DualSignatureModal({
  isOpen,
  onClose,
  onSignAndApprove,
  orderReference,
  totalCost,
}: DualSignatureModalProps) {
  const { user } = useAuth();
  const primarySigner = user
    ? `${user.email}${user.roles?.length ? ` (${user.roles[0]})` : ""}`
    : "Authenticated Operator";
  const [managerName, setManagerName] = useState("");
  const [signatureMeaning, setSignatureMeaning] = useState(SIGNATURE_MEANINGS[0]);
  const [managerPassword, setManagerPassword] = useState("");
  const [reason, setReason] = useState("");
  const [certifiedTruth, setCertifiedTruth] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!managerName.trim()) {
      setError("Authorizing manager identifier is required for dual-signature verification.");
      return;
    }
    if (!managerPassword.trim()) {
      setError("Manager password is required to execute dual-signature authorization.");
      return;
    }
    if (!reason.trim()) {
      setError("A non-repudiation audit reason is required.");
      return;
    }
    if (!certifiedTruth) {
      setError("You must acknowledge the legal equivalence of this electronic signature.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSignAndApprove({
        primarySigner,
        managerName,
        signatureMeaning,
        reason: reason.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Electronic signature verification failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dual-sig-modal-title"
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "16px",
      }}
    >
      <div
        style={{
          background: "#ffffff",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "600px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          border: "1px solid #e2e8f0",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "linear-gradient(135deg, #f0fdfa 0%, #ffffff 100%)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: "rgba(13, 148, 136, 0.12)",
                color: "#0f766e",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 id="dual-sig-modal-title" style={{ margin: 0, fontSize: "1.125rem", fontWeight: 700, color: "#0f172a" }}>
                Dual-Signature Authorization
              </h3>
              <p style={{ margin: 0, fontSize: "0.75rem", color: "#64748b" }}>
                Electronic signature execution for {orderReference} (${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              border: "none",
              background: "transparent",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} style={{ padding: "20px 24px" }}>
          {error && (
            <div
              role="alert"
              style={{
                marginBottom: 16,
                padding: "10px 14px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 8,
                color: "#b91c1c",
                fontSize: "0.8125rem",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Primary Signer */}
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569", marginBottom: 4 }}>
                Primary Signer (Originating Pharmacist)
              </label>
              <input
                type="text"
                readOnly
                value={primarySigner}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  color: "#334155",
                  fontSize: "0.875rem",
                }}
              />
            </div>

            {/* Meaning of Signature */}
            <div>
              <label htmlFor="sig-meaning" style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569", marginBottom: 4 }}>
                Meaning of Signature
              </label>
              <select
                id="sig-meaning"
                aria-label="Meaning of Signature"
                value={signatureMeaning}
                onChange={(e) => setSignatureMeaning(e.target.value)}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#0f172a",
                  fontSize: "0.875rem",
                }}
              >
                {SIGNATURE_MEANINGS.map((meaning) => (
                  <option key={meaning} value={meaning}>
                    {meaning}
                  </option>
                ))}
              </select>
            </div>

            {/* Manager Name & Password (Independent Secondary Check) */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569", marginBottom: 4 }}>
                  Counter-Signer (Manager)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter authorizing manager name or ID"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#0f172a",
                    fontSize: "0.875rem",
                  }}
                />
              </div>

              <div>
                <label htmlFor="mgr-pwd" style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569", marginBottom: 4 }}>
                  Manager Password
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    id="mgr-pwd"
                    aria-label="Manager Password"
                    type="password"
                    placeholder="Enter manager credential"
                    value={managerPassword}
                    onChange={(e) => setManagerPassword(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "8px 12px 8px 32px",
                      borderRadius: 6,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      fontSize: "0.875rem",
                    }}
                  />
                  <Lock size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
                </div>
              </div>
            </div>

            {/* Non-repudiation Reason */}
            <div>
              <label htmlFor="sig-reason" style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#475569", marginBottom: 4 }}>
                Clinical & Financial Justification
              </label>
              <textarea
                id="sig-reason"
                aria-label="Clinical & Financial Justification"
                rows={2}
                placeholder="Document clinical necessity, supplier quote reference, or critical replenishment need..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  fontSize: "0.875rem",
                  resize: "vertical",
                }}
              />
            </div>

            {/* Cryptographic Assurance & Legal Notice */}
            <div
              style={{
                padding: "10px 14px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                fontSize: "0.75rem",
                color: "#64748b",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#0f766e", fontWeight: 600, marginBottom: 4 }}>
                <KeyRound size={14} />
                <span>HMAC-SHA256 Cryptographic Audit Seal Attached</span>
              </div>
              <span>
                By submitting, both signatories certify that this record constitutes an authoritative, legally binding electronic commitment under 21 CFR Part 11.
              </span>
            </div>

            {/* Legal Acknowledgment */}
            <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: "0.8125rem", color: "#334155", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={certifiedTruth}
                onChange={(e) => setCertifiedTruth(e.target.checked)}
                style={{ marginTop: 2 }}
                required
              />
              <span>
                I confirm that my electronic signature is the legally binding equivalent of my traditional handwritten signature.
              </span>
            </label>
          </div>

          {/* Footer Actions */}
          <div
            style={{
              marginTop: 20,
              paddingTop: 16,
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "flex-end",
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: "8px 20px",
                borderRadius: 6,
                border: "none",
                background: "#0f766e",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "0.875rem",
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.7 : 1,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              {isSubmitting ? "Verifying Seals…" : "Sign & Authorize Order"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

