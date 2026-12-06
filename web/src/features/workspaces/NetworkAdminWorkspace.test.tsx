import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NetworkAdminWorkspace } from "./NetworkAdminWorkspace";

const mockUseAuth = vi.fn();

vi.mock("../auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("NetworkAdminWorkspace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
      hasAnyRole: (roles: string[]) => roles.includes("Administrator"),
    });
  });

  it("renders workspace header, authority badge, and metric tiles", () => {
    render(<NetworkAdminWorkspace />);

    expect(screen.getByText("Network Administrator Command Center")).toBeInTheDocument();
    expect(screen.getByText("SYS-ADMIN AUTHORITY")).toBeInTheDocument();
    expect(screen.getByText("Gateway p95 Latency")).toBeInTheDocument();
    expect(screen.getByText("Audit Ledger Integrity")).toBeInTheDocument();
  });

  it("switches to Integration Health tab and displays API gateway percentiles and SignalR feed", () => {
    render(<NetworkAdminWorkspace />);

    const integrationsTab = screen.getByRole("tab", { name: /integration health/i });
    fireEvent.click(integrationsTab);

    expect(screen.getByText(/Live Integration Feeds & Broker Hubs/i)).toBeInTheDocument();
    expect(screen.getByText("SignalR Transfer Hub")).toBeInTheDocument();
    expect(screen.getByText(/p50: 18ms/i)).toBeInTheDocument();
    expect(screen.getByText(/PostgreSQL Database Connected/i)).toBeInTheDocument();
  });

  it("switches to Identity & Security tab and renders federated SSO providers and session timeout", () => {
    render(<NetworkAdminWorkspace />);

    const securityTab = screen.getByRole("tab", { name: /identity & security/i });
    fireEvent.click(securityTab);

    expect(screen.getByText(/Enterprise SSO Identity Providers/i)).toBeInTheDocument();
    expect(screen.getByText("Enterprise Okta Workforce")).toBeInTheDocument();
    expect(screen.getByText("Microsoft Entra ID (Azure AD)")).toBeInTheDocument();
    expect(screen.getByText(/Automatic session lock timeout:/i)).toBeInTheDocument();
  });

  it("switches to Agent Calibration tab, displays LangGraph agents, and prunes checkpointers", async () => {
    render(<NetworkAdminWorkspace />);

    const agentsTab = screen.getByRole("tab", { name: /agent calibration/i });
    fireEvent.click(agentsTab);

    expect(screen.getByText("LangGraph Multi-Agent Calibration & Governance")).toBeInTheDocument();
    expect(screen.getByText("ColdChainAgent")).toBeInTheDocument();
    expect(screen.getByText("RecallContainmentAgent")).toBeInTheDocument();

    const pruneBtn = screen.getByRole("button", { name: /prune expired checkpointers/i });
    fireEvent.click(pruneBtn);

    await waitFor(() => {
      expect(screen.getByText(/Checkpointer prune completed/i)).toBeInTheDocument();
    });
  });

  it("switches to Audit & Governance tab and runs cryptographic chain audit", async () => {
    render(<NetworkAdminWorkspace />);

    const auditTab = screen.getByRole("tab", { name: /audit & governance/i });
    fireEvent.click(auditTab);

    expect(screen.getByText("Cryptographic Append-Only Ledger Verification")).toBeInTheDocument();
    expect(screen.getByText(/Audit Chain Cryptographically Intact/i)).toBeInTheDocument();
    expect(screen.getByText(/Current SHA-256 Merkle Root Hash:/i)).toBeInTheDocument();

    const auditBtn = screen.getByRole("button", { name: /run cryptographic chain audit/i });
    fireEvent.click(auditBtn);

    await waitFor(() => {
      expect(screen.getByText("CHAIN VERIFIED")).toBeInTheDocument();
    });
  });
});
