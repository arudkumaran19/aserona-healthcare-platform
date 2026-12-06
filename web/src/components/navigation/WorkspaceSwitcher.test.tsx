import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

const mockNavigate = vi.fn();
const mockLocation = { pathname: "/dashboard" };
const mockUseAuth = vi.fn();

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => mockLocation,
}));

vi.mock("../../features/auth/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("WorkspaceSwitcher Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders trigger button with active workspace for an administrator", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    expect(trigger).toBeInTheDocument();
    expect(screen.getByText("Operational Overview")).toBeInTheDocument();
  });

  it("filters out unauthorized workspaces for a single-role user (e.g. FacilityManager)", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "manager@hospital.org", roles: ["FacilityManager"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    fireEvent.click(trigger);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByText("Operational Overview")).toBeInTheDocument();
    expect(within(listbox).getByText("Facility Manager")).toBeInTheDocument();

    // Should NOT see Network Administrator
    expect(within(listbox).queryByText("Network Administrator")).not.toBeInTheDocument();
  });

  it("shows Network Administrator for Administrator role", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    fireEvent.click(trigger);

    expect(screen.getByText("Network Administrator")).toBeInTheDocument();
    expect(screen.getByText("SYS-ADMIN")).toBeInTheDocument();
  });

  it("navigates to selected workspace when clicked", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    fireEvent.click(trigger);

    const pharmacistOption = screen.getByText("Pharmacist & Store Pro");
    fireEvent.click(pharmacistOption);

    expect(mockNavigate).toHaveBeenCalledWith("/workspaces/pharmacist");
  });

  it("supports keyboard navigation with Escape closing the listbox", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    fireEvent.click(trigger);

    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("renders trigger and options with visible focus classes and no inline outline none", () => {
    mockUseAuth.mockReturnValue({
      user: { email: "admin@aserona.com", roles: ["Administrator"] },
    });

    render(<WorkspaceSwitcher />);

    const trigger = screen.getByRole("button", { name: /select operational workspace/i });
    expect(trigger.className).toContain("focus-visible:ring-2");
    expect(trigger.style.outline).toBe("");

    fireEvent.click(trigger);
    const options = screen.getAllByRole("option");
    expect(options[0].className).toContain("focus-visible:ring-2");
    expect(options[0].style.outline).toBe("");
  });
});
