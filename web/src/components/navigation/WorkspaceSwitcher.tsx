/**
 * Role-Based Workspace Switcher Component
 * Enables quick switching between Operational Overview and authorized role workspaces.
 * Strictly enforces backend role permissions and WCAG 2.2 AA accessibility.
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";
import {
  LayoutDashboard,
  Building2,
  Pill,
  Briefcase,
  Truck,
  ShieldAlert,
  ChevronDown,
  Check,
  Sparkles,
} from "lucide-react";

export interface WorkspaceOption {
  id: string;
  name: string;
  path: string;
  roleDescription: string;
  badge?: string;
  icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
  allowedRoles: string[];
}

export const WORKSPACE_REGISTRY: WorkspaceOption[] = [
  {
    id: "overview",
    name: "Operational Overview",
    path: "/dashboard",
    roleDescription: "Executive cross-network operational telemetry",
    icon: LayoutDashboard,
    allowedRoles: ["*"],
  },
  {
    id: "facility-manager",
    name: "Facility Manager",
    path: "/workspaces/facility-manager",
    roleDescription: "Inventory position, buffer breaches & donor retention",
    icon: Building2,
    allowedRoles: ["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"],
  },
  {
    id: "pharmacist",
    name: "Pharmacist & Store Pro",
    path: "/workspaces/pharmacist",
    roleDescription: "Lot expiry, cold-chain incidents & recall containment",
    icon: Pill,
    allowedRoles: ["Administrator", "ADMIN", "Pharmacist", "StoreOfficer", "OperationalStaff", "STORE_OFFICER", "StoreOperator"],
  },
  {
    id: "procurement",
    name: "Procurement Executive",
    path: "/workspaces/procurement",
    roleDescription: "Supplier performance, OTIF, HHI & dual-sourcing splits",
    icon: Briefcase,
    allowedRoles: ["Administrator", "ADMIN", "SupplierOfficer", "SUPPLIER_OFFICER", "ProcurementExecutive", "ProcurementManager"],
  },
  {
    id: "logistics",
    name: "Logistics Coordinator",
    path: "/workspaces/logistics",
    roleDescription: "Active shipments, route optimization & eco-payloads",
    icon: Truck,
    allowedRoles: ["Administrator", "ADMIN", "LogisticsCoordinator", "TransfersOfficer", "OperationalStaff", "FacilityManager", "FACILITY_MANAGER"],
  },
  {
    id: "network-admin",
    name: "Network Administrator",
    path: "/workspaces/network-admin",
    roleDescription: "Multi-tenant, integration health, IdP, agents & audit",
    badge: "SYS-ADMIN",
    icon: ShieldAlert,
    allowedRoles: ["Administrator", "ADMIN", "NetworkAdministrator"],
  },
];

interface WorkspaceSwitcherProps {
  className?: string;
}

export function WorkspaceSwitcher({ className }: WorkspaceSwitcherProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<(HTMLDivElement | null)[]>([]);

  const userRoles = user?.roles ?? [];

  // Filter workspaces based on current user roles
  const availableWorkspaces = WORKSPACE_REGISTRY.filter((ws) => {
    if (ws.allowedRoles.includes("*")) return true;
    return ws.allowedRoles.some((role) => userRoles.includes(role));
  });

  // Determine current active workspace based on current pathname
  const activeWorkspace =
    availableWorkspaces.find((ws) => {
      if (ws.path === "/dashboard" && (location.pathname === "/dashboard" || location.pathname === "/overview")) {
        return true;
      }
      return location.pathname.startsWith(ws.path);
    }) ?? availableWorkspaces[0];

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const selectWorkspace = useCallback(
    (ws: WorkspaceOption) => {
      setIsOpen(false);
      navigate(ws.path);
      buttonRef.current?.focus();
    },
    [navigate]
  );

  // Keyboard navigation inside listbox
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setIsOpen(true);
        setHighlightedIndex(0);
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = prev < availableWorkspaces.length - 1 ? prev + 1 : 0;
          optionsRef.current[next]?.focus();
          return next;
        });
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((prev) => {
          const next = prev > 0 ? prev - 1 : availableWorkspaces.length - 1;
          optionsRef.current[next]?.focus();
          return next;
        });
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < availableWorkspaces.length) {
          selectWorkspace(availableWorkspaces[highlightedIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        setIsOpen(false);
        buttonRef.current?.focus();
        break;
      case "Tab":
        setIsOpen(false);
        break;
    }
  };

  const ActiveIcon = activeWorkspace ? activeWorkspace.icon : LayoutDashboard;

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: "relative", display: "inline-block" }}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Select operational workspace. Current: ${activeWorkspace?.name ?? "Workspace"}`}
        className="workspace-switcher-trigger focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 12px",
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: "8px",
          color: "#0f172a",
          fontSize: "0.8125rem",
          fontWeight: 600,
          cursor: "pointer",
          boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
          transition: "all 150ms ease",
        }}
      >
        <div
          style={{
            width: "20px",
            height: "20px",
            borderRadius: "5px",
            background: "#f1f5f9",
            color: "#0f766e",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <ActiveIcon size={14} />
        </div>

        <span style={{ whiteSpace: "nowrap" }}>{activeWorkspace?.name ?? "Select Workspace"}</span>

        {activeWorkspace?.badge && (
          <span
            style={{
              padding: "1px 6px",
              background: "#ede9fe",
              color: "#6d28d9",
              borderRadius: "4px",
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.03em",
            }}
          >
            {activeWorkspace.badge}
          </span>
        )}

        <ChevronDown
          size={14}
          style={{
            color: "#64748b",
            transition: "transform 150ms ease",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Available operational workspaces"
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            width: "320px",
            maxHeight: "380px",
            overflowY: "auto",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
            padding: "6px",
            zIndex: 100,
          }}
        >
          <div
            style={{
              padding: "6px 10px 8px",
              borderBottom: "1px solid #f1f5f9",
              marginBottom: "4px",
            }}
          >
            <div
              style={{
                fontSize: "0.6875rem",
                fontWeight: 700,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                display: "flex",
                alignItems: "center",
                gap: "4px",
              }}
            >
              <Sparkles size={11} style={{ color: "#0d9488" }} />
              Operational Workspaces
            </div>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
              Switch domain context with role-governed authorization
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {availableWorkspaces.map((ws, idx) => {
              const Icon = ws.icon;
              const isSelected = activeWorkspace?.id === ws.id;
              const isHighlighted = highlightedIndex === idx;

              return (
                <div
                  key={ws.id}
                  ref={(el) => {
                    optionsRef.current[idx] = el;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                  onClick={() => selectWorkspace(ws)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className="workspace-option focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "10px",
                    padding: "8px 10px",
                    borderRadius: "6px",
                    cursor: "pointer",
                    background: isSelected ? "#f0fdfa" : isHighlighted ? "#f8fafc" : "transparent",
                    border: isSelected ? "1px solid #ccfbf1" : "1px solid transparent",
                    transition: "all 120ms ease",
                  }}
                >
                  <div
                    style={{
                      width: "28px",
                      height: "28px",
                      borderRadius: "6px",
                      background: isSelected ? "#0d9488" : "#f1f5f9",
                      color: isSelected ? "#ffffff" : "#475569",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      marginTop: "1px",
                    }}
                  >
                    <Icon size={15} />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "6px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.8125rem",
                          fontWeight: isSelected ? 700 : 600,
                          color: isSelected ? "#0f766e" : "#0f172a",
                        }}
                      >
                        {ws.name}
                      </span>
                      {ws.badge && (
                        <span
                          style={{
                            padding: "1px 5px",
                            background: "#f5f3ff",
                            color: "#7c3aed",
                            borderRadius: "4px",
                            fontSize: "0.625rem",
                            fontWeight: 700,
                          }}
                        >
                          {ws.badge}
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: "0.6875rem",
                        color: "#64748b",
                        lineHeight: 1.3,
                        marginTop: "2px",
                      }}
                    >
                      {ws.roleDescription}
                    </div>
                  </div>

                  {isSelected && (
                    <Check
                      size={14}
                      style={{
                        color: "#0d9488",
                        flexShrink: 0,
                        marginTop: "4px",
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkspaceSwitcher;

