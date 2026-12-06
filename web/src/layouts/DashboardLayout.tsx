import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { MfaSetupModal } from "../features/auth/MfaSetupModal";
import { ActiveSessionsModal } from "../features/auth/ActiveSessionsModal";
import {
  LayoutDashboard,
  Pill,
  PackagePlus,
  CalendarCheck,
  Building2,
  ClipboardList,
  Activity,
  AlertTriangle,
  TrendingUp,
  LineChart,
  BadgeCheck,
  GitBranch,
  User,
  Users,
  LogOut,
  ChevronDown,
  Menu,
  X,
  Sparkles,
  Loader2,
  ArrowRightLeft,
  Clock,
  ShieldCheck,
  BrainCircuit,
  PanelLeftClose,
  PanelLeft,
  Truck,
  Network,
  Search,
  Key,
  Laptop,
} from "lucide-react";
import { useProcurementAgent } from "../features/procurement/ProcurementAgentContext";
import { FloatingAIAssistant } from "../features/coordinator/FloatingAIAssistant";
import { NotificationBell } from "../features/notifications/NotificationBell";
import { CommandPalette } from "../components/ui/CommandPalette";
import { WorkspaceSwitcher } from "../components/navigation/WorkspaceSwitcher";
import { BRAND } from "../constants/branding";
import styles from './DashboardLayout.module.css';

// â”€â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles?: string[];
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

// â”€â”€â”€ Navigation Definition â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ICON_SIZE = 16;
const ICON_STROKE = 1.75;

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Overview",
    items: [
      {
        label: "Dashboard",
        path: "/dashboard",
        icon: <LayoutDashboard size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
      },
      {
        label: "Network Overview",
        path: "/overview",
        icon: <Activity size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
      },
    ],
  },
  {
    group: "Clinical Workspaces",
    items: [
      {
        label: "Pharmacist Station",
        path: "/workspaces/pharmacist",
        icon: <Pill size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "StoreOfficer", "StoreOperator", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Facility Manager Hub",
        path: "/workspaces/facility-manager",
        icon: <Building2 size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Procurement Executive",
        path: "/workspaces/procurement",
        icon: <ClipboardList size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Logistics Coordinator",
        path: "/workspaces/logistics",
        icon: <Truck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Network Admin Console",
        path: "/workspaces/network-admin",
        icon: <ShieldCheck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["Administrator", "ADMIN"],
      },
    ],
  },
  {
    group: "Clinical Logistics",
    items: [
      {
        label: "Inventory",
        path: "/inventory",
        icon: <Pill size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Receive Stock",
        path: "/inventory/receive",
        icon: <PackagePlus size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "Administrator", "ADMIN"],
      },
      {
        label: "Expiry Monitor",
        path: "/inventory/expiry",
        icon: <CalendarCheck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "StoreOfficer", "StoreOperator", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Shortages",
        path: "/demand/shortages",
        icon: <AlertTriangle size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Forecasts",
        path: "/demand/forecasts",
        icon: <TrendingUp size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Consumption",
        path: "/demand/consumption",
        icon: <LineChart size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Transfers",
        path: "/transfers",
        icon: <ArrowRightLeft size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Transfer History",
        path: "/history",
        icon: <Clock size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Live Fleet Tracking",
        path: "/tracking",
        icon: <Truck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["OperationalStaff", "STORE_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Suppliers",
        path: "/procurement/suppliers",
        icon: <Building2 size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Purchase Orders",
        path: "/procurement/orders",
        icon: <ClipboardList size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "FacilityManager", "FACILITY_MANAGER", "OperationalStaff", "STORE_OFFICER", "Administrator", "ADMIN"],
      },
      {
        label: "Priorities",
        path: "/procurement/priorities",
        icon: <Sparkles size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Approvals",
        path: "/procurement/approvals",
        icon: <BadgeCheck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Supplier Portal",
        path: "/supplier/portal",
        icon: <Truck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "Administrator", "ADMIN"],
      },
      {
        label: "Workflow",
        path: "/procurement/workflow",
        icon: <GitBranch size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
      {
        label: "Coordinator Console",
        path: "/coordinator",
        icon: <BrainCircuit size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["SupplierOfficer", "SUPPLIER_OFFICER", "OperationalStaff", "STORE_OFFICER", "StoreOfficer", "StoreOperator", "FacilityManager", "FACILITY_MANAGER", "Administrator", "ADMIN"],
      },
    ],
  },
  {
    group: "Administration",
    items: [
      {
        label: "User Management",
        path: "/admin/users",
        icon: <Users size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["Administrator", "ADMIN"],
      },
      {
        label: "Audit Logs",
        path: "/admin/audit-logs",
        icon: <ShieldCheck size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["Administrator", "ADMIN"],
      },
      {
        label: "Interoperability & Compliance",
        path: "/admin/interoperability",
        icon: <Network size={ICON_SIZE} strokeWidth={ICON_STROKE} />,
        roles: ["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"],
      },
    ],
  },
];

