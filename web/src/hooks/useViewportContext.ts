/**
 * useViewportContext — Active Viewport Context Hook (Phase 02 Stage E)
 *
 * Captures the user's current operational context from the React Router location
 * and any focused entity state, so the Coordinator can resolve contextual pronoun
 * references ("When does it arrive?", "Check stock here") without asking the user
 * to repeat themselves.
 *
 * Security constraint: All extracted IDs and names must be validated server-side
 * against the authenticated caller's authorized tenant scope before use.
 */

import { UNSAFE_LocationContext } from "react-router-dom";
import { useMemo, useContext } from "react";

export interface ViewportContext {
  /** Current URL pathname, e.g. "/inventory/dashboard" */
  currentRoute: string;
  /** Page category inferred from route, e.g. "inventory" | "procurement" | "redistribution" | "delivery" */
  pageCategory: string;
  /** ID of the entity currently in focus (medicine ID, order ID, etc.) */
  focusedEntityId: string | null;
  /** Human-readable name of the focused entity for LLM context */
  focusedEntityName: string | null;
  /** Type of the focused entity */
  focusedEntityType: "Medicine" | "PurchaseOrder" | "TransferRequest" | "Delivery" | "Facility" | null;
  /** Currently selected facility ID (from query param or page context) */
  selectedFacilityId: string | null;
  /** Currently selected facility name */
  selectedFacilityName: string | null;
}

const ROUTE_CATEGORY_MAP: Record<string, ViewportContext["pageCategory"]> = {
  "/inventory": "inventory",
  "/procurement": "procurement",
  "/redistribution": "redistribution",
  "/delivery": "delivery",
  "/suppliers": "suppliers",
  "/dashboard": "dashboard",
  "/coordinator": "coordinator",
};

function inferPageCategory(pathname: string): string {
  for (const [prefix, category] of Object.entries(ROUTE_CATEGORY_MAP)) {
    if (pathname.startsWith(prefix)) return category;
  }
  return "general";
}

/**
 * Extracts a focused entity from the current URL pattern.
 * URL patterns supported:
 *  /inventory/:medicineId
 *  /procurement/orders/:orderId
 *  /redistribution/transfers/:transferId
 *  /delivery/:deliveryId
 *  /suppliers/:supplierId
 */
function extractFocusedEntity(pathname: string, searchParams: URLSearchParams): {
  id: string | null;
  type: ViewportContext["focusedEntityType"];
  name: string | null;
} {
  // /inventory/:medicineId — extract from query param or route segment
  const medicineId = searchParams.get("medicineId");
  const medicineName = searchParams.get("medicineName");
  if (medicineId) {
    return { id: medicineId, type: "Medicine", name: medicineName };
  }

  // /procurement/orders/:id
  const procureMatch = pathname.match(/\/procurement\/orders\/([a-f0-9-]{36})/i);
  if (procureMatch) {
    return { id: procureMatch[1], type: "PurchaseOrder", name: searchParams.get("orderNumber") };
  }

  // /redistribution/transfers/:id
  const transferMatch = pathname.match(/\/redistribution\/transfers\/([a-f0-9-]{36})/i);
  if (transferMatch) {
    return { id: transferMatch[1], type: "TransferRequest", name: searchParams.get("transferRef") };
  }

  // /delivery/:id
  const deliveryMatch = pathname.match(/\/delivery\/([a-f0-9-]{36})/i);
  if (deliveryMatch) {
    return { id: deliveryMatch[1], type: "Delivery", name: searchParams.get("deliveryRef") };
  }

  return { id: null, type: null, name: null };
}

/**
 * Hook: Returns the current active viewport context.
 *
 * This is intentionally narrow and read-only. No writes or mutations occur here.
 * All returned IDs must be validated server-side against the authenticated
 * caller's authorized tenant scope.
 */
export function useViewportContext(): ViewportContext {
  const locationContext = useContext(UNSAFE_LocationContext);
  const location = locationContext?.location ?? (typeof window !== "undefined" ? window.location : { pathname: "/", search: "" });
  const searchParams = useMemo(
    () => new URLSearchParams(location.search || ""),
    [location.search]
  );

  return useMemo(() => {
    const pathname = location.pathname || "/";
    const pageCategory = inferPageCategory(pathname);
    const focused = extractFocusedEntity(pathname, searchParams);

    const facilityId = searchParams.get("facilityId");
    const facilityName = searchParams.get("facilityName");

    return {
      currentRoute: pathname,
      pageCategory,
      focusedEntityId: focused.id,
      focusedEntityName: focused.name,
      focusedEntityType: focused.type,
      selectedFacilityId: facilityId,
      selectedFacilityName: facilityName,
    };
  }, [location.pathname, searchParams]);
}

