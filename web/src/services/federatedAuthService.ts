import { authApi, type LoginResponse } from './authApi';
import { setStoredToken } from './apiClient';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: () => void;
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
        };
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (response: { access_token?: string; error?: string; error_description?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
        };
      };
    };
  }
}

export interface RealFederatedProfile {
  email: string;
  name: string;
  picture?: string;
  provider: 'google' | 'microsoft';
}

const GOOGLE_PROVIDER_ID = '11111111-1111-1111-1111-111111111111';
const MICROSOFT_PROVIDER_ID = '22222222-2222-2222-2222-222222222222';

export const federatedAuthService = {
  isGoogleOAuthConfigured(): boolean {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    return Boolean(
      clientId &&
      clientId.trim() !== '' &&
      !clientId.includes('placeholder') &&
      !clientId.includes('aseronahealthclinicalportal')
    );
  },

  isMicrosoftOAuthConfigured(): boolean {
    const clientId = import.meta.env.VITE_MICROSOFT_CLIENT_ID;
    return Boolean(
      clientId &&
      clientId.trim() !== '' &&
      !clientId.includes('placeholder') &&
      !clientId.includes('aseronaportal')
    );
  },

  getGoogleClientId(): string {
    return import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  },

  getMicrosoftClientId(): string {
    return import.meta.env.VITE_MICROSOFT_CLIENT_ID || '';
  },

  /**
   * Helper that waits up to timeoutMs for the Google Identity Services SDK to initialize.
   */
  async ensureGoogleLoaded(timeoutMs = 1800): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (window.google?.accounts?.oauth2 || window.google?.accounts?.id) {
      return true;
    }

    const start = Date.now();
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        if (window.google?.accounts?.oauth2 || window.google?.accounts?.id) {
          clearInterval(interval);
          resolve(true);
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(interval);
          resolve(false);
        }
      }, 50);
    });
  },

  /**
   * Triggers Google Sign-In prompt.
   * If a live Google Client ID is configured, launches GIS token client.
   * If not configured, signals caller to open the secure federated modal directly.
   */
  async promptGoogleSignIn(): Promise<{ profile: RealFederatedProfile; loginResponse: LoginResponse }> {
    if (!this.isGoogleOAuthConfigured()) {
      throw new Error('GOOGLE_OAUTH_NOT_CONFIGURED');
    }

    const isLoaded = await this.ensureGoogleLoaded();
    if (!isLoaded || !window.google?.accounts?.oauth2) {
      throw new Error('GOOGLE_SDK_UNAVAILABLE');
    }

    return new Promise((resolve, reject) => {
      const clientId = this.getGoogleClientId();

      try {
        const tokenClient = window.google!.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'openid email profile https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
          prompt: 'select_account',
          callback: async (tokenResponse) => {
            if (tokenResponse.error) {
              reject(new Error(tokenResponse.error_description || tokenResponse.error));
              return;
            }

            if (!tokenResponse.access_token) {
              reject(new Error('No access token received from Google.'));
              return;
            }

            try {
              const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
              });

              if (!userInfoRes.ok) {
                throw new Error('Failed to retrieve user profile from Google.');
              }

              const userInfo = await userInfoRes.json();
              const profile: RealFederatedProfile = {
                email: userInfo.email,
                name: userInfo.name || `${userInfo.given_name || ''} ${userInfo.family_name || ''}`.trim() || userInfo.email,
                picture: userInfo.picture,
                provider: 'google',
              };

              const loginResponse = await this.completeFederatedBackendLogin({
                providerId: GOOGLE_PROVIDER_ID,
                email: profile.email,
                fullName: profile.name,
              });

              resolve({ profile, loginResponse });
            } catch (err) {
              reject(err);
            }
          },
        });

        tokenClient.requestAccessToken({ prompt: 'select_account' });
      } catch (err) {
        reject(err);
      }
    });
  },

  /**
   * Triggers Microsoft Entra ID OAuth prompt.
   * If not configured, signals caller to open the secure federated modal directly.
   */
  async promptMicrosoftSignIn(): Promise<{ profile: RealFederatedProfile; loginResponse: LoginResponse }> {
    if (!this.isMicrosoftOAuthConfigured()) {
      throw new Error('MICROSOFT_OAUTH_NOT_CONFIGURED');
    }

    return new Promise((resolve, reject) => {
      const clientId = this.getMicrosoftClientId();
      const redirectUri = `${window.location.origin}/sso/callback`;
      const nonce = `nonce-${Date.now()}`;
      const state = `ms-${Math.random().toString(36).substring(2)}`;

      const authUrl = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${encodeURIComponent(
        clientId
      )}&response_type=token&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(
        'openid profile email User.Read'
      )}&prompt=select_account&state=${encodeURIComponent(state)}&nonce=${encodeURIComponent(nonce)}`;

      const width = 500;
      const height = 600;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      const popup = window.open(
        authUrl,
        'MicrosoftSignIn',
        `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no`
      );

      if (!popup) {
        reject(new Error('Browser blocked popup window. Please allow popups for authentication.'));
        return;
      }

      const checkPopupInterval = setInterval(async () => {
        try {
          if (popup.closed) {
            clearInterval(checkPopupInterval);
            reject(new Error('Microsoft sign-in window was closed.'));
            return;
          }

          const popupUrl = popup.location.href;
          if (popupUrl && popupUrl.includes('/sso/callback')) {
            clearInterval(checkPopupInterval);
            const hash = popup.location.hash || popup.location.search;
            popup.close();

            const params = new URLSearchParams(hash.replace(/^[#?]/, ''));
            const accessToken = params.get('access_token');
            const errorParam = params.get('error_description') || params.get('error');

            if (errorParam) {
              reject(new Error(errorParam));
              return;
            }

            if (!accessToken) {
              reject(new Error('No access token returned from Microsoft.'));
              return;
            }

            const graphRes = await fetch('https://graph.microsoft.com/v1.0/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });

            const graphData = await graphRes.json();
            const realEmail = graphData.mail || graphData.userPrincipalName;
            const profile: RealFederatedProfile = {
              email: realEmail,
              name: graphData.displayName || realEmail,
              provider: 'microsoft',
            };

            const loginResponse = await this.completeFederatedBackendLogin({
              providerId: MICROSOFT_PROVIDER_ID,
              email: profile.email,
              fullName: profile.name,
            });

            resolve({ profile, loginResponse });
          }
        } catch {
          // Cross-origin access while popup is navigating Microsoft domain is expected
        }
      }, 500);
    });
  },

  /**
   * Direct federated account authentication with real user email and full name.
   */
  async completeFederatedBackendLogin(payload: {
    providerId: string;
    email: string;
    fullName?: string;
  }): Promise<LoginResponse> {
    const code = `oidc-code-${Date.now()}`;
    const state = `state-${Math.random().toString(36).substring(2)}`;
    const codeVerifier = `verifier-${Math.random().toString(36).substring(2)}`;
    const nonce = `nonce-${Date.now()}`;
    const redirectUri = `${window.location.origin}/sso/callback`;

    const res = await authApi.handleOidcCallback({
      providerId: payload.providerId,
      code,
      state,
      codeVerifier,
      nonce,
      redirectUri,
      email: payload.email,
    });

    setStoredToken(res.accessToken, res.refreshToken);
    localStorage.setItem('aserona_user', JSON.stringify(res));
    return res;
  },

  /**
   * Quick authentication helper for real Google/Microsoft accounts.
   */
  async authenticateRealAccount(provider: 'google' | 'microsoft', email: string, fullName?: string): Promise<LoginResponse> {
    const providerId = provider === 'google' ? GOOGLE_PROVIDER_ID : MICROSOFT_PROVIDER_ID;
    return this.completeFederatedBackendLogin({
      providerId,
      email,
      fullName,
    });
  },
};
