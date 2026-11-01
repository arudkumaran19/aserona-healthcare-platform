/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { SupplyShockSimulator } from "./SupplyShockSimulator";
import { RegulatoryAccreditationPavilion } from "./RegulatoryAccreditationPavilion";
import { OperationalTelemetryRibbon } from "./OperationalTelemetryRibbon";
import { LifecycleStepper } from "../tracking/LifecycleStepper";
import { ThermalCorridorWidget } from "../tracking/ThermalCorridorWidget";
import { ToastProvider } from "../Toast";

describe("Sprint 2 UI/UX Components: Simulator, Accreditation, Radar", () => {
  describe("SupplyShockSimulator Component", () => {
    it("renders heading, scenario options, and shock slider", () => {
      render(
        <ToastProvider>
          <SupplyShockSimulator />
        </ToastProvider>
      );

      expect(
        screen.getByRole("region", { name: /Live Supply Shock Simulator/i })
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Regional Supply Shock & Autonomous Orchestration Simulator/i)
      ).toBeInTheDocument();
      expect(screen.getByText(/Dengue Outbreak Surge/i)).toBeInTheDocument();
      expect(screen.getByText(/API Factory Interruption/i)).toBeInTheDocument();
    });

    it("switches scenarios and updates medicine context", () => {
      render(
        <ToastProvider>
          <SupplyShockSimulator />
        </ToastProvider>
      );

      const antibioticBtn = screen.getByRole("button", { name: /API Factory Interruption/i });
      fireEvent.click(antibioticBtn);
      expect(screen.getByText(/Pediatric Amoxicillin 250mg\/5mL/i)).toBeInTheDocument();
    });

    it("triggers autonomous mitigation and displays restored state with toast", () => {
      render(
        <ToastProvider>
          <SupplyShockSimulator />
        </ToastProvider>
      );

      const mitigateBtn = screen.getByRole("button", {
        name: /Apply Autonomous Redistribution & Restore Buffer/i,
      });
      fireEvent.click(mitigateBtn);

      expect(
        screen.getByText(/Buffer restored to safe clinical operating runway/i)
      ).toBeInTheDocument();
    });
  });

  describe("RegulatoryAccreditationPavilion Component", () => {
    it("renders international compliance frameworks: FDA, EMA, WHO, GS1", () => {
      render(<RegulatoryAccreditationPavilion />);

      expect(screen.getByText(/Drug Supply Chain Security Act \(DSCSA\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Falsified Medicines Directive \(EU FMD\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Good Distribution Practices \(WHO GDP\)/i)).toBeInTheDocument();
      expect(screen.getByText(/GS1 Healthcare Standards/i)).toBeInTheDocument();
      expect(screen.getByText(/21 CFR Part 11 & EU Annex 11/i)).toBeInTheDocument();
    });
  });

  describe("OperationalTelemetryRibbon Component", () => {
    it("renders live streaming operational statistics and authoritative status", () => {
      render(<OperationalTelemetryRibbon />);

      expect(screen.getByText(/Authoritative Ledger: Live/i)).toBeInTheDocument();
      expect(screen.getByText(/45,820/i)).toBeInTheDocument();
      expect(screen.getByText(/Vials Monitored Across Networks/i)).toBeInTheDocument();
      expect(screen.getByText(/99\.98%/i)).toBeInTheDocument();
    });
  });

  describe("LifecycleStepper Component", () => {
    it("highlights current stage correctly based on transfer status", () => {
      render(<LifecycleStepper currentStatus="InTransit" />);

      expect(screen.getByText(/Stage 5 of 7: In Active Transit/i)).toBeInTheDocument();
      expect(screen.getByText(/GS1 EPCIS 2\.0 Chain-of-Custody Lifecycle/i)).toBeInTheDocument();
    });

    it("handles delivered stage", () => {
      render(<LifecycleStepper currentStatus="Delivered" />);

      expect(screen.getByText(/Stage 6 of 7: Dock Received/i)).toBeInTheDocument();
    });
  });

  describe("ThermalCorridorWidget Component", () => {
    it("displays optimal green cold-chain telemetry within 2.0°C - 8.0°C", () => {
      render(
        <ThermalCorridorWidget temperature={4.2} minTemp={2.0} maxTemp={8.0} excursionCount={0} />
      );

      expect(screen.getByText("4.2°C")).toBeInTheDocument();
      expect(screen.getByText(/Optimal Range/i)).toBeInTheDocument();
      expect(screen.getByText(/WHO GDP Validated/i)).toBeInTheDocument();
    });

    it("displays excursion warning when temperature breaches corridor", () => {
      render(
        <ThermalCorridorWidget temperature={9.4} minTemp={2.0} maxTemp={8.0} excursionCount={2} />
      );

      expect(screen.getByText("9.4°C")).toBeInTheDocument();
      expect(screen.getByText(/Thermal Excursion Alert/i)).toBeInTheDocument();
    });
  });
});

