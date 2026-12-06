import React, { Suspense, lazy } from "react";
import { createBrowserRouter } from "react-router-dom";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";
import { SsoCallbackPage } from "../pages/SsoCallbackPage";
import { HomePage } from "../pages/HomePage";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { DashboardLayout } from "../layouts/DashboardLayout";

const DashboardPage = lazy(() => import("../pages/DashboardPage").then(m => ({ default: m.DashboardPage })));

// Route-Level Code Splitting for Secondary Clinical and Analytical Consoles
const InventoryPage = lazy(() => import("../features/inventory/InventoryPage").then(m => ({ default: m.InventoryPage })));
const InventoryDetailPage = lazy(() => import("../features/inventory/InventoryDetailPage").then(m => ({ default: m.InventoryDetailPage })));
const BatchDetailPage = lazy(() => import("../features/inventory/BatchDetailPage").then(m => ({ default: m.BatchDetailPage })));
const ReceiveStockPage = lazy(() => import("../features/inventory/ReceiveStockPage").then(m => ({ default: m.ReceiveStockPage })));
const ExpiryPage = lazy(() => import("../features/inventory/ExpiryPage").then(m => ({ default: m.ExpiryPage })));

const SupplierDashboard = lazy(() => import("../features/procurement/SupplierDashboard").then(m => ({ default: m.SupplierDashboard })));
const SupplierDetail = lazy(() => import("../features/procurement/SupplierDetail").then(m => ({ default: m.SupplierDetail })));
const PurchaseOrders = lazy(() => import("../features/procurement/PurchaseOrders").then(m => ({ default: m.PurchaseOrders })));
const ProcurementPriority = lazy(() => import("../features/procurement/ProcurementPriority").then(m => ({ default: m.ProcurementPriority })));
const ApprovalConsole = lazy(() => import("../features/procurement/ApprovalConsole").then(m => ({ default: m.ApprovalConsole })));
const WorkflowMonitor = lazy(() => import("../features/procurement/WorkflowMonitor").then(m => ({ default: m.WorkflowMonitor })));
const SupplierPortalPage = lazy(() => import("../features/supplier/SupplierPortalPage").then(m => ({ default: m.SupplierPortalPage })));

const TransferDashboard = lazy(() => import("../features/redistribution/TransferDashboard").then(m => ({ default: m.TransferDashboard })));
const TransferDetail = lazy(() => import("../features/redistribution/TransferDetail").then(m => ({ default: m.TransferDetail })));
const TransferForm = lazy(() => import("../features/redistribution/TransferForm").then(m => ({ default: m.TransferForm })));
const CandidateFacilities = lazy(() => import("../features/redistribution/CandidateFacilities").then(m => ({ default: m.CandidateFacilities })));
const RouteComparison = lazy(() => import("../features/redistribution/RouteComparison").then(m => ({ default: m.RouteComparison })));
const TransferHistory = lazy(() => import("../features/redistribution/TransferHistory").then(m => ({ default: m.TransferHistory })));

const ShortageDashboard = lazy(() => import("../features/demand/ShortageDashboard").then(m => ({ default: m.ShortageDashboard })));
const ShortageDetail = lazy(() => import("../features/demand/ShortageDetail").then(m => ({ default: m.ShortageDetail })));
const ShortageForm = lazy(() => import("../features/demand/ShortageForm").then(m => ({ default: m.ShortageForm })));
const ForecastPage = lazy(() => import("../features/demand/ForecastPage").then(m => ({ default: m.ForecastPage })));
const ConsumptionAnalytics = lazy(() => import("../features/demand/ConsumptionAnalytics").then(m => ({ default: m.ConsumptionAnalytics })));

const CoordinatorConsole = lazy(() => import("../pages/CoordinatorConsole").then(m => ({ default: m.CoordinatorConsole })));
const AdminPage = lazy(() => import("../pages/AdminPage").then(m => ({ default: m.AdminPage })));
const AuditConsolePage = lazy(() => import("../pages/AuditConsolePage").then(m => ({ default: m.AuditConsolePage })));
const InteroperabilityConsolePage = lazy(() => import("../pages/InteroperabilityConsolePage").then(m => ({ default: m.InteroperabilityConsolePage })));
const TrackingPage = lazy(() => import("../pages/TrackingPage").then(m => ({ default: m.TrackingPage })));

