import React from "react";
import { useAuth } from "../features/auth/AuthContext";
import { OverviewDashboard } from "../features/overview/OverviewDashboard";

/**
 * Main Operational Dashboard Page
 * Renders the central Operational Overview Dashboard (Requirement R3)
 * with role-based workspace switching and cross-network telemetry.
 */
export function DashboardPage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <div style={{ textAlign: "center" }}>
          <div className="spinner mb-3" style={{ margin: "0 auto" }} />
          <p style={{ color: "var(--text-secondary)", fontSize: "var(--text-sm)" }}>Loading Aserona workspace…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh" }}>
        <p style={{ color: "var(--color-danger-600)", fontWeight: 600 }}>Unauthorized: please sign in.</p>
      </div>
    );
  }

  return <OverviewDashboard />;
}

export default DashboardPage;
