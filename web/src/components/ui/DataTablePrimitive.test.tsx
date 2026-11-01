/** @vitest-environment jsdom */
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { DataTablePrimitive, ColumnDef } from "./DataTablePrimitive";
import { BentoCardPrimitive } from "./BentoCardPrimitive";
import { Pill, Activity } from "lucide-react";

interface TestItem {
  id: string;
  name: string;
  code: string;
  usableStock: number;
  dos: number;
}

const TEST_COLUMNS: ColumnDef<TestItem>[] = [
  { key: "name", header: "Pharmaceutical Name", sortable: true },
  { key: "code", header: "Medicine Code", width: 120 },
  {
    key: "usableStock",
    header: "Usable Stock (S_usable)",
    isNumeric: true,
    sortable: true,
    tooltip: "Authoritative physical balance available for immediate hospital dispensing.",
  },
  {
    key: "dos",
    header: "Days of Supply (DoS)",
    isNumeric: true,
    sortable: true,
    render: (row) => `${row.dos.toFixed(1)} days`,
  },
];

const TEST_DATA: TestItem[] = [
  { id: "1", name: "Amoxicillin 500mg", code: "MED-001", usableStock: 1200, dos: 14.5 },
  { id: "2", name: "Paracetamol 500mg", code: "MED-002", usableStock: 450, dos: 3.2 },
  { id: "3", name: "Insulin Regular 100IU", code: "MED-003", usableStock: 280, dos: 5.8 },
];

describe("Sprint 3 Core Operations UI Primitives", () => {
  describe("DataTablePrimitive Component", () => {
    it("renders table with data, headers, and density toggles", () => {
      render(
        <DataTablePrimitive
          columns={TEST_COLUMNS}
          data={TEST_DATA}
          keyExtractor={(item) => item.id}
        />
      );

      expect(screen.getByText("Pharmaceutical Name")).toBeInTheDocument();
      expect(screen.getByText("Amoxicillin 500mg")).toBeInTheDocument();
      expect(screen.getByText("Paracetamol 500mg")).toBeInTheDocument();
      expect(screen.getByText("Row Density:")).toBeInTheDocument();
    });

    it("switches row density dynamically", () => {
      render(
        <DataTablePrimitive
          columns={TEST_COLUMNS}
          data={TEST_DATA}
          keyExtractor={(item) => item.id}
        />
      );

      const compactBtn = screen.getByRole("button", { name: /compact/i });
      fireEvent.click(compactBtn);
      expect(compactBtn).toHaveAttribute("aria-pressed", "true");
    });

    it("sorts table data on column header click", () => {
      render(
        <DataTablePrimitive
          columns={TEST_COLUMNS}
          data={TEST_DATA}
          keyExtractor={(item) => item.id}
        />
      );

      const nameHeader = screen.getByText("Pharmaceutical Name");
      fireEvent.click(nameHeader);

      const cells = screen.getAllByRole("cell");
      // First row should have Amoxicillin alphabetically
      expect(cells[0]).toHaveTextContent("Amoxicillin 500mg");

      // Click again for descending sort
      fireEvent.click(nameHeader);
      const reorderedCells = screen.getAllByRole("cell");
      expect(reorderedCells[0]).toHaveTextContent("Paracetamol 500mg");
    });

    it("renders empty state with Stripe call-and-response when data is empty", () => {
      const handleAction = vi.fn();
      render(
        <DataTablePrimitive
          columns={TEST_COLUMNS}
          data={[]}
          keyExtractor={(item) => item.id}
          emptyTitle="No pharmaceutical inventory items found."
          emptyDescription="Add a new medicine record or receive inbound stock to populate this register."
          emptyActionLabel="Register new medicine"
          onEmptyAction={handleAction}
        />
      );

      expect(screen.getByText("No pharmaceutical inventory items found.")).toBeInTheDocument();
      const actionBtn = screen.getByRole("button", { name: /Register new medicine/i });
      fireEvent.click(actionBtn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });
  });

  describe("BentoCardPrimitive Component", () => {
    it("renders KPI metric, subtext, trend, and badge", () => {
      render(
        <BentoCardPrimitive
          title="Clinical Stockout Vulnerability"
          value="2 Facilities"
          subtext="Contingency buffer breached"
          icon={Activity}
          trend={{ direction: "down", label: "-12% vs last week", isPositive: true }}
          badge={{ label: "Monitored", variant: "optimal" }}
          tooltip="Hospitals with active medicine inventory below safe operating thresholds."
        />
      );

      expect(screen.getByText("Clinical Stockout Vulnerability")).toBeInTheDocument();
      expect(screen.getByText("2 Facilities")).toBeInTheDocument();
      expect(screen.getByText("Contingency buffer breached")).toBeInTheDocument();
      expect(screen.getByText("-12% vs last week")).toBeInTheDocument();
      expect(screen.getByText("Monitored")).toBeInTheDocument();
    });
  });
});

