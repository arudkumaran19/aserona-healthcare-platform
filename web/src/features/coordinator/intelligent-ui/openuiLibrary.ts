/**
 * Aserona Generative UI Component Library (OpenUI by Thesys Integration)
 *
 * Exposes Aserona's 6 verified operational UI component archetypes
 * via OpenUI Lang definitions, validated by Zod schemas.
 *
 * Strict security boundary:
 * The model can ONLY instantiate these 6 approved archetypes.
 * Arbitrary JSX, HTML, JavaScript, dynamic imports, or unknown identifiers are rejected.
 */

import React from "react";
import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod";

import { MedicineStockCard, type MedicineStockData } from "./MedicineStockCard";
import { MultiFacilityCatalogueView } from "./MultiFacilityCatalogueView";
import { TransferLiveMap, type TransferLiveMapData } from "./TransferLiveMap";
import { DualSignatureModalCard, type DualSignatureCardData } from "./DualSignatureModal";
import { ExpiryBatchTable, type ExpiryAuditData } from "./ExpiryBatchTable";
import { ContextualFollowUps } from "./ContextualFollowUps";

// ─── Archetype A: MedicineStockCard ──────────────────────────────────────────

export const OpenUIMedicineStockCard = defineComponent({
  name: "MedicineStockCard",
  description: "Displays authoritative stock, reserve, threshold, and batch expiry information for a catalogue medicine.",
  props: z.object({
    medicine: z.string().describe("Catalogue medicine name"),
    facility: z.string().describe("Healthcare facility name"),
    available_stock: z.number().describe("Usable stock available on-hand minus reservations"),
    stock_on_hand: z.number().describe("Total physical stock on hand"),
    reserved_stock: z.number().default(0).describe("Stock currently reserved for orders or transfers"),
    quarantined_stock: z.number().default(0).describe("Stock quarantined due to quality or temperature excursions"),
    minimum_stock_threshold: z.number().describe("Minimum safety threshold"),
    unit: z.string().default("units").describe("Dispensing unit"),
    stock_status: z.string().default("NORMAL").describe("Stock status, e.g. NORMAL or CRITICAL_DEFICIT"),
    expiry_warning: z.string().nullable().optional().describe("Expiry warning if near expiration"),
    last_updated: z.string().nullable().optional().describe("Last updated timestamp"),
    active_batches: z.array(z.any()).default([]).describe("Active batches"),
    facility_breakdown: z.array(z.any()).nullable().optional().describe("Multi-facility stock breakdown"),
  }),
  component: (props: any) => {
    return React.createElement(MedicineStockCard, {
      data: props as MedicineStockData,
    });
  },
});

// ─── Archetype B: MultiFacilityCatalogueView ─────────────────────────────────

export const OpenUIMultiFacilityCatalogueView = defineComponent({
  name: "MultiFacilityCatalogueView",
  description: "Compares medicine stock availability across authorized healthcare facilities.",
  props: z.object({
    medicine: z.string().nullable().optional().describe("Optional medicine filter"),
    items: z.array(z.any()).default([]).describe("List of catalogue items with stock levels"),
    total_medicines: z.number().default(0).describe("Total distinct medicines"),
    active_facilities: z.number().default(0).describe("Count of active reporting facilities"),
    above_threshold_count: z.number().default(0).describe("Medicines with adequate stock"),
    below_threshold_count: z.number().default(0).describe("Medicines below safety threshold"),
    matrix_data: z.array(z.any()).nullable().optional().describe("Facility matrix rows"),
    last_updated: z.string().nullable().optional().describe("Last updated timestamp"),
  }),
  component: (props: any) => {
    return React.createElement(MultiFacilityCatalogueView, {
      items: props.items || [],
      matrixData: props.matrix_data,
      totalMedicines: props.total_medicines,
      activeFacilities: props.active_facilities,
      aboveThresholdCount: props.above_threshold_count,
      belowThresholdCount: props.below_threshold_count,
    });
  },
});

// ─── Archetype C: TransferLiveMap ────────────────────────────────────────────

export const OpenUITransferLiveMap = defineComponent({
  name: "TransferLiveMap",
  description: "Displays live or simulated GPS telemetry map for inter-facility transfers and medicine delivery routes.",
  props: z.object({
    transfer_id: z.string().nullable().optional().describe("Transfer request reference identifier"),
    source_facility_name: z.string().describe("Dispatching hospital or central depot"),
    source_coords: z.array(z.number()).describe("Source [latitude, longitude]"),
    destination_facility_name: z.string().describe("Receiving hospital or clinic"),
    destination_coords: z.array(z.number()).describe("Destination [latitude, longitude]"),
    vehicle_coords: z.array(z.number()).nullable().optional().describe("Current vehicle coordinates"),
    waypoints: z.array(z.any()).nullable().optional().describe("Route waypoints"),
    distance_km: z.number().nullable().optional().describe("Transit distance in kilometers"),
    duration_minutes: z.number().nullable().optional().describe("Estimated transit duration in minutes"),
    status: z.string().default("IN_TRANSIT").describe("Delivery status"),
    last_telemetry_timestamp: z.string().nullable().optional().describe("Timestamp of last telemetry ping"),
    is_simulated: z.boolean().default(false).describe("True if running on simulated telemetry"),
    is_stale: z.boolean().default(false).describe("True if telemetry signal is older than threshold"),
    location_available: z.boolean().default(true).describe("True if coordinates are available"),
  }),
  component: (props: any) => {
    return React.createElement(TransferLiveMap, {
      data: props as TransferLiveMapData,
    });
  },
});

