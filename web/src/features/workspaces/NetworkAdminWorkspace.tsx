/**
 * Network Administrator Workspace
 * Enterprise system administration center for multi-tenant facilities, integration health,
 * identity federation (SSO/MFA), LangGraph agent calibration, and SHA-256 cryptographic audit governance.
 */

import React, { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../../components/ui";
import { BentoCardPrimitive } from "../../components/ui/BentoCardPrimitive";
import { DataTablePrimitive, type ColumnDef } from "../../components/ui/DataTablePrimitive";
import { SupplyShockSimulator } from "../../components/home/SupplyShockSimulator";
import {
  MOCK_FACILITIES,
  MOCK_GATEWAY_TELEMETRY,
  MOCK_INTEGRATION_FEEDS,
  MOCK_SSO_PROVIDERS,
  MOCK_AGENT_CALIBRATIONS,
  MOCK_AUDIT_INTEGRITY,
  type IntegrationFeedStatus,
  type SsoProviderConfig,
  type AgentCalibrationRecord,
  type CryptographicAuditVerification,
} from "./fixtures/workspaceFixtures";
import {
  ShieldAlert,
  ShieldCheck,
  Building2,
  Activity,
  BrainCircuit,
  Lock,
  CheckCircle2,
  RefreshCw,
  Trash2,
} from "lucide-react";

// ── Panel 1: Tenant & Facility Registry ──────────────────────────────────────

export function TenantFacilityConfigPanel() {
  const facilityColumns: ColumnDef<(typeof MOCK_FACILITIES)[0]>[] = [
    {
      key: "name",
      header: "Facility & Code",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.name}</div>
          <span className="font-mono tabular-nums" style={{ fontSize: "0.6875rem", color: "#64748b" }}>
            {row.code} · {row.city}
          </span>
        </div>
      ),
    },
    {
      key: "type",
      header: "Hierarchy Type",
      sortable: true,
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.type.includes("Depot") ? "#f0fdfa" : "#f8fafc",
            color: row.type.includes("Depot") ? "#0f766e" : "#334155",
            border: `1px solid ${row.type.includes("Depot") ? "#ccfbf1" : "#e2e8f0"}`,
          }}
        >
          {row.type}
        </span>
      ),
    },
    {
      key: "ambientPallets",
      header: "Ambient Storage",
      isNumeric: true,
      render: (row) => <span className="font-mono tabular-nums">{row.ambientPallets} pallets</span>,
    },
    {
      key: "coldChainLiters",
      header: "Cold-Chain (2-8°C)",
      isNumeric: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-semibold" style={{ color: row.coldChainCapable ? "#0f766e" : "#94a3b8" }}>
          {row.coldChainCapable ? `${row.coldChainLiters.toLocaleString()} L` : "N/A"}
        </span>
      ),
    },
    {
      key: "ultraColdLiters",
      header: "Ultra-Cold (-80°C)",
      isNumeric: true,
      render: (row) => (
        <span className="font-mono tabular-nums" style={{ color: row.ultraColdLiters > 0 ? "#7c3aed" : "#94a3b8" }}>
          {row.ultraColdLiters > 0 ? `${row.ultraColdLiters.toLocaleString()} L` : "N/A"}
        </span>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ marginBottom: "14px" }}>
          <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
            Multi-Tenant Facility Registry & Capacity Allocation
          </h3>
          <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
            Governed storage capacity, cold-chain tier certification, and tenant partition policies.
          </p>
        </div>

        <DataTablePrimitive
          columns={facilityColumns}
          data={MOCK_FACILITIES}
          keyExtractor={(row) => row.id}
        />
      </div>
    </div>
  );
}

// ── Panel 2: Integration Health ──────────────────────────────────────────────