const FacilityManagerWorkspace = lazy(() => import("../features/workspaces/FacilityManagerWorkspace").then(m => ({ default: m.FacilityManagerWorkspace })));
const PharmacistWorkspace = lazy(() => import("../features/workspaces/PharmacistWorkspace").then(m => ({ default: m.PharmacistWorkspace })));
const ProcurementExecutiveWorkspace = lazy(() => import("../features/workspaces/ProcurementExecutiveWorkspace").then(m => ({ default: m.ProcurementExecutiveWorkspace })));
const LogisticsCoordinatorWorkspace = lazy(() => import("../features/workspaces/LogisticsCoordinatorWorkspace").then(m => ({ default: m.LogisticsCoordinatorWorkspace })));
const NetworkAdminWorkspace = lazy(() => import("../features/workspaces/NetworkAdminWorkspace").then(m => ({ default: m.NetworkAdminWorkspace })));
const OverviewDashboard = lazy(() => import("../features/overview/OverviewDashboard").then(m => ({ default: m.OverviewDashboard })));

function Suspended({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px] w-full p-8 text-slate-400">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-mono tracking-wider">Loading clinical console...</span>
          </div>
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export const router = createBrowserRouter([
  // Public routes
  { path: "/", element: <HomePage /> },
  { path: "/tracking", element: <Suspended><TrackingPage /></Suspended> },
  { path: "/deliveries", element: <Suspended><TrackingPage /></Suspended> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/sso/callback", element: <SsoCallbackPage /> },

  // Role-based dashboard and operational overview
  {
    path: "/dashboard",
    element: <ProtectedRoute><DashboardLayout><Suspended><DashboardPage /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/overview",
    element: <ProtectedRoute><DashboardLayout><Suspended><OverviewDashboard /></Suspended></DashboardLayout></ProtectedRoute>,
  },

  // Role-Based Operational Workspaces (Requirement R2)
  {
    path: "/workspaces/facility-manager",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"])}>
        <DashboardLayout><Suspended><FacilityManagerWorkspace /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/workspaces/pharmacist",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "Pharmacist", "StoreOfficer", "OperationalStaff", "STORE_OFFICER", "StoreOperator"])}>
        <DashboardLayout><Suspended><PharmacistWorkspace /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/workspaces/procurement",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "SupplierOfficer", "SUPPLIER_OFFICER", "ProcurementExecutive", "ProcurementManager", "FacilityManager"])}>
        <DashboardLayout><Suspended><ProcurementExecutiveWorkspace /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/workspaces/logistics",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "LogisticsCoordinator", "TransfersOfficer", "OperationalStaff", "FacilityManager", "FACILITY_MANAGER"])}>
        <DashboardLayout><Suspended><LogisticsCoordinatorWorkspace /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/workspaces/network-admin",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "NetworkAdministrator"])}>
        <DashboardLayout><Suspended><NetworkAdminWorkspace /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },

  // Inventory routes
  {
    path: "/inventory",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER", "OperationalStaff", "STORE_OFFICER", "StoreOfficer", "StoreOperator"])}>
        <DashboardLayout><Suspended><InventoryPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  { path: "/inventory/:id", element: <ProtectedRoute><DashboardLayout><Suspended><InventoryDetailPage /></Suspended></DashboardLayout></ProtectedRoute> },
  { path: "/batches/:id", element: <ProtectedRoute><DashboardLayout><Suspended><BatchDetailPage /></Suspended></DashboardLayout></ProtectedRoute> },
  {
    path: "/inventory/receive",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.canManageMedicineAndExpiry()}>
        <DashboardLayout><Suspended><ReceiveStockPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/inventory/expiry",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.hasAnyRole(["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER", "OperationalStaff", "STORE_OFFICER", "StoreOfficer", "StoreOperator"])}>
        <DashboardLayout><Suspended><ExpiryPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },

  // Procurement routes
  {
    path: "/procurement/suppliers",
    element: <ProtectedRoute><DashboardLayout><Suspended><SupplierDashboard /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/procurement/suppliers/:id",
    element: <ProtectedRoute><DashboardLayout><Suspended><SupplierDetail /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/procurement/orders",
    element: <ProtectedRoute><DashboardLayout><Suspended><PurchaseOrders /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/procurement/priorities",
    element: <ProtectedRoute><DashboardLayout><Suspended><ProcurementPriority /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/procurement/approvals",
    element: (
      <ProtectedRoute allowedRoles={["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"]}>
        <DashboardLayout><Suspended><ApprovalConsole /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },

  // Supplier Collaboration Portal (Stage E)
  {
    path: "/supplier/portal",
    element: (
      <ProtectedRoute allowedRoles={["SupplierOfficer", "SUPPLIER_OFFICER", "Administrator", "ADMIN"]}>
        <DashboardLayout><Suspended><SupplierPortalPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/supplier/orders",
    element: (
      <ProtectedRoute allowedRoles={["SupplierOfficer", "SUPPLIER_OFFICER", "Administrator", "ADMIN"]}>
        <DashboardLayout><Suspended><SupplierPortalPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/transfers",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferDashboard /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/transfers/new",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferForm /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/transfers/:id",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferDetail /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/transfers/:id/candidates",
    element: <ProtectedRoute><DashboardLayout><Suspended><CandidateFacilities /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/transfers/:id/route",
    element: <ProtectedRoute><DashboardLayout><Suspended><RouteComparison /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/history",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferHistory /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/procurement/workflow",
    element: <ProtectedRoute><DashboardLayout><Suspended><WorkflowMonitor /></Suspended></DashboardLayout></ProtectedRoute>,
  },

  // Demand & Shortage routes
  {
    path: "/demand/shortages",
    element: <ProtectedRoute><DashboardLayout><Suspended><ShortageDashboard /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/demand/shortages/new",
    element: (
      <ProtectedRoute requiredRole="FacilityManager">
        <DashboardLayout><Suspended><ShortageForm /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/demand/shortages/:id",
    element: <ProtectedRoute><DashboardLayout><Suspended><ShortageDetail /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/demand/shortages/:id/edit",
    element: (
      <ProtectedRoute requiredRole="FacilityManager">
        <DashboardLayout><Suspended><ShortageForm /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/demand/forecasts",
    element: <ProtectedRoute><DashboardLayout><Suspended><ForecastPage /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/demand/consumption",
    element: <ProtectedRoute><DashboardLayout><Suspended><ConsumptionAnalytics /></Suspended></DashboardLayout></ProtectedRoute>,
  },

  // Redistribution routes
  {
    path: "/redistribution/transfers",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferDashboard /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/redistribution/transfers/new",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferForm /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/redistribution/transfers/:id",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferDetail /></Suspended></DashboardLayout></ProtectedRoute>,
  },
  {
    path: "/redistribution/transfers/:id/edit",
    element: <ProtectedRoute><DashboardLayout><Suspended><TransferForm /></Suspended></DashboardLayout></ProtectedRoute>,
  },

  // Coordinator Multi-Agent Console
  {
    path: "/coordinator",
    element: (
      <ProtectedRoute policyCheck={(auth) => auth.isCoordinatorAuthorized()}>
        <DashboardLayout><Suspended><CoordinatorConsole /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },

  // Admin routes
  {
    path: "/admin/users",
    element: (
      <ProtectedRoute requiredRole="Administrator">
        <DashboardLayout><Suspended><AdminPage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin/audit-logs",
    element: (
      <ProtectedRoute requiredRole="Administrator">
        <DashboardLayout><Suspended><AuditConsolePage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
  {
    path: "/admin/interoperability",
    element: (
      <ProtectedRoute allowedRoles={["Administrator", "ADMIN", "FacilityManager", "FACILITY_MANAGER"]}>
        <DashboardLayout><Suspended><InteroperabilityConsolePage /></Suspended></DashboardLayout>
      </ProtectedRoute>
    ),
  },
]);
