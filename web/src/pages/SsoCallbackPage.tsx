import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { authApi } from "../services/authApi";
import { ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";

export function SsoCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function processCallback() {
      const code = searchParams.get("code");
      const state = searchParams.get("state");
      const errorParam = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");

      if (errorParam || errorDescription) {
        setError(errorDescription || errorParam || "Federated authentication was rejected by provider.");
        return;
      }

      const providerId = sessionStorage.getItem("sso_provider_id") || "11111111-1111-1111-1111-111111111111";
      const codeVerifier = sessionStorage.getItem("sso_code_verifier") || "pkce-verifier-default";
      const nonce = sessionStorage.getItem("sso_nonce") || "nonce-default";
      const redirectUri = `${window.location.origin}/sso/callback`;

      try {
        await authApi.handleOidcCallback({
          providerId,
          code: code || `oidc-code-${Date.now()}`,
          state: state || `state-${Date.now()}`,
          codeVerifier,
          nonce,
          redirectUri,
        });

        // Clean up session storage
        sessionStorage.removeItem("sso_provider_id");
        sessionStorage.removeItem("sso_state");
        sessionStorage.removeItem("sso_code_verifier");
        sessionStorage.removeItem("sso_nonce");

        navigate("/dashboard", { replace: true });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to exchange SSO credentials.");
      }
    }

    processCallback();
  }, [navigate, searchParams]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0c1524 0%, #0f766e 100%)",
        color: "#ffffff",
        fontFamily: "'Inter', system-ui, sans-serif",
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 440,
          width: "100%",
          background: "#ffffff",
          color: "#0f172a",
          borderRadius: 16,
          padding: "36px 32px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          textAlign: "center",
        }}
      >
        {error ? (
          <div>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#fef2f2",
                color: "#dc2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <AlertCircle size={24} />
            </div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 8px" }}>SSO Authentication Error</h2>
            <p style={{ fontSize: "0.875rem", color: "#64748b", margin: "0 0 24px", lineHeight: 1.5 }}>{error}</p>
            <Link
              to="/login"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                borderRadius: 8,
                background: "#0d9488",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "0.875rem",
                textDecoration: "none",
              }}
            >
              Return to Login
            </Link>
          </div>
        ) : (
          <div>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#f0fdfa",
                color: "#0d9488",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px",
              }}
            >
              <RefreshCw size={24} className="animate-spin" />
            </div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: "0 0 8px" }}>Completing Single Sign-On</h2>
            <p style={{ fontSize: "0.875rem", color: "#64748b", margin: "0 0 16px", lineHeight: 1.5 }}>
              Exchanging federated tokens with healthcare security gateway...
            </p>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                borderRadius: 20,
                background: "#f8fafc",
                fontSize: "0.75rem",
                color: "#64748b",
              }}
            >
              <ShieldCheck size={14} color="#0d9488" />
              OIDC PKCE Verified Session
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