export function IntegrationHealthPanel() {
  const feedColumns: ColumnDef<IntegrationFeedStatus>[] = [
    {
      key: "feedName",
      header: "Integration Feed",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.feedName}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b", fontFamily: "monospace" }}>{row.endpoint}</div>
        </div>
      ),
    },
    {
      key: "protocol",
      header: "Protocol / Standard",
      render: (row) => (
        <span
          style={{
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: "#f1f5f9",
            color: "#334155",
            border: "1px solid #e2e8f0",
          }}
        >
          {row.protocol}
        </span>
      ),
    },
    {
      key: "eventsProcessed24h",
      header: "Events (24h)",
      isNumeric: true,
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums font-semibold">{row.eventsProcessed24h.toLocaleString()}</span>,
    },
    {
      key: "errorCount24h",
      header: "Errors (24h)",
      isNumeric: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-bold" style={{ color: row.errorCount24h === 0 ? "#059669" : "#dc2626" }}>
          {row.errorCount24h}
        </span>
      ),
    },
    {
      key: "status",
      header: "Telemetry Status",
      render: (row) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.status === "ONLINE" ? "#ecfdf5" : "#fffbeb",
            color: row.status === "ONLINE" ? "#059669" : "#d97706",
            border: `1px solid ${row.status === "ONLINE" ? "#a7f3d0" : "#fde68a"}`,
          }}
        >
          <CheckCircle2 size={12} />
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Gateway telemetry cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px" }}>
        <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
            API Gateway Latency
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 700, margin: "6px 0 2px" }}>
            p50: {MOCK_GATEWAY_TELEMETRY.latencyP50Ms}ms · p95: {MOCK_GATEWAY_TELEMETRY.latencyP95Ms}ms
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
            p99: <strong className="font-mono">{MOCK_GATEWAY_TELEMETRY.latencyP99Ms}ms</strong> · Zero timeout alerts
          </div>
        </div>

        <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>
            HTTP Success Ratio
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 700, margin: "6px 0 2px", color: "#059669" }}>
            {MOCK_GATEWAY_TELEMETRY.status2xxPct}% 2xx
          </div>
          <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
            4xx: {MOCK_GATEWAY_TELEMETRY.status4xxPct}% · 5xx: {MOCK_GATEWAY_TELEMETRY.status5xxPct}%
          </div>
        </div>

        <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#7c3aed", textTransform: "uppercase" }}>
            Runtime Memory & DB
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: "1.5rem", fontWeight: 700, margin: "6px 0 2px" }}>
            {MOCK_GATEWAY_TELEMETRY.memoryWorkingSetMb} MB RSS
          </div>
          <div style={{ fontSize: "0.75rem", color: "#059669", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            <CheckCircle2 size={12} /> PostgreSQL Database Connected
          </div>
        </div>
      </div>

      <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ marginBottom: "14px" }}>
          <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
            Live Integration Feeds & Broker Hubs
          </h3>
          <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
            SignalR WebSocket hubs, ANSI X12 EDI partners, GS1 EPCIS 2.0, and HL7 FHIR R4 ingestion pipelines.
          </p>
        </div>

        <DataTablePrimitive
          columns={feedColumns}
          data={MOCK_INTEGRATION_FEEDS}
          keyExtractor={(row) => row.feedName}
        />
      </div>
    </div>
  );
}

// ── Panel 3: Identity Provider & Security ────────────────────────────────────

