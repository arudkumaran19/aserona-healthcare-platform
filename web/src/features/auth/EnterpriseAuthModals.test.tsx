import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { EnterpriseSsoModal } from './EnterpriseSsoModal';
import { MfaSetupModal } from './MfaSetupModal';
import { ActiveSessionsModal } from './ActiveSessionsModal';

vi.mock('@/services/authApi', () => ({
  authApi: {
    getConfiguredProviders: vi.fn().mockResolvedValue([
      {
        id: 'p-entra-1',
        displayName: 'Microsoft Entra ID (Mayo Clinic)',
        providerType: 1,
        issuer: 'https://login.microsoftonline.com/mayo',
        clientId: 'client-1',
        allowLocalLoginFallback: true,
        autoProvisionUsers: true,
        isEnabled: true,
      },
      {
        id: 'p-okta-2',
        displayName: 'Okta Workforce (Novartis)',
        providerType: 2,
        issuer: 'https://novartis.okta.com',
        clientId: 'client-2',
        allowLocalLoginFallback: false,
        autoProvisionUsers: true,
        isEnabled: true,
      },
    ]),
    initiateSsoAuthorize: vi.fn().mockResolvedValue({
      authorizationUrl: 'https://login.microsoftonline.com/mayo/oauth2/authorize?code_challenge=test',
      state: 'state-123',
      codeVerifier: 'verifier-456',
      nonce: 'nonce-789',
    }),
    setupTotp: vi.fn().mockResolvedValue({
      secret: 'JBSWY3DPEHPK3PXP',
      qrCodeUri: 'otpauth://totp/Aserona:user@hospital.org?secret=JBSWY3DPEHPK3PXP',
      recoveryCodes: ['ABCDE-12345', 'FGHIJ-67890'],
    }),
    verifyTotp: vi.fn().mockResolvedValue({ success: true, factorId: 'totp-factor-1' }),
    registerWebAuthn: vi.fn().mockResolvedValue({ success: true, factorId: 'webauthn-factor-1' }),
    getActiveSessions: vi.fn().mockResolvedValue([
      {
        id: 'sess-1',
        userId: 'u-1',
        deviceInfo: 'Chrome on macOS',
        ipAddress: '192.168.1.5',
        userAgent: 'Mozilla/5.0 Chrome/120.0',
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        isRevoked: false,
      },
      {
        id: 'sess-2',
        userId: 'u-1',
        deviceInfo: 'Aserona Mobile (iOS)',
        ipAddress: '10.0.0.12',
        userAgent: 'AseronaApp/2.0',
        createdAt: new Date().toISOString(),
        lastActiveAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        isRevoked: false,
      },
    ]),
    revokeSession: vi.fn().mockResolvedValue(undefined),
    revokeAllOtherSessions: vi.fn().mockResolvedValue({ success: true, revokedSessionsCount: 1 }),
  },
}));

describe('Enterprise Identity UI Modals', () => {
  it('renders EnterpriseSsoModal with configured providers and search filter', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <EnterpriseSsoModal isOpen={true} onClose={vi.fn()} />
      </QueryClientProvider>
    );

    expect(screen.getByText('Organizational Single Sign-On')).toBeInTheDocument();
    expect(await screen.findByText('Microsoft Entra ID (Mayo Clinic)')).toBeInTheDocument();
    expect(screen.getByText('Okta Workforce (Novartis)')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/mayo\.edu/i);
    fireEvent.change(searchInput, { target: { value: 'Mayo' } });

    expect(screen.getByText('Microsoft Entra ID (Mayo Clinic)')).toBeInTheDocument();
    expect(screen.queryByText('Okta Workforce (Novartis)')).not.toBeInTheDocument();
  });

  it('renders MfaSetupModal and generates TOTP secret key', async () => {
    render(<MfaSetupModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText('Multi-Factor Authentication (MFA)')).toBeInTheDocument();
    const generateBtn = screen.getByText('Generate Setup Code');
    fireEvent.click(generateBtn);

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('000000')).toBeInTheDocument();
  });

  it('supports Google and Microsoft mail federated sign-in tab and custom email entry', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <EnterpriseSsoModal isOpen={true} onClose={vi.fn()} initialProvider="google" />
      </QueryClientProvider>
    );

    expect(screen.getByText('Google & Microsoft Mails')).toBeInTheDocument();
    expect(screen.getByText('Google Account')).toBeInTheDocument();
    expect(screen.getByText('Microsoft Account')).toBeInTheDocument();

    const emailInput = screen.getByPlaceholderText(/yourname@gmail\.com/i);
    fireEvent.change(emailInput, { target: { value: 'custom.specialist@gmail.com' } });
    expect(emailInput).toHaveValue('custom.specialist@gmail.com');
  });

  it('renders ActiveSessionsModal and lists active sessions', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ActiveSessionsModal isOpen={true} onClose={vi.fn()} />
      </QueryClientProvider>
    );

    expect(screen.getByText('Active Device & Browser Sessions')).toBeInTheDocument();
    expect(await screen.findByText('Chrome on macOS')).toBeInTheDocument();
    expect(screen.getByText('Aserona Mobile (iOS)')).toBeInTheDocument();
    expect(screen.getByText('Current Session')).toBeInTheDocument();
  });
});