// â”€â”€â”€ Role helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function getRoleLabel(roles: string[]): string {
  if (roles.some((r) => ["Administrator", "ADMIN"].includes(r))) return "Administrator";
  if (roles.some((r) => ["FacilityManager", "FACILITY_MANAGER"].includes(r))) return "Facility Manager";
  if (roles.some((r) => ["SupplierOfficer", "SUPPLIER_OFFICER"].includes(r))) return "Supplier Officer";
  if (roles.some((r) => ["OperationalStaff", "STORE_OFFICER"].includes(r))) return "Operational Staff";
  return "Clinical Staff";
}

function getRoleAccent(roles: string[]): string {
  if (roles.some((r) => ["Administrator", "ADMIN"].includes(r))) return "#7c3aed";
  if (roles.some((r) => ["FacilityManager", "FACILITY_MANAGER"].includes(r))) return "#d97706";
  if (roles.some((r) => ["SupplierOfficer", "SUPPLIER_OFFICER"].includes(r))) return "#0d9488";
  return "#475569";
}

function getInitials(email: string): string {
  const parts = email.split("@")[0].split(/[._-]/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "U";
}

// â”€â”€â”€ Profile Dropdown â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ProfileDropdown({
  user,
  roleLabel,
  roleAccent,
  onLogout,
  isCollapsed = false,
}: {
  user: { email: string; roles?: string[]; facilities?: { id: string; name: string }[] };
  roleLabel: string;
  roleAccent: string;
  onLogout: () => void;
  isCollapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [isSessionsModalOpen, setIsSessionsModalOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const initials = getInitials(user.email);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`User menu for ${user.email} (${roleLabel})`}
        title={isCollapsed ? `${user.email} (${roleLabel})` : undefined}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: isCollapsed ? "center" : "flex-start",
          gap: isCollapsed ? 0 : "8px",
          width: "100%",
          background: "none",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
          padding: isCollapsed ? "4px 0" : "4px 8px",
          transition: "background 150ms",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 28,
            height: 28,
            borderRadius: "50%",
            background: roleAccent,
            color: "#fff",
            fontSize: "0.6875rem",
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {initials}
        </span>
        {!isCollapsed && (
          <>
            <div style={{ textAlign: "left", lineHeight: 1.3, minWidth: 0 }}>
              <p style={{ fontSize: "0.75rem", fontWeight: 600, color: "#f1f5f9", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user.email.split("@")[0]}
              </p>
              <p style={{ fontSize: "0.7rem", color: "#94a3b8", margin: 0 }}>{roleLabel}</p>
            </div>
            <ChevronDown
              size={14}
              style={{
                color: "#64748b",
                transition: "transform 150ms",
                transform: open ? "rotate(180deg)" : "rotate(0deg)",
                marginLeft: "auto",
              }}
            />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          style={{
            position: "fixed",
            left: isCollapsed ? "72px" : "12px",
            bottom: "76px",
            width: 275,
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "10px",
            boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
            overflow: "hidden",
            zIndex: 9999,
            opacity: 1,
          }}
        >
          <div
            style={{
              padding: "10px 12px 10px",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
              marginBottom: 4,
            }}
          >
            <p style={{ margin: 0, fontSize: "0.6875rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>Signed in as</p>
            <p
              style={{
                margin: "2px 0 6px",
                fontSize: "0.8125rem",
                fontWeight: 600,
                color: "#f8fafc",
                wordBreak: "break-all",
              }}
            >
              {user.email || "Not available"}
            </p>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "4px 0", fontSize: "0.75rem" }}>
              <span style={{ color: "#64748b" }}>Role:</span>
              <span style={{ color: roleAccent, fontWeight: 600, background: `${roleAccent}15`, padding: "2px 6px", borderRadius: 4, border: `1px solid ${roleAccent}30` }}>
                {roleLabel || "Not available"}
              </span>
            </div>

            {user.roles?.some((r) => ["Administrator", "ADMIN"].includes(r)) && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "4px 0", fontSize: "0.75rem" }}>
                <span style={{ color: "#64748b" }}>Scope:</span>
                <span style={{ color: "#38bdf8", fontWeight: 500, background: "rgba(56, 189, 248, 0.1)", padding: "2px 6px", borderRadius: 4, border: "1px solid rgba(56, 189, 248, 0.2)" }}>
                  System-wide (All Facilities)
                </span>
              </div>
            )}

            {user.roles?.some((r) => ["SupplierOfficer", "SUPPLIER_OFFICER"].includes(r)) && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "4px 0", fontSize: "0.75rem" }}>
                <span style={{ color: "#64748b" }}>Scope:</span>
                <span style={{ color: "#0d9488", fontWeight: 500, background: "rgba(13, 148, 136, 0.1)", padding: "2px 6px", borderRadius: 4, border: "1px solid rgba(13, 148, 136, 0.2)" }}>
                  Authorized Supplier Domain
                </span>
              </div>
            )}

            <div style={{ margin: "6px 0 0", fontSize: "0.75rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
                <span style={{ color: "#64748b" }}>
                  {user.roles?.some((r) => ["Administrator", "ADMIN"].includes(r)) ? "Personal Facility:" : "Assigned Facility:"}
                </span>
                {user.facilities && user.facilities.length > 1 && (
                  <span style={{ fontSize: "0.6875rem", color: "#94a3b8", background: "rgba(255,255,255,0.06)", padding: "1px 5px", borderRadius: 3 }}>
                    {user.facilities.length} assigned
                  </span>
                )}
              </div>

              {(!user.facilities || user.facilities.length === 0) ? (
                <div style={{ color: "#94a3b8", fontStyle: "italic", fontSize: "0.75rem", padding: "2px 0" }}>
                  No facility assigned
                </div>
              ) : user.facilities.length === 1 ? (
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 5, border: "1px solid rgba(255,255,255,0.05)" }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", flexShrink: 0 }} />
                  <span style={{ color: "#e2e8f0", fontWeight: 500, fontSize: "0.75rem", lineHeight: 1.3, wordBreak: "break-word" }}>
                    {user.facilities[0].name}
                  </span>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 110, overflowY: "auto", paddingRight: 2 }}>
                  {user.facilities.map((f) => (
                    <div key={f.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 8px", background: "rgba(255,255,255,0.03)", borderRadius: 5, border: "1px solid rgba(255,255,255,0.05)" }}>
                      <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#38bdf8", flexShrink: 0 }} />
                      <span style={{ color: "#e2e8f0", fontSize: "0.75rem", fontWeight: 500, lineHeight: 1.2, wordBreak: "break-word" }}>
                        {f.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{ padding: "6px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <button
              role="menuitem"
              onClick={() => { setOpen(false); setIsMfaModalOpen(true); }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                width: "100%",
                padding: "8px 10px",
                background: "none",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "0.8125rem",
                color: "#cbd5e1",
                textAlign: "left",
                transition: "background 150ms",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "none"; }}
            >
              <Key size={14} style={{ color: "#2dd4bf" }} />
              Two-Factor & Passkeys (MFA)
            </button>

            <button
              role="menuitem"
              onClick={() => { setOpen(false); setIsSessionsModalOpen(true); }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                width: "100%",
                padding: "8px 10px",
                background: "none",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "0.8125rem",
                color: "#cbd5e1",
                textAlign: "left",
                transition: "background 150ms",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "none"; }}
            >
              <Laptop size={14} style={{ color: "#38bdf8" }} />
              Active Sessions & Security
            </button>

            {[
              { icon: <User size={14} />, label: "Profile" },
              { icon: <ShieldCheck size={14} />, label: "Role Information" },
            ].map((item) => (
              <button
                key={item.label}
                role="menuitem"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  width: "100%",
                  padding: "8px 10px",
                  background: "none",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontSize: "0.8125rem",
                  color: "#cbd5e1",
                  textAlign: "left",
                  transition: "background 150ms",
                }}
              >
                <span style={{ color: "#64748b" }}>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", padding: "6px" }}>
            <button
              role="menuitem"
              onClick={() => { setOpen(false); onLogout(); }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                width: "100%",
                padding: "7px 8px",
                background: "none",
                border: "none",
                borderRadius: "4px",
                color: "#f87171",
                fontSize: "0.8125rem",
                fontWeight: 500,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </div>
      )}

      {isMfaModalOpen && (
        <MfaSetupModal
          isOpen={isMfaModalOpen}
          onClose={() => setIsMfaModalOpen(false)}
        />
      )}
      {isSessionsModalOpen && (
        <ActiveSessionsModal
          isOpen={isSessionsModalOpen}
          onClose={() => setIsSessionsModalOpen(false)}
        />
      )}
    </div>
  );
}

// â”€â”€â”€ Sidebar Item â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function NavLink({
  item,
  isActive,
  isCollapsed = false,
}: {
  item: NavItem;
  isActive: boolean;
  isCollapsed?: boolean;
}) {
  return (
    <Link
      to={item.path}
      title={item.label}
      aria-label={item.label}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: isCollapsed ? "center" : "flex-start",
        gap: isCollapsed ? 0 : "10px",
        padding: isCollapsed ? "8px 0" : "7px 12px",
        fontSize: "0.8125rem",
        fontWeight: isActive ? 600 : 500,
        color: isActive ? "#f1f5f9" : "#94a3b8",
        textDecoration: "none",
        background: isActive ? "rgba(13, 148, 136, 0.18)" : "transparent",
        borderRadius: "6px",
        borderLeft: isCollapsed ? "none" : (isActive ? "2px solid #2dd4bf" : "2px solid transparent"),
        boxShadow: isCollapsed && isActive ? "inset 0 0 0 1.5px #2dd4bf" : "none",
        transition: "background 120ms, color 120ms",
        position: "relative",
        marginBottom: "2px",
        width: isCollapsed ? 42 : "auto",
        margin: isCollapsed ? "0 auto 2px auto" : "0 0 1px 0",
      }}
      className={isActive ? styles.navItemActive : styles.navItem}
    >
      <span style={{ flexShrink: 0, opacity: isActive ? 1 : 0.7, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {item.icon}
      </span>
      {!isCollapsed && <span>{item.label}</span>}
    </Link>
  );
}

// â”€â”€â”€ DashboardLayout Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function DashboardLayout({ children }: { children?: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = localStorage.getItem("aserona_global_sidebar_collapsed");
    if (saved !== null) return saved === "true";
    return window.innerWidth < 1024;
  });
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);
  const { isLoading: isAgentLoading, elapsedSecs: agentElapsedSecs, getPhase: getAgentPhase } = useProcurementAgent();

  const userRoles = user?.roles ?? [];
  const roleLabel = getRoleLabel(userRoles);
  const roleAccent = getRoleAccent(userRoles);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => {
      return !item.roles || item.roles.some((r) => userRoles.includes(r));
    }),
  })).filter((g) => g.items.length > 0);

  function isActive(path: string) {
    if (path === "/inventory") return location.pathname === "/inventory";
    if (path === "/dashboard") return location.pathname === "/dashboard";
    return location.pathname.startsWith(path);
  }

  function toggleSidebarCollapse() {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("aserona_global_sidebar_collapsed", String(next));
      return next;
    });
  }

  // Dismiss mobile drawer on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && mobileOpen) {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  // ── Render Sidebar helper ──────────────────────────────────────────────────
  function renderSidebar(isCollapsed: boolean, isMobileView: boolean) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
        }}
      >
        {/* Brand */}
        <div
          className={styles.brandHeader}
          style={{
            padding: isCollapsed ? "0 10px" : "0 16px",
            height: 56,
            display: "flex",
            alignItems: "center",
            justifyContent: isCollapsed ? "center" : "space-between",
            gap: "8px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            flexShrink: 0,
          }}
        >
          <Link
            to="/dashboard"
            style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}
            aria-label={`${BRAND.name} Home`}
            title={`${BRAND.name} Home`}
          >
            <div
              aria-hidden="true"
              style={{
                width: 28,
                height: 28,
                borderRadius: "8px",
                background: "linear-gradient(135deg, #0d9488, #0f766e)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Activity size={15} strokeWidth={2.5} style={{ color: "#fff" }} />
            </div>
            {!isCollapsed && (
              <span
                style={{
                  fontFamily: "'Space Grotesk', sans-serif",
                  fontSize: "1.0625rem",
                  fontWeight: 700,
                  color: "#f1f5f9",
                  letterSpacing: "-0.02em",
                }}
              >
                {BRAND.name}
              </span>
            )}
          </Link>

          {!isMobileView && !isCollapsed && (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              aria-label="Collapse navigation sidebar"
              title="Collapse navigation sidebar"
              style={{
                background: "none",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: 5,
                borderRadius: 6,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "background 150ms, color 150ms",
              }}

            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Collapsed Rail Toggle Button */}
        {!isMobileView && isCollapsed && (
          <div
            style={{
              padding: "6px 0",
              display: "flex",
              justifyContent: "center",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              aria-label="Expand navigation sidebar"
              title="Expand navigation sidebar"
              style={{
                background: "none",
                border: "none",
                color: "#94a3b8",
                cursor: "pointer",
                padding: 6,
                borderRadius: 6,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "background 150ms, color 150ms",
              }}

            >
              <PanelLeft size={16} />
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav
          aria-label="Main navigation"
          style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: isCollapsed ? "10px 4px" : "12px 8px" }}
        >
          {visibleGroups.map((group, gIdx) => (
            <div key={group.group} style={{ marginBottom: isCollapsed ? "14px" : "20px" }}>
              {!isCollapsed ? (
                <p
                  style={{
                    fontSize: "0.6875rem",
                    fontWeight: 700,
                    color: "#475569",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    padding: "0 12px",
                    marginBottom: "4px",
                  }}
                >
                  {group.group}
                </p>
              ) : (
                gIdx > 0 && (
                  <div
                    style={{
                      height: 1,
                      background: "rgba(255,255,255,0.08)",
                      margin: "8px 10px",
                    }}
                    title={group.group}
                  />
                )
              )}
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  item={item}
                  isActive={isActive(item.path)}
                  isCollapsed={isCollapsed}
                />
              ))}
            </div>
          ))}
        </nav>

        {/* Profile */}
        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.06)",
            padding: isCollapsed ? "10px 4px" : "12px 8px",
            flexShrink: 0,
          }}
        >
          {user && (
            <ProfileDropdown
              user={user}
              roleLabel={roleLabel}
              roleAccent={roleAccent}
              onLogout={() => void handleLogout()}
              isCollapsed={isCollapsed}
            />
          )}
        </div>
      </div>
    );
  }

  const isCoordinator = location.pathname.startsWith("/coordinator");
  const isDashboardRoot = location.pathname === "/dashboard" || location.pathname === "/";
  const breadcrumbSegments = location.pathname.split("/").filter(Boolean);
  const breadcrumbs = !isDashboardRoot && breadcrumbSegments.length > 0
    ? breadcrumbSegments.map((s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " "))
    : [];

  return (
    <div
      style={{
        display: "flex",
        height: isCoordinator ? "100vh" : undefined,
        maxHeight: isCoordinator ? "100vh" : undefined,
        minHeight: isCoordinator ? undefined : "100vh",
        overflow: isCoordinator ? "hidden" : undefined,
        background: "#f8fafc",
        position: "relative",
      }}
    >
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* ── Desktop Sidebar ───────────────────────────────────── */}
      <aside
        style={{
          width: isSidebarCollapsed ? 64 : 240,
          background: "#0f172a",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          position: "sticky",
          top: 0,
          height: "100vh",
          transition: "width 200ms cubic-bezier(0.4, 0, 0.2, 1)",
          zIndex: 40,
          overflowX: "hidden",
        }}
        className="sidebar-desktop"
      >
        {renderSidebar(isSidebarCollapsed, false)}
      </aside>

      {/* â”€â”€ Mobile Sidebar Drawer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {mobileOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.6)",
              zIndex: 299,
              animation: "overlayIn 150ms ease",
            }}
          />
          <aside
            style={{
              position: "fixed",
              left: 0,
              top: 0,
              bottom: 0,
              width: 260,
              background: "#0f172a",
              zIndex: 300,
              display: "flex",
              flexDirection: "column",
              animation: "slideInLeft 200ms ease",
            }}
          >
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              style={{
                position: "absolute",
                top: 12,
                right: 12,
                background: "none",
                border: "none",
                color: "#64748b",
                cursor: "pointer",
                padding: 4,
                borderRadius: 4,
                zIndex: 10,
              }}
            >
              <X size={18} />
            </button>
            {renderSidebar(false, true)}
          </aside>
        </>
      )}

      {/* ── Main Area ─────────────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
          height: isCoordinator ? "100vh" : undefined,
          maxHeight: isCoordinator ? "100vh" : undefined,
          overflow: isCoordinator ? "hidden" : undefined,
        }}
      >
        {/* Mobile topbar */}
        <header
          className="mobile-topbar"
          style={{
            display: "none",
            alignItems: "center",
            gap: "12px",
            padding: "0 16px",
            height: 52,
            background: "#0f172a",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            flexShrink: 0,
          }}
        >
          <button
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              padding: 4,
              borderRadius: 4,
            }}
          >
            <Menu size={20} />
          </button>
          <span
            style={{
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: "0.9375rem",
              fontWeight: 700,
              color: "#f1f5f9",
            }}
          >
            {BRAND.name}
          </span>
          <div style={{ marginLeft: "auto" }}>
            <NotificationBell theme="dark" />
          </div>
        </header>

        {/* Desktop topbar */}
        {!isCoordinator && (
          <header
            className="desktop-topbar"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 28px",
              height: 52,
              background: "#ffffff",
              borderBottom: "1px solid #e2e8f0",
              flexShrink: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <WorkspaceSwitcher />
              {/* Dynamic Route Breadcrumbs */}
              {breadcrumbs.length > 0 && (
                <>
                  <nav aria-label="Breadcrumbs" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.8125rem", color: "#64748b" }}>
                    {breadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={crumb}>
                        {idx > 0 && <span style={{ color: "#cbd5e1" }}>/</span>}
                        <span style={{ fontWeight: idx === breadcrumbs.length - 1 ? 600 : 400, color: idx === breadcrumbs.length - 1 ? "#0f172a" : "#64748b" }}>
                          {crumb}
                        </span>
                      </React.Fragment>
                    ))}
                  </nav>
                  <div style={{ width: 1, height: 16, background: "#e2e8f0" }} />
                </>
              )}

              <span
                style={{
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  color: "#334155",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    position: "relative",
                    display: "inline-flex",
                    width: 8,
                    height: 8,
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      width: "100%",
                      height: "100%",
                      borderRadius: "50%",
                      background: "#10b981",
                      opacity: 0.75,
                      animation: "pulseBeacon 2s cubic-bezier(0, 0, 0.2, 1) infinite",
                    }}
                  />
                  <span
                    style={{
                      position: "relative",
                      display: "inline-block",
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#059669",
                    }}
                  />
                </span>
                National Healthcare Supply Network
              </span>
              <span
                style={{
                  fontSize: "0.6875rem",
                  fontFamily: "monospace",
                  fontWeight: 600,
                  color: "#0f766e",
                  background: "#f0fdfa",
                  border: "1px solid #ccfbf1",
                  borderRadius: 4,
                  padding: "1px 6px",
                }}
              >
                12 Nodes Synchronized
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                aria-label="Open Command Navigation Palette"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  padding: "5px 12px",
                  fontSize: "0.75rem",
                  color: "#64748b",
                  cursor: "pointer",
                  transition: "all 150ms ease",
                }}

              >
                <Search size={13} style={{ color: "#0d9488" }} />
                <span>Quick search or jump to...</span>
                <kbd
                  style={{
                    fontSize: "0.6875rem",
                    fontFamily: "monospace",
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: 4,
                    padding: "1px 5px",
                    color: "#475569",
                    marginLeft: 6,
                  }}
                >
                  ⌘K
                </kbd>
              </button>

              <span
                style={{
                  fontSize: "0.6875rem",
                  fontFamily: "monospace",
                  color: "#059669",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: 4,
                  padding: "2px 7px",
                  fontWeight: 600,
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <ShieldCheck size={12} /> GxP Verified
              </span>

              <div style={{ borderLeft: "1px solid #e2e8f0", paddingLeft: 12 }}>
                <NotificationBell theme="light" />
              </div>
            </div>
          </header>
        )}

        {isAgentLoading && !location.pathname.includes("/procurement/priorities") && !location.pathname.includes("/procurement/suppliers") && (
          <div
            role="status"
            aria-live="polite"
            style={{
              background: "#042f2e",
              borderBottom: "1px solid #0d9488",
              color: "#99f6e4",
              padding: "8px 24px",
              fontSize: "0.8125rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Loader2 size={15} className="spin" style={{ color: "#2dd4bf" }} />
              <span>
                <strong>Procurement AI Agent working ({agentElapsedSecs}s):</strong> {getAgentPhase?.()?.label ?? 'Working...'}
              </span>
            </div>
            <Link
              to="/procurement/priorities"
              style={{
                color: "#5eead4",
                textDecoration: "underline",
                fontSize: "0.75rem",
                fontWeight: 600,
              }}
            >
              View Agent Panel &rarr;
            </Link>
          </div>
        )}

        {/* Page content */}
        <main
          id="main-content"
          className={isCoordinator ? "coordinator-main" : "dashboard-main"}
          style={{
            flex: 1,
            height: isCoordinator ? "100%" : undefined,
            maxHeight: isCoordinator ? "100%" : undefined,
            overflow: isCoordinator ? "hidden" : "auto",
            padding: isCoordinator ? "0" : "28px 32px",
            display: isCoordinator ? "flex" : undefined,
            flexDirection: isCoordinator ? "column" : undefined,
            minHeight: 0,
            minWidth: 0,
          }}
        >
          {children}
        </main>
      </div>

      {/* Floating AI Assistant (hidden on /coordinator to prevent overlapping the main console) */}
      {!location.pathname.startsWith("/coordinator") && <FloatingAIAssistant />}

      <CommandPalette isOpen={isCommandPaletteOpen} onClose={() => setIsCommandPaletteOpen(false)} />

      <style>{`
        @keyframes pulseBeacon { 0% { transform: scale(1); opacity: 0.8; } 50% { transform: scale(2.2); opacity: 0; } 100% { transform: scale(1); opacity: 0; } }
        @keyframes overlayIn { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideInLeft {
          from { transform: translateX(-100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        @keyframes toastIn {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes modalIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
        @media (max-width: 768px) {
          .sidebar-desktop { display: none !important; }
          .desktop-topbar { display: none !important; }
          .mobile-topbar { display: flex !important; }
          main.dashboard-main { padding: 20px 16px !important; }
        }
        @media (max-width: 1024px) and (min-width: 769px) {
          main.dashboard-main { padding: 24px 24px !important; }
        }
      `}</style>
    </div>
  );
}

export default DashboardLayout;