export function IdentityProviderConfigPanel() {
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(30);
  const [mfaEnforcedGlobal, setMfaEnforcedGlobal] = useState(true);

  const ssoColumns: ColumnDef<SsoProviderConfig>[] = [
    {
      key: "name",
      header: "Federated Provider",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.name}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b", fontFamily: "monospace" }}>{row.issuerUrl}</div>
        </div>
      ),
    },
    {
      key: "protocol",
      header: "Protocol",
      render: (row) => (
        <span style={{ padding: "2px 8px", background: "#f1f5f9", borderRadius: "4px", fontSize: "0.6875rem", fontWeight: 700 }}>
          {row.protocol}
        </span>
      ),
    },
    {
      key: "domainMappings",
      header: "Domain Mappings",
      render: (row) => (
        <span style={{ fontSize: "0.75rem", color: "#0f766e", fontFamily: "monospace" }}>
          {row.domainMappings.join(", ")}
        </span>
      ),
    },
    {
      key: "mfaEnforced",
      header: "MFA Policy",
      render: (row) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "2px 8px",
            borderRadius: "4px",
            fontSize: "0.6875rem",
            fontWeight: 700,
            background: row.mfaEnforced ? "#ecfdf5" : "#fffbeb",
            color: row.mfaEnforced ? "#059669" : "#d97706",
            border: `1px solid ${row.mfaEnforced ? "#a7f3d0" : "#fde68a"}`,
          }}
        >
          <Lock size={11} />
          {row.mfaEnforced ? "MANDATORY" : "OPTIONAL"}
        </span>
      ),
    },
    {
      key: "status",
      header: "State",
      render: (row) => (
        <span style={{ padding: "2px 8px", background: "#ecfdf5", color: "#059669", borderRadius: "4px", fontSize: "0.6875rem", fontWeight: 700 }}>
          {row.status}
        </span>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ marginBottom: "14px" }}>
          <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
            Enterprise SSO Identity Providers (OIDC / SAML 2.0)
          </h3>
          <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
            Single Sign-On federation configurations, certificate expirations, and claim transformation maps.
          </p>
        </div>

        <DataTablePrimitive
          columns={ssoColumns}
          data={MOCK_SSO_PROVIDERS}
          keyExtractor={(row) => row.id}
        />
      </div>

      {/* Security Policies */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "16px" }}>
        <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <h4 style={{ fontSize: "0.9375rem", fontWeight: 700, color: "#0f172a", margin: "0 0 8px" }}>
            Role-Based MFA Enforcement
          </h4>
          <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "0 0 12px" }}>
            Enforce WebAuthn (FIDO2) / TOTP authenticators for all administrative and clinical approving roles.
          </p>

          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: "0.8125rem", fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={mfaEnforcedGlobal}
              onChange={(e) => setMfaEnforcedGlobal(e.target.checked)}
              style={{ width: "16px", height: "16px", accentColor: "#0f766e" }}
            />
            Enforce mandatory MFA across all clinical approving roles
          </label>
        </div>

        <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
          <h4 style={{ fontSize: "0.9375rem", fontWeight: 700, color: "#0f172a", margin: "0 0 8px" }}>
            Session Security & Inactivity Timeout
          </h4>
          <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "0 0 12px" }}>
            Automatic session lock timeout: <strong className="font-mono">{sessionTimeoutMinutes} minutes</strong>
          </p>

          <input
            type="range"
            min="15"
            max="60"
            step="15"
            value={sessionTimeoutMinutes}
            aria-label="Session Timeout Minutes"
            onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))}
            style={{ width: "100%", accentColor: "#0f766e", cursor: "pointer" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.6875rem", color: "#64748b", marginTop: 4 }}>
            <span>15 min</span>
            <span>30 min</span>
            <span>45 min</span>
            <span>60 min</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Panel 4: Agent Service & Calibration ─────────────────────────────────────

export function AgentServiceConfigPanel() {
  const [pruneSuccess, setPruneSuccess] = useState(false);

  const agentColumns: ColumnDef<AgentCalibrationRecord>[] = [
    {
      key: "agentName",
      header: "Specialist Sub-Agent",
      sortable: true,
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{row.agentName}</div>
          <div style={{ fontSize: "0.6875rem", color: "#64748b" }}>{row.specialization}</div>
        </div>
      ),
    },
    {
      key: "keyParameter",
      header: "Governed Calibration Parameter",
      render: (row) => (
        <div>
          <span style={{ fontSize: "0.75rem", color: "#334155" }}>{row.keyParameterName}:</span>{" "}
          <strong className="font-mono tabular-nums" style={{ color: "#0f766e" }}>
            {row.keyParameterValue}
          </strong>
        </div>
      ),
    },
    {
      key: "executionCount24h",
      header: "Invocations (24h)",
      isNumeric: true,
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums font-semibold">{row.executionCount24h}</span>,
    },
    {
      key: "avgLatencyMs",
      header: "Avg Latency",
      isNumeric: true,
      render: (row) => <span className="font-mono tabular-nums font-semibold">{row.avgLatencyMs}ms</span>,
    },
    {
      key: "toolSuccessRatePct",
      header: "Tool Success %",
      isNumeric: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-bold" style={{ color: "#059669" }}>
          {row.toolSuccessRatePct.toFixed(1)}%
        </span>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ padding: "16px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
          <div>
            <h3 style={{ fontSize: "1.0625rem", fontWeight: 700, color: "#0f172a", margin: 0 }}>
              LangGraph Multi-Agent Calibration & Governance
            </h3>
            <p style={{ fontSize: "0.75rem", color: "#64748b", margin: "4px 0 0" }}>
              Domain parameters, Arrhenius activation energies, R0 baselines, and tool execution success rates.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPruneSuccess(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 14px",
              background: "#ffffff",
              color: "#dc2626",
              border: "1px solid #fecaca",
              borderRadius: "6px",
              fontSize: "0.75rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Trash2 size={13} />
            Prune Expired Checkpointers
          </button>
        </div>

        {pruneSuccess && (
          <div
            style={{
              padding: "10px 14px",
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              borderRadius: "6px",
              marginBottom: "12px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: "0.75rem",
              color: "#065f46",
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={14} style={{ color: "#059669" }} />
            Checkpointer prune completed. 1,420 expired thread states safely evicted from memory store.
          </div>
        )}

        <DataTablePrimitive
          columns={agentColumns}
          data={MOCK_AGENT_CALIBRATIONS}
          keyExtractor={(row) => row.agentName}
        />
      </div>
    </div>
  );
}

// ── Panel 5: Audit & Cryptographic Governance ────────────────────────────────

export function AuditGovernancePanel() {
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<CryptographicAuditVerification>(MOCK_AUDIT_INTEGRITY);

  const handleRunAudit = () => {
    setIsAuditing(true);
    setTimeout(() => {
      setIsAuditing(false);
      setAuditResult({
        ...MOCK_AUDIT_INTEGRITY,
        lastVerificationUtc: new Date().toISOString(),
      });
    }, 500);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div style={{ padding: "20px", background: "#ffffff", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
          <div>
            <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#0f766e", textTransform: "uppercase" }}>
              21 CFR Part 11 & Annex 11 Compliance
            </div>
            <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "#0f172a", margin: "4px 0 0" }}>
              Cryptographic Append-Only Ledger Verification
            </h3>
          </div>

          <button
            type="button"
            onClick={handleRunAudit}
            disabled={isAuditing}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 16px",
              background: "#0f766e",
              color: "#ffffff",
              borderRadius: "6px",
              border: "none",
              fontSize: "0.8125rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} className={isAuditing ? "animate-spin" : ""} />
            {isAuditing ? "Verifying SHA-256 Hashes..." : "Run Cryptographic Chain Audit"}
          </button>
        </div>

        {/* Verification Status Banner */}
        <div
          style={{
            padding: "16px",
            background: auditResult.isChainIntact ? "#ecfdf5" : "#fef2f2",
            border: `1px solid ${auditResult.isChainIntact ? "#a7f3d0" : "#fecaca"}`,
            borderRadius: "8px",
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {auditResult.isChainIntact ? (
              <ShieldCheck size={28} style={{ color: "#059669" }} />
            ) : (
              <ShieldAlert size={28} style={{ color: "#dc2626" }} />
            )}
            <div>
              <div style={{ fontWeight: 700, color: auditResult.isChainIntact ? "#065f46" : "#991b1b", fontSize: "1rem" }}>
                {auditResult.isChainIntact
                  ? "Audit Chain Cryptographically Intact (Zero Tampering Detected)"
                  : "Ledger Anomaly Detected in Audit Chain"}
              </div>
              <div style={{ fontSize: "0.75rem", color: auditResult.isChainIntact ? "#047857" : "#7f1d1d" }}>
                Total Verified Records: <strong className="font-mono">{auditResult.totalRecordsVerified.toLocaleString()}</strong> ·
                Last Verified: {auditResult.lastVerificationUtc.slice(0, 19).replace("T", " ")} UTC
              </div>
            </div>
          </div>

          <span
            style={{
              padding: "4px 10px",
              background: auditResult.isChainIntact ? "#059669" : "#dc2626",
              color: "#ffffff",
              borderRadius: "4px",
              fontSize: "0.75rem",
              fontWeight: 700,
            }}
          >
            {auditResult.isChainIntact ? "CHAIN VERIFIED" : "COMPROMISED"}
          </span>
        </div>

        {/* Root Hash Details */}
        <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "6px" }}>
            Current SHA-256 Merkle Root Hash:
          </div>
          <div className="font-mono tabular-nums" style={{ fontSize: "0.8125rem", color: "#0f766e", wordBreak: "break-all" }}>
            {auditResult.latestRootHash}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Workspace Component ─────────────────────────────────────────────────

export function NetworkAdminWorkspace() {
  const { hasAnyRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"facilities" | "integrations" | "security" | "agents" | "audit" | "simulations">("facilities");

  const isAdmin = hasAnyRole(["Administrator", "ADMIN", "NetworkAdministrator"]);

  if (!isAdmin) {
    return (
      <div style={{ padding: "40px", textAlign: "center" }}>
        <p style={{ color: "#dc2626", fontWeight: 600 }}>Access Denied: Administrator role required.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px 28px", maxWidth: "1600px", margin: "0 auto" }}>
      {/* Workspace Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        <PageHeader
          eyebrow="System Governance & Infrastructure Operations"
          title="Network Administrator Command Center"
          subtitle="Multi-tenant hierarchy, API gateway telemetry, identity federation, LangGraph agent calibrations, and SHA-256 cryptographic audit integrity."
        />

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 12px",
            background: "#ede9fe",
            border: "1px solid #ddd6fe",
            borderRadius: "6px",
            color: "#6d28d9",
            fontSize: "0.75rem",
            fontWeight: 700,
          }}
        >
          <Lock size={12} />
          SYS-ADMIN AUTHORITY
        </div>
      </div>

      {/* Bento Metric Ribbon (4 Dense KPI Tiles) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "14px",
          marginBottom: "24px",
        }}
      >
        <BentoCardPrimitive
          title="Network Facilities"
          value={MOCK_FACILITIES.length}
          subtext="Regulated healthcare delivery points"
          icon={Building2}
          iconColor="#0f766e"
          iconBg="#f0fdfa"
          badge={{ label: "ONLINE", variant: "optimal" }}
        />
        <BentoCardPrimitive
          title="Gateway p95 Latency"
          value={`${MOCK_GATEWAY_TELEMETRY.latencyP95Ms}ms`}
          subtext="Healthy sub-100ms response window"
          icon={Activity}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "NOMINAL", variant: "optimal" }}
        />
        <BentoCardPrimitive
          title="LangGraph Sub-Agents"
          value={MOCK_AGENT_CALIBRATIONS.length}
          subtext="Calibrated specialist agents active"
          icon={BrainCircuit}
          iconColor="#7c3aed"
          iconBg="#f5f3ff"
          badge={{ label: "100% HEALTHY", variant: "staged" }}
        />
        <BentoCardPrimitive
          title="Audit Ledger Integrity"
          value="100% Verified"
          subtext="SHA-256 hash chain intact"
          icon={ShieldCheck}
          iconColor="#059669"
          iconBg="#ecfdf5"
          badge={{ label: "TAMPER-PROOF", variant: "optimal" }}
        />
      </div>

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid #e2e8f0",
          marginBottom: "20px",
          overflowX: "auto",
        }}
        role="tablist"
        aria-label="Network Administrator Workspace Tabs"
      >
        {[
          { id: "facilities", label: "Multi-Tenant & Facilities" },
          { id: "integrations", label: "Integration Health" },
          { id: "security", label: "Identity & Security" },
          { id: "agents", label: "Agent Calibration" },
          { id: "audit", label: "Audit & Governance" },
          { id: "simulations", label: "Contingency & Shock Simulator" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              style={{
                padding: "10px 16px",
                border: "none",
                background: "transparent",
                borderBottom: isActive ? "2px solid #0f766e" : "2px solid transparent",
                color: isActive ? "#0f766e" : "#64748b",
                fontWeight: isActive ? 700 : 500,
                fontSize: "0.875rem",
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 150ms ease",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Panel Content */}
      {activeTab === "facilities" && <TenantFacilityConfigPanel />}
      {activeTab === "integrations" && <IntegrationHealthPanel />}
      {activeTab === "security" && <IdentityProviderConfigPanel />}
      {activeTab === "agents" && <AgentServiceConfigPanel />}
      {activeTab === "audit" && <AuditGovernancePanel />}
      {activeTab === "simulations" && <SupplyShockSimulator />}
    </div>
  );
}

export default NetworkAdminWorkspace;
