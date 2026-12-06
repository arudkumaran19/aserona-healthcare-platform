import { apiRequest } from './apiClient';
import type { ApprovalRequestItem } from '@/fixtures/approvalGovernanceFixtures';
import { MOCK_APPROVAL_REQUESTS } from '@/fixtures/approvalGovernanceFixtures';

// In-memory working copy for realistic stateful mutations
let memoryApprovalRequests: ApprovalRequestItem[] = JSON.parse(JSON.stringify(MOCK_APPROVAL_REQUESTS));

export interface StepUpTokenInfo {
  stepUpToken: string;
  expiresAt: string;
  operationContext: string;
}

export interface ApproveStagePayload {
  reason: string;
  stepUpToken?: string;
  authorizerId?: string;
  authorizerName?: string;
  authorizerEmail?: string;
  authorizerRole?: string;
}

export const approvalApi = {
  async getApprovalRequests(filter?: string): Promise<ApprovalRequestItem[]> {
    try {
      const url = filter ? `/api/compliance/dual-approval/requests?status=${encodeURIComponent(filter)}` : '/api/compliance/dual-approval/requests';
      const result = await apiRequest<ApprovalRequestItem[]>(url);
      if (Array.isArray(result) && result.length > 0) {
        return result;
      }
    } catch {
      // Fallback to memory store if backend endpoint is unavailable
    }

    if (!filter || filter === 'ALL') {
      return memoryApprovalRequests;
    }
    return memoryApprovalRequests.filter((r) => r.status === filter);
  },

  async approveRequestStage(id: string, payload: ApproveStagePayload): Promise<ApprovalRequestItem> {
    try {
      return await apiRequest<ApprovalRequestItem>(`/api/compliance/dual-approval/requests/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch {
      // Fallback state mutation
      const index = memoryApprovalRequests.findIndex((r) => r.id === id);
      if (index === -1) {
        throw new Error(`Approval request ${id} not found.`);
      }

      const req = { ...memoryApprovalRequests[index] };
      const nowUtc = new Date().toISOString();

      if (req.status === 'PENDING_FIRST') {
        req.firstSignatory = {
          userId: payload.authorizerId || 'usr-approver-1',
          userName: payload.authorizerName || 'Authorized Officer',
          userEmail: payload.authorizerEmail || 'officer1@healthnet.gov.lk',
          userRole: payload.authorizerRole || 'Pharmacist',
          signedAtUtc: nowUtc,
          attestationText: payload.reason || 'Primary GxP attestation verified.',
          hmacSignatureSha256: 'sha256-sig-first-' + Math.random().toString(36).substring(2, 10),
        };
        req.status = 'PENDING_SECOND';
        req.auditTrail.push({
          timestampUtc: nowUtc,
          action: 'PRIMARY_APPROVAL_GRANTED',
          actorEmail: payload.authorizerEmail || 'officer1@healthnet.gov.lk',
          details: payload.reason,
        });
      } else if (req.status === 'PENDING_SECOND') {
        req.secondSignatory = {
          userId: payload.authorizerId || 'usr-approver-2',
          userName: payload.authorizerName || 'Secondary Executive',
          userEmail: payload.authorizerEmail || 'exec2@healthnet.gov.lk',
          userRole: payload.authorizerRole || 'Administrator',
          signedAtUtc: nowUtc,
          attestationText: payload.reason || 'Secondary dual-signature attestation verified.',
          hmacSignatureSha256: 'sha256-sig-second-' + Math.random().toString(36).substring(2, 10),
        };
        req.status = 'APPROVED';
        req.auditTrail.push({
          timestampUtc: nowUtc,
          action: 'SECONDARY_APPROVAL_GRANTED',
          actorEmail: payload.authorizerEmail || 'exec2@healthnet.gov.lk',
          details: payload.reason,
        });
      }

      memoryApprovalRequests[index] = req;
      return req;
    }
  },

  async rejectRequest(id: string, reason: string, actorEmail = 'reviewer@healthnet.gov.lk'): Promise<ApprovalRequestItem> {
    try {
      return await apiRequest<ApprovalRequestItem>(`/api/compliance/dual-approval/requests/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    } catch {
      const index = memoryApprovalRequests.findIndex((r) => r.id === id);
      if (index === -1) {
        throw new Error(`Approval request ${id} not found.`);
      }

      const req = { ...memoryApprovalRequests[index] };
      const nowUtc = new Date().toISOString();
      req.status = 'REJECTED';
      req.auditTrail.push({
        timestampUtc: nowUtc,
        action: 'REQUEST_REJECTED',
        actorEmail,
        details: reason,
      });

      memoryApprovalRequests[index] = req;
      return req;
    }
  },

  async undoExecution(id: string): Promise<{ success: boolean; message: string }> {
    try {
      return await apiRequest<{ success: boolean; message: string }>(`/api/compliance/dual-approval/requests/${id}/undo`, {
        method: 'POST',
      });
    } catch {
      const index = memoryApprovalRequests.findIndex((r) => r.id === id);
      if (index === -1) {
        throw new Error(`Approval request ${id} not found.`);
      }

      const req = { ...memoryApprovalRequests[index] };
      if (!req.isReversible) {
        throw new Error('This operation is irreversible and cannot be undone.');
      }

      req.status = 'REVERSED';
      req.auditTrail.push({
        timestampUtc: new Date().toISOString(),
        action: 'EXECUTION_REVERSED',
        actorEmail: 'system@healthnet.gov.lk',
        details: 'Operation cancelled and safely rolled back within 10-second grace period.',
      });

      memoryApprovalRequests[index] = req;
      return { success: true, message: 'Operation successfully rolled back.' };
    }
  },

  async requestStepUpToken(operationContext: string): Promise<StepUpTokenInfo> {
    try {
      return await apiRequest<StepUpTokenInfo>('/api/auth/mfa/step-up', {
        method: 'POST',
        body: JSON.stringify({ operationContext }),
      });
    } catch {
      // Ephemeral cryptographic step-up simulation for testing
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      return {
        stepUpToken: 'st-stepup-crypto-' + Math.random().toString(36).substring(2, 12),
        expiresAt,
        operationContext,
      };
    }
  },

  resetMemoryStore(): void {
    memoryApprovalRequests = JSON.parse(JSON.stringify(MOCK_APPROVAL_REQUESTS));
  },
};
