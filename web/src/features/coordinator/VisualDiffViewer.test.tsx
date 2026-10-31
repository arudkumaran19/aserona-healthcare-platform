import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { VisualDiffViewer, type StagedManifestView } from "./VisualDiffViewer";

describe("Phase 10: VisualDiffViewer (Staged Operational Change Manifest)", () => {
  const sampleManifest: StagedManifestView = {
    manifestId: "ocm-test-12345",
    targetType: "STOCK_TRANSFER",
    entityId: "TR-9001",
    summary: "Emergency reallocation of 250 units Paracetamol 500mg from Kandy to Colombo",
    sha256Hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    jurisdiction: "SL_NMRA",
    requiresDualSignature: true,
    requiredSignatoryRoles: ["FacilityManager", "PharmacistInCharge"],
    fieldDeltas: [
      {
        fieldName: "status",
        previousValue: "DRAFT",
        proposedValue: "APPROVED_STAGE_2",
      },
      {
        fieldName: "quantity",
        previousValue: 100,
        proposedValue: 250,
        unit: "vials",
      },
      {
        fieldName: "is_dispatched",
        previousValue: false,
        proposedValue: true,
      },
    ],
  };

  it("renders Staged Manifest header, target type, and summary", () => {
    render(<VisualDiffViewer manifest={sampleManifest} />);

    expect(screen.getByText("Staged Operational Change Manifest")).toBeInTheDocument();
    expect(screen.getByText("STOCK_TRANSFER")).toBeInTheDocument();
    expect(
      screen.getByText("Emergency reallocation of 250 units Paracetamol 500mg from Kandy to Colombo")
    ).toBeInTheDocument();
  });

  it("displays SHA-256 seal and truncated hash snippet", () => {
    render(<VisualDiffViewer manifest={sampleManifest} />);

    expect(screen.getByText(/SHA: e3b0c44298/i)).toBeInTheDocument();
  });

  it("renders before vs after field deltas with formatting", () => {
    render(<VisualDiffViewer manifest={sampleManifest} />);

    expect(screen.getByText("status")).toBeInTheDocument();
    expect(screen.getByText("DRAFT")).toBeInTheDocument();
    expect(screen.getByText("APPROVED_STAGE_2")).toBeInTheDocument();

    expect(screen.getByText("quantity")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText("250")).toBeInTheDocument();

    expect(screen.getByText("FALSE")).toBeInTheDocument();
    expect(screen.getByText("TRUE")).toBeInTheDocument();
  });

  it("indicates dual signature requirement and triggers authorization callback", () => {
    const onAuthorize = vi.fn();
    render(<VisualDiffViewer manifest={sampleManifest} onAuthorize={onAuthorize} />);

    expect(
      screen.getByText(/Dual Sign-off Required: FacilityManager & PharmacistInCharge/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Profile: SL_NMRA/i)).toBeInTheDocument();

    const authBtn = screen.getByRole("button", { name: /Review & Authorize Staged Mutation/i });
    expect(authBtn).toBeInTheDocument();

    fireEvent.click(authBtn);
    expect(onAuthorize).toHaveBeenCalledWith("ocm-test-12345");
  });
});

