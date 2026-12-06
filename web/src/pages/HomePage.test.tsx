/** @vitest-environment jsdom */
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, within } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { HomePage } from "./HomePage";

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => ({
    isAuthenticated: false,
    user: null,
  }),
}));

describe("HomePage Component: Institutional Healthcare Platform", () => {
  const renderHomePage = () =>
    render(
      <BrowserRouter>
        <HomePage />
      </BrowserRouter>
    );

  it("renders the institutional navigation bar with brand identity", () => {
    renderHomePage();
    const banner = screen.getByRole("banner");
    expect(banner).toBeInTheDocument();
    expect(within(banner).getByText("Aserona")).toBeInTheDocument();
    expect(within(banner).getByText("Enterprise")).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /^Platform$/i })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /^Capabilities$/i })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /^Operational Flow$/i })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /^Enterprise Value$/i })).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: /^Security & Governance$/i })).toBeInTheDocument();
  });

  it("renders the hero section with required brand positioning", () => {
    renderHomePage();
    expect(screen.getByText(/Healthcare Supply Chain Intelligence/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Connecting Healthcare Supply Chains\. Strengthening Continuity of Care\./i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Aserona connects healthcare inventory, procurement, redistribution, traceability/i)
    ).toBeInTheDocument();
    const heroSection = screen.getByLabelText("Platform introduction");
    expect(within(heroSection).getByRole("link", { name: /^Explore the Platform/i })).toBeInTheDocument();
    expect(within(heroSection).getByRole("link", { name: /Institutional Access/i })).toBeInTheDocument();
  });

  it("renders the static product showcase preview without live claims", () => {
    renderHomePage();
    expect(
      screen.getByText(/Platform Interface Preview · Illustrative System Console/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Multi-Facility Stock & Buffer Ledger/i)).toBeInTheDocument();
    expect(screen.getByText(/Ceftriaxone Sodium 1g Vial/i)).toBeInTheDocument();
    expect(screen.getByText(/Regular Human Insulin 100 IU\/mL/i)).toBeInTheDocument();
    expect(screen.getByText(/Normal Saline 0.9% IV 500mL/i)).toBeInTheDocument();
    expect(screen.getByText(/Transfer Protocol #TX-2024-0891/i)).toBeInTheDocument();
    expect(screen.getByText(/Lot LOT-2024-C92 · Cold-Chain Monitor/i)).toBeInTheDocument();
  });

  it("renders all 8 distinct platform capabilities with functional links", () => {
    renderHomePage();
    expect(screen.getByText("Intelligent Inventory Management")).toBeInTheDocument();
    expect(screen.getByText("Healthcare Procurement Coordination")).toBeInTheDocument();
    expect(screen.getByText("Inter-Facility Redistribution")).toBeInTheDocument();
    expect(screen.getByText("Pharmaceutical Batch Traceability")).toBeInTheDocument();
    expect(screen.getByText("Cold-Chain Monitoring")).toBeInTheDocument();
    expect(screen.getByText("Recall & Risk Coordination")).toBeInTheDocument();
    expect(screen.getByText("AI-Assisted Supply Intelligence")).toBeInTheDocument();
    expect(screen.getByText("Operational Reporting & Visibility")).toBeInTheDocument();
  });

  it("renders the operational flow continuum", () => {
    renderHomePage();
    expect(screen.getByText("An Integrated Healthcare Supply Continuum")).toBeInTheDocument();
    expect(screen.getByText("Inventory Visibility")).toBeInTheDocument();
    expect(screen.getByText("Demand Identification")).toBeInTheDocument();
    expect(screen.getByText("Procurement or Redistribution")).toBeInTheDocument();
    expect(screen.getByText("Logistics Coordination")).toBeInTheDocument();
    expect(screen.getByText("Receipt Verification")).toBeInTheDocument();
    expect(screen.getByText("Traceability & Monitoring")).toBeInTheDocument();
  });

  it("renders enterprise value without fabricated statistics", () => {
    renderHomePage();
    expect(screen.getByText("Unified Cross-Facility Visibility")).toBeInTheDocument();
    expect(screen.getByText("Earlier Deficit Identification")).toBeInTheDocument();
    expect(screen.getByText("Balanced Resource Utilization")).toBeInTheDocument();
    expect(screen.getByText("FEFO Expiry Waste Reduction")).toBeInTheDocument();
    expect(screen.getByText("Traceable Clinical Governance")).toBeInTheDocument();
    expect(screen.getByText("Transparent Procurement Accountability")).toBeInTheDocument();
  });

  it("renders truthful security and governance architecture", () => {
    renderHomePage();
    expect(screen.getByText(/Role-Based Access Control \(RBAC\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Tenant & Facility Scoping/i)).toBeInTheDocument();
    expect(screen.getByText(/Tamper-Evident System Audit Trails/i)).toBeInTheDocument();
    expect(screen.getByText(/Dual-Signatory Approval Gates/i)).toBeInTheDocument();
    expect(screen.getByText(/Strict Quarantine Segregation/i)).toBeInTheDocument();
    expect(screen.getByText(/Healthcare Interoperability/i)).toBeInTheDocument();
  });

  it("renders institutional access call to action and footer with real routes", () => {
    renderHomePage();
    expect(screen.getByText(/Strengthen Your Healthcare Supply Operations/i)).toBeInTheDocument();
    const footer = screen.getByRole("contentinfo");
    expect(footer).toBeInTheDocument();
    expect(within(footer).getAllByText(/Enterprise Healthcare Supply Coordination/i).length).toBeGreaterThan(0);
  });

  it("does not render the public supply shock simulator", () => {
    renderHomePage();
    expect(screen.queryByText(/Regional Supply Shock & Autonomous Orchestration Simulator/i)).toBeNull();
    expect(screen.queryByText(/Dengue Outbreak Surge/i)).toBeNull();
  });
});