// ─── Archetype D: DualSignatureModal ─────────────────────────────────────────

export const OpenUIDualSignatureModal = defineComponent({
  name: "DualSignatureModal",
  description: "Presents high-consequence healthcare supply approval requiring dual-signature human authorization under separation of duties.",
  props: z.object({
    action_type: z.string().describe("Governance action category"),
    proposal_id: z.string().nullable().optional().describe("Unique proposal identifier"),
    medicine_name: z.string().describe("Medicine subject to approval"),
    quantity: z.number().describe("Quantity authorized"),
    unit: z.string().default("units").describe("Dispensing unit"),
    source_facility: z.string().nullable().optional().describe("Donor facility"),
    destination_facility: z.string().nullable().optional().describe("Recipient facility"),
    supplier_name: z.string().nullable().optional().describe("Supplier name"),
    estimated_cost: z.number().nullable().optional().describe("Total cost in currency units"),
    required_roles: z.array(z.string()).default(["FacilityManager", "Pharmacist"]).describe("Required distinct signatory roles"),
    primary_role: z.string().default("FacilityManager").describe("Primary role"),
    secondary_role: z.string().default("Pharmacist").describe("Secondary role"),
    status: z.enum(["PENDING", "PRIMARY_SIGNED", "APPROVED", "REJECTED"]).default("PENDING").describe("Approval status"),
    notes: z.string().nullable().optional().describe("Governance notes"),
    workflow_id: z.string().nullable().optional().describe("Associated workflow run ID"),
    approval_id: z.string().nullable().optional().describe("Associated approval entity ID"),
  }),
  component: (props: any) => {
    return React.createElement(DualSignatureModalCard, {
      data: props as DualSignatureCardData,
    });
  },
});

// ─── Archetype E: ExpiryBatchTable ───────────────────────────────────────────

export const OpenUIExpiryBatchTable = defineComponent({
  name: "ExpiryBatchTable",
  description: "Displays batch-level shelf life, expiry schedule, and risk tier audits across facilities.",
  props: z.object({
    medicine: z.string().nullable().optional().describe("Filtered medicine name"),
    window_days: z.number().default(90).describe("Expiry horizon window in days"),
    expiring_batches: z.array(z.any()).default([]).describe("List of expiring batch entries"),
    total_expiring: z.number().default(0).describe("Total expiring lots count"),
    critical_count: z.number().default(0).describe("Lots expiring within critical window"),
    warning_count: z.number().default(0).describe("Lots expiring within warning window"),
    notice_count: z.number().default(0).describe("Lots expiring within notice window"),
    batches_scanned: z.number().default(0).describe("Total batches scanned"),
    agent_findings: z.string().nullable().optional().describe("Specialist analytical summary"),
  }),
  component: (props: any) => {
    return React.createElement(ExpiryBatchTable, {
      data: props as ExpiryAuditData,
    });
  },
});

// ─── Archetype F: ContextualFollowUps ────────────────────────────────────────

export const OpenUIContextualFollowUps = defineComponent({
  name: "ContextualFollowUps",
  description: "Displays actionable next-step follow-up chips grounded in the current supply chain context.",
  props: z.object({
    intent: z.string().optional().describe("Active operational intent"),
    medicineName: z.string().optional().describe("Active medicine in context"),
    facilityName: z.string().optional().describe("Active facility in context"),
    chips: z.array(z.string()).default([]).describe("Actionable prompt strings"),
  }),
  component: (props: any) => {
    return React.createElement(ContextualFollowUps, {
      intent: props.intent,
      medicineName: props.medicineName,
      facilityName: props.facilityName,
      chips: props.chips,
      onSelectPrompt: () => {},
    });
  },
});

// ─── Aserona OpenUI Library Instance ─────────────────────────────────────────

export const aseronaOpenUILibrary = createLibrary({
  components: [
    OpenUIMedicineStockCard,
    OpenUIMultiFacilityCatalogueView,
    OpenUITransferLiveMap,
    OpenUIDualSignatureModal,
    OpenUIExpiryBatchTable,
    OpenUIContextualFollowUps,
  ],
});
