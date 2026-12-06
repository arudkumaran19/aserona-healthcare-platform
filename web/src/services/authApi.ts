import { apiRequest, setStoredToken, clearStoredAuth } from "./apiClient";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  confirmPassword?: string;
  firstName?: string;
  lastName?: string;
  role?: string | number;
}

export interface UserFacilitySummary {
  id: string;
  name: string;
}

export interface AuthUser {
  userId: string;
  email: string;
  roles: string[];
  tenantType?: string;
  facilityId?: string | null;
  supplierId?: string | null;
  facilities?: UserFacilitySummary[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  userId: string;
  email: string;
  roles: string[];
  tenantType?: string;
  facilityId?: string | null;
  supplierId?: string | null;
}

export const authApi = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const data = await apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    setStoredToken(data.accessToken, data.refreshToken);
    localStorage.setItem(
      "aserona_user",
      JSON.stringify({
        userId: data.userId,
        email: data.email,
        roles: data.roles,
        tenantType: data.tenantType,
        facilityId: data.facilityId,
        supplierId: data.supplierId,
      })
    );
    return data;
  },

  async register(request: RegisterRequest): Promise<LoginResponse> {
    const payload = {
      email: request.email,
      password: request.password,
      confirmPassword: request.confirmPassword ?? request.password,
      firstName: request.firstName ?? "Staff",
      lastName: request.lastName ?? "Member",
      role: request.role ?? "OperationalStaff",
    };
    const data = await apiRequest<LoginResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.accessToken, data.refreshToken);
    localStorage.setItem(
      "aserona_user",
      JSON.stringify({
        userId: data.userId,
        email: data.email,
        roles: data.roles,
      })
    );
    return data;
  },

  async refresh(refreshToken: string): Promise<LoginResponse> {
    const data = await apiRequest<LoginResponse>("/api/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    });
    setStoredToken(data.accessToken, data.refreshToken);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = localStorage.getItem("aserona_refresh_token");
    try {
      if (refreshToken) {
        await apiRequest("/api/auth/logout", {
          method: "POST",
          body: JSON.stringify({ refreshToken }),
        });
      }
    } finally {
      clearStoredAuth();
    }
  },

  async getCurrentUser(): Promise<AuthUser> {
    return apiRequest<AuthUser>("/api/auth/me");
  },

  // Enterprise SSO Endpoints
  async getConfiguredProviders(tenantId?: string): Promise<IdentityProviderInfo[]> {
    const query = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : "";
    return apiRequest<IdentityProviderInfo[]>(`/api/auth/sso/providers${query}`);
  },

  async initiateSsoAuthorize(providerId: string, redirectUri: string): Promise<SsoAuthorizeInfo> {
    return apiRequest<SsoAuthorizeInfo>("/api/auth/sso/authorize", {
      method: "POST",
      body: JSON.stringify({ providerId, redirectUri }),
    });
  },

  async handleOidcCallback(payload: {
    providerId: string;
    code: string;
    state: string;
    codeVerifier: string;
    nonce: string;
    redirectUri: string;
    email?: string;
  }): Promise<LoginResponse> {
    const data = await apiRequest<LoginResponse>("/api/auth/sso/callback", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.accessToken, data.refreshToken);
    localStorage.setItem("aserona_user", JSON.stringify(data));
    return data;
  },

  // MFA & Step-Up Endpoints
  async setupTotp(): Promise<TotpSetupInfo> {
    return apiRequest<TotpSetupInfo>("/api/auth/mfa/totp/setup", { method: "POST" });
  },

  async verifyTotp(secret: string, code: string, factorName?: string): Promise<{ success: boolean; factorId: string }> {
    return apiRequest<{ success: boolean; factorId: string }>("/api/auth/mfa/totp/verify", {
      method: "POST",
      body: JSON.stringify({ secret, code, factorName: factorName || "Authenticator App" }),
    });
  },

  async registerWebAuthn(credentialId: string, publicKey: string, factorName?: string): Promise<{ success: boolean; factorId: string }> {
    return apiRequest<{ success: boolean; factorId: string }>("/api/auth/mfa/webauthn/register", {
      method: "POST",
      body: JSON.stringify({ credentialId, publicKey, factorName: factorName || "FIDO2 Security Key" }),
    });
  },

  async requestStepUp(operationContext: string): Promise<StepUpTokenInfo> {
    return apiRequest<StepUpTokenInfo>("/api/auth/mfa/step-up", {
      method: "POST",
      body: JSON.stringify({ operationContext }),
    });
  },

  // Active Session Management
  async getActiveSessions(): Promise<UserSessionInfo[]> {
    return apiRequest<UserSessionInfo[]>("/api/auth/sessions");
  },

  async revokeSession(sessionId: string): Promise<void> {
    await apiRequest(`/api/auth/sessions/${sessionId}`, { method: "DELETE" });
  },

  async revokeAllOtherSessions(): Promise<{ success: boolean; revokedSessionsCount: number }> {
    return apiRequest<{ success: boolean; revokedSessionsCount: number }>("/api/auth/sessions", { method: "DELETE" });
  },
};

export interface IdentityProviderInfo {
  id: string;
  displayName: string;
  providerType: number; // 1 = OIDC, 2 = SAML2
  issuer: string;
  clientId: string;
  allowLocalLoginFallback: boolean;
  autoProvisionUsers: boolean;
  isEnabled: boolean;
}

export interface SsoAuthorizeInfo {
  authorizationUrl: string;
  state: string;
  codeVerifier: string;
  nonce: string;
}

export interface TotpSetupInfo {
  secret: string;
  qrCodeUri: string;
  recoveryCodes: string[];
}

export interface StepUpTokenInfo {
  stepUpToken: string;
  expiresAt: string;
  operationContext: string;
}

export interface UserSessionInfo {
  id: string;
  userId: string;
  deviceInfo: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  isRevoked: boolean;
}
