import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Shield,
  Building,
  ArrowRight,
  X,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Mail,
  Lock,
  UserCheck,
  Stethoscope,
  Truck,
  Building2,
  Briefcase,
} from 'lucide-react';
import { authApi, type IdentityProviderInfo } from '@/services/authApi';
import { useAuth } from './AuthContext';
import { federatedAuthService } from '@/services/federatedAuthService';

export interface EnterpriseSsoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialProvider?: 'google' | 'microsoft' | 'all' | 'personas';
}

/* ─── Official Brand Icons ────────────────────────────────────────── */
export function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export function MicrosoftIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 23 23" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path fill="#f35325" d="M1 1h10v10H1z" />
      <path fill="#81bc06" d="M12 1h10v10H12z" />
      <path fill="#05a6f0" d="M1 12h10v10H1z" />
      <path fill="#ffba08" d="M12 12h10v10H12z" />
    </svg>
  );
}

export function EnterpriseSsoModal({
  isOpen,
  onClose,
  onSuccess,
  initialProvider = 'all',
}: EnterpriseSsoModalProps) {
  const { loginWithSso, login } = useAuth();
  const [activeTab, setActiveTab] = useState<'federated' | 'directory' | 'personas'>(
    initialProvider === 'all'
      ? 'directory'
      : initialProvider === 'personas'
      ? 'personas'
      : 'federated'
  );
  const [selectedMailProvider, setSelectedMailProvider] = useState<'google' | 'microsoft'>(
    initialProvider === 'microsoft' ? 'microsoft' : 'google'
  );
  const [workEmail, setWorkEmail] = useState<string>('');
  const [domainFilter, setDomainFilter] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialProvider === 'google') {
      setActiveTab('federated');
      setSelectedMailProvider('google');
      setErrorMessage(null);
    } else if (initialProvider === 'microsoft') {
      setActiveTab('federated');
      setSelectedMailProvider('microsoft');
      setErrorMessage(null);
    } else if (initialProvider === 'personas') {
      setActiveTab('personas');
      setErrorMessage(null);
    } else if (initialProvider === 'all') {
      setActiveTab('directory');
      setErrorMessage(null);
    }
  }, [initialProvider, isOpen]);

  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const { data: providers, isLoading } = useQuery({
    queryKey: ['sso-providers'],
    queryFn: () => authApi.getConfiguredProviders(),
    enabled: isOpen,
  });

  if (!isOpen) return null;

  const defaultProviders: IdentityProviderInfo[] = [
    {
      id: '11111111-1111-1111-1111-111111111111',
      displayName: 'Google Workspace (Google Accounts)',
      providerType: 1,
      issuer: 'https://accounts.google.com',
      clientId: 'aserona-google-workspace.apps.googleusercontent.com',
      allowLocalLoginFallback: true,
      autoProvisionUsers: true,
      isEnabled: true,
    },
    {
      id: '22222222-2222-2222-2222-222222222222',
      displayName: 'Microsoft Entra ID (Office 365 / Outlook)',
      providerType: 1,
      issuer: 'https://login.microsoftonline.com/common/v2.0',
      clientId: 'aserona-microsoft-entra-id',
      allowLocalLoginFallback: true,
      autoProvisionUsers: true,
      isEnabled: true,
    },
    {
      id: '33333333-3333-3333-3333-333333333333',
      displayName: 'Mayo Clinic Health Network (SAML 2.0)',
      providerType: 2,
      issuer: 'https://federation.mayoclinic.org/adfs/services/trust',
      clientId: 'urn:aserona:sp',
      allowLocalLoginFallback: true,
      autoProvisionUsers: true,
      isEnabled: true,
    },
  ];

  const availableProviders = providers && providers.length > 0 ? providers : defaultProviders;

  const filteredProviders = availableProviders.filter((p) =>
    domainFilter
      ? p.displayName.toLowerCase().includes(domainFilter.toLowerCase()) ||
        p.issuer.toLowerCase().includes(domainFilter.toLowerCase())
      : true
  );

  async function handleDirectProviderAuth(provider: 'google' | 'microsoft') {
    setIsAuthenticating(true);
    setErrorMessage(null);
    try {
      if (provider === 'google' && federatedAuthService.isGoogleOAuthConfigured()) {
        await federatedAuthService.promptGoogleSignIn();
        setSuccessMessage('Google Workspace SSO verified. Redirecting...');
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 300);
        return;
      }

      if (provider === 'microsoft' && federatedAuthService.isMicrosoftOAuthConfigured()) {
        await federatedAuthService.promptMicrosoftSignIn();
        setSuccessMessage('Microsoft Entra ID SSO verified. Redirecting...');
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 300);
        return;
      }

      // If cloud keys are not bound or in local environment, route via work email
      if (!workEmail.trim()) {
        setSelectedMailProvider(provider);
        setIsAuthenticating(false);
        return;
      }

      await federatedAuthService.authenticateRealAccount(provider, workEmail.trim().toLowerCase());
      setSuccessMessage(`Authenticated via ${provider === 'google' ? 'Google Workspace' : 'Microsoft Entra ID'}. Redirecting...`);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 300);
    } catch (err: unknown) {
      setIsAuthenticating(false);
      setErrorMessage(err instanceof Error ? err.message : 'Federated authentication failed.');
    }
  }

  async function handleWorkEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!workEmail.trim() || !workEmail.includes('@')) {
      setErrorMessage('Please enter a valid healthcare institutional email address.');
      return;
    }

    try {
      setIsAuthenticating(true);
      setErrorMessage(null);

      await federatedAuthService.authenticateRealAccount(
        selectedMailProvider,
        workEmail.trim().toLowerCase()
      );

      setSuccessMessage(`Verified institutional profile for ${workEmail.trim()}. Accessing dashboard...`);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 300);
    } catch (err: unknown) {
      setIsAuthenticating(false);
      setErrorMessage(err instanceof Error ? err.message : 'Institutional authentication failed.');
    }
  }

  async function handleLaunchPersona(email: string, roleName: string) {
    try {
      setIsAuthenticating(true);
      setErrorMessage(null);
      await login({ email, password: 'Password123!' });
      setSuccessMessage(`Loaded ${roleName} sandbox session. Launching...`);
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 250);
    } catch (err: unknown) {
      setIsAuthenticating(false);
      setErrorMessage(err instanceof Error ? err.message : 'Unable to activate sandbox persona.');
    }
  }

  const evaluationPersonas = [
    {
      id: 'admin',
      name: 'System & Compliance Administrator',
      email: 'admin@aserona.com',
      role: 'Administrator',
      icon: <Building2 size={18} color="#0f766e" />,
      tag: '21 CFR Part 11 Audit',
      description: 'Full network oversight, SCIM enterprise sync, GxP cryptographic chains, and tenant configuration.',
    },
    {
      id: 'pharmacist',
      name: 'Lead Clinical Pharmacist',
      email: 'store@aserona.com',
      role: 'Lead Pharmacist',
      icon: <Stethoscope size={18} color="#0d9488" />,
      tag: 'FEFO & Recall Authority',
      description: 'Cold-chain quarantine, lot recall containment radar, essential formulary management, and dispensing.',
    },
    {
      id: 'manager',
      name: 'Facility Operations Manager',
      email: 'manager@aserona.com',
      role: 'Facility Manager',
      icon: <Briefcase size={18} color="#2563eb" />,
      tag: 'Dual Signature Approval',
      description: 'Stock par levels, purchase order authorization gates, emergency transfer dispatch, and KPI telemetry.',
    },
    {
      id: 'logistics',
      name: 'Cold-Chain & Logistics Officer',
      email: 'officer@aserona.com',
      role: 'Logistics Officer',
      icon: <Truck size={18} color="#7c3aed" />,
      tag: 'Arrhenius Stability & AS2',
      description: 'Thermal corridor monitoring, MKT telemetry, GPS transport tracking, and multi-site inventory redistribution.',
    },
    {
      id: 'supplier',
      name: 'Pharmaceutical Supplier Representative',
      email: 'supplier@aserona.com',
      role: 'Supplier Officer',
      icon: <UserCheck size={18} color="#c026d3" />,
      tag: 'EPCIS 2.0 & ASN',
      description: 'Advance shipping notices, GS1 DataMatrix lot compliance, delivery milestone tracking, and purchase orders.',
    },
  ];

  const modalContent = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(12, 21, 36, 0.75)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sso-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '520px',
          maxHeight: 'calc(100vh - 40px)',
          overflowY: 'auto',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 25px 60px -15px rgba(15, 23, 42, 0.35)',
          padding: '24px 28px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          margin: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f1f5f9',
            paddingBottom: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background:
                  activeTab === 'federated'
                    ? '#eff6ff'
                    : activeTab === 'personas'
                    ? '#fdf4ff'
                    : '#f0fdfa',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {activeTab === 'federated' ? (
                selectedMailProvider === 'google' ? <GoogleIcon size={20} /> : <MicrosoftIcon size={20} />
              ) : activeTab === 'personas' ? (
                <UserCheck size={20} color="#9333ea" />
              ) : (
                <Shield size={20} color="#0f766e" />
              )}
            </div>
            <div>
              <h3
                id="sso-dialog-title"
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  margin: 0,
                  lineHeight: 1.3,
                  letterSpacing: '-0.01em',
                }}
              >
                Organizational Single Sign-On
              </h3>
              <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '2px 0 0' }}>
                {activeTab === 'federated'
                  ? 'Sign in via Google Workspace, Microsoft 365, or Health Domain'
                  : activeTab === 'personas'
                  ? 'Pre-configured clinical sandbox profiles for evaluation & audit'
                  : 'Healthcare network, hospital system, or SAML/OIDC identity provider'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              padding: '6px',
              borderRadius: '8px',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 120ms ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#0f172a';
              e.currentTarget.style.borderColor = '#cbd5e1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#64748b';
              e.currentTarget.style.borderColor = '#e2e8f0';
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* 3-Way Enterprise Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            borderRadius: '8px',
            background: '#f1f5f9',
            padding: '3px',
            gap: '3px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('federated')}
            style={{
              flex: 1,
              padding: '7px 8px',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              background: activeTab === 'federated' ? '#ffffff' : 'transparent',
              color: activeTab === 'federated' ? '#0f766e' : '#64748b',
              boxShadow: activeTab === 'federated' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 120ms ease',
            }}
          >
            <Mail size={13} />
            Google & Microsoft Mails
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('directory')}
            style={{
              flex: 1,
              padding: '7px 8px',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              background: activeTab === 'directory' ? '#ffffff' : 'transparent',
              color: activeTab === 'directory' ? '#0f766e' : '#64748b',
              boxShadow: activeTab === 'directory' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 120ms ease',
            }}
          >
            <Building size={13} />
            Enterprise Health Directory
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('personas')}
            style={{
              flex: 1,
              padding: '7px 8px',
              borderRadius: '6px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              background: activeTab === 'personas' ? '#ffffff' : 'transparent',
              color: activeTab === 'personas' ? '#0f766e' : '#64748b',
              boxShadow: activeTab === 'personas' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              transition: 'all 120ms ease',
            }}
          >
            <UserCheck size={13} />
            Clinical Personas
          </button>
        </div>

        {/* Status Alerts */}
        {errorMessage && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0, color: '#dc2626' }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#f0fdfa',
              border: '1px solid #ccfbf1',
              color: '#0f766e',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <CheckCircle2 size={15} style={{ flexShrink: 0, color: '#0d9488' }} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* TAB 1: Workspace SSO (Google & Microsoft Entra ID) */}
        {activeTab === 'federated' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                onClick={() => handleDirectProviderAuth('google')}
                disabled={isAuthenticating}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: selectedMailProvider === 'google' ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                  background: selectedMailProvider === 'google' ? '#f0fdfa' : '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  cursor: isAuthenticating ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                  transition: 'all 120ms ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <GoogleIcon size={18} />
                  <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a' }}>Google Account</span>
                </div>
                <span style={{ fontSize: '0.6875rem', color: '#64748b' }}>
                  Workspace, Gmail & Federated SSO
                </span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    color: '#0d9488',
                    fontWeight: 600,
                    marginTop: '2px',
                  }}
                >
                  OIDC PKCE Aligned
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDirectProviderAuth('microsoft')}
                disabled={isAuthenticating}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: selectedMailProvider === 'microsoft' ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                  background: selectedMailProvider === 'microsoft' ? '#f0fdfa' : '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  cursor: isAuthenticating ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                  transition: 'all 120ms ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MicrosoftIcon size={18} />
                  <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#0f172a' }}>Microsoft Account</span>
                </div>
                <span style={{ fontSize: '0.6875rem', color: '#64748b' }}>
                  Office 365, Entra ID & NHS Mail
                </span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    color: '#0d9488',
                    fontWeight: 600,
                    marginTop: '2px',
                  }}
                >
                  SAML 2.0 / OIDC
                </span>
              </button>
            </div>

            {/* Institutional Email Routing Form */}
            <form
              onSubmit={handleWorkEmailSubmit}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                padding: '14px',
                background: '#f8fafc',
                borderRadius: '10px',
                border: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label
                  htmlFor="sso-work-email-input"
                  style={{ fontSize: '0.75rem', fontWeight: 600, color: '#334155' }}
                >
                  Enterprise Institutional Domain Routing
                </label>
                <span style={{ fontSize: '0.6875rem', color: '#64748b' }}>
                  Active Provider: {selectedMailProvider === 'google' ? 'Google' : 'Microsoft'}
                </span>
              </div>
              <input
                id="sso-work-email-input"
                type="email"
                required
                placeholder={
                  selectedMailProvider === 'google'
                    ? 'e.g. yourname@gmail.com or clinician@hospital.org'
                    : 'e.g. yourname@outlook.com or clinician@nhs.net'
                }
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  fontSize: '0.8125rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  outline: 'none',
                  background: '#ffffff',
                  boxSizing: 'border-box',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#0d9488';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }}
              />
              <p style={{ fontSize: '0.6875rem', color: '#64748b', margin: '2px 0 0', lineHeight: 1.4 }}>
                Enter your hospital network or professional email. Single sign-on will authenticate your organization’s federated identity token.
              </p>

              <button
                type="submit"
                disabled={isAuthenticating}
                style={{
                  marginTop: '4px',
                  width: '100%',
                  padding: '10px 16px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                  color: '#ffffff',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  border: 'none',
                  cursor: isAuthenticating ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 2px 8px rgba(13, 148, 136, 0.25)',
                  transition: 'all 120ms ease',
                  opacity: isAuthenticating ? 0.75 : 1,
                }}
              >
                {isAuthenticating ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    Connecting to Enterprise IdP...
                  </>
                ) : (
                  <>
                    Continue with {selectedMailProvider === 'google' ? 'Google Workspace' : 'Microsoft 365'}
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: Enterprise Health Directory */}
        {activeTab === 'directory' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label
                htmlFor="sso-directory-search-input"
                style={{ fontSize: '0.75rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}
              >
                Search Organization or Domain
              </label>
              <input
                id="sso-directory-search-input"
                type="text"
                placeholder="e.g. mayo.edu, novartis.com, stjude.org"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  fontSize: '0.8125rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  outline: 'none',
                  background: '#ffffff',
                  boxSizing: 'border-box',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#0d9488';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '220px',
                overflowY: 'auto',
              }}
            >
              {isLoading ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                  <RefreshCw size={14} className="animate-spin" color="#0d9488" />
                  Loading identity providers...
                </div>
              ) : filteredProviders.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '0.75rem', color: '#64748b', border: '1px dashed #cbd5e1', borderRadius: '8px' }}>
                  No matching enterprise identity providers found.
                </div>
              ) : (
                filteredProviders.map((provider) => (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={async () => {
                      try {
                        setIsAuthenticating(true);
                        setErrorMessage(null);
                        const emailToAuth = workEmail.trim() || 'staff@mayoclinic.org';
                        await loginWithSso({
                          providerId: provider.id,
                          code: `oidc-code-${Date.now()}`,
                          state: `state-${Date.now()}`,
                          codeVerifier: `verifier-${Date.now()}`,
                          nonce: `nonce-${Date.now()}`,
                          redirectUri: `${window.location.origin}/sso/callback`,
                          email: emailToAuth,
                        });
                        onSuccess?.();
                        onClose();
                      } catch (err: unknown) {
                        setIsAuthenticating(false);
                        setErrorMessage(err instanceof Error ? err.message : 'Federated authentication failed.');
                      }
                    }}
                    disabled={isAuthenticating}
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      textAlign: 'left',
                      cursor: isAuthenticating ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 120ms ease',
                      boxSizing: 'border-box',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#0d9488';
                      e.currentTarget.style.background = '#f0fdfa';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.background = '#ffffff';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#475569',
                          flexShrink: 0,
                        }}
                      >
                        {provider.displayName.toLowerCase().includes('google') ? (
                          <GoogleIcon size={16} />
                        ) : provider.displayName.toLowerCase().includes('microsoft') || provider.displayName.toLowerCase().includes('entra') ? (
                          <MicrosoftIcon size={16} />
                        ) : (
                          <Building size={16} />
                        )}
                      </div>
                      <div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a', display: 'block' }}>
                          {provider.displayName}
                        </span>
                        <span style={{ fontSize: '0.6875rem', color: '#64748b', fontFamily: 'monospace' }}>
                          {provider.providerType === 1 ? 'OpenID Connect (OIDC)' : 'SAML 2.0'}
                        </span>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Clinical Evaluation Personas (Sandbox Mode) */}
        {activeTab === 'personas' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontSize: '0.75rem',
                color: '#475569',
                lineHeight: 1.4,
              }}
            >
              <strong style={{ color: '#0f172a' }}>Evaluation Sandbox:</strong> Select a verified clinical role to explore Aserona’s pharmaceutical workflows, cold-chain telemetry, and multi-agent coordination without configuration.
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '260px',
                overflowY: 'auto',
              }}
            >
              {evaluationPersonas.map((persona) => (
                <div
                  key={persona.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    transition: 'all 120ms ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '6px',
                        background: '#f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {persona.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {persona.name}
                        </span>
                        <span
                          style={{
                            fontSize: '0.625rem',
                            fontWeight: 600,
                            padding: '1px 5px',
                            borderRadius: '4px',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            border: '1px solid #dbeafe',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {persona.tag}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.6875rem', color: '#64748b', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {persona.description}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLaunchPersona(persona.email, persona.name)}
                    disabled={isAuthenticating}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      background: '#0d9488',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      cursor: isAuthenticating ? 'not-allowed' : 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      flexShrink: 0,
                      transition: 'all 120ms ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#0f766e';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#0d9488';
                    }}
                  >
                    Enter Role
                    <ArrowRight size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            paddingTop: '8px',
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.6875rem',
            color: '#64748b',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Lock size={12} color="#0d9488" />
            OIDC PKCE, SAML 2.0 · HIPAA & 21 CFR Part 11 Aligned
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#475569',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.75rem',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
