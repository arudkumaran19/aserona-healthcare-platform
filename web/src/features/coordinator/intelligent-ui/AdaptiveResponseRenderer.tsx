import React, { useMemo, useState } from "react";
import type { ChatMessage } from "../types";
import { MarkdownMessage } from "../MarkdownMessage";
import { MessageToolbar } from "./MessageToolbar";
import { ContextualFollowUps } from "./ContextualFollowUps";
import { MedicineStockCard, type MedicineStockData } from "./MedicineStockCard";
import type { CatalogueItem } from "./MedicineCatalogueTable";
import {
  StockThresholdChart,
  DemandRunwayChart,
} from "./AnalyticalCharts";
import { DecisionProposalCard } from "./DecisionProposalCard";
import { MultiFacilityCatalogueView, type FacilityStockMatrixItem } from "./MultiFacilityCatalogueView";
import { ExpiryBatchTable, type ExpiryAuditData } from "./ExpiryBatchTable";
import { TransferLiveMap, type TransferLiveMapData } from "./TransferLiveMap";
import { DualSignatureModalCard as DualSignatureModal, type DualSignatureCardData } from "./DualSignatureModal";
import { ExpiryRescueRecommendationCard, type ExpiryRescueCardData } from "./ExpiryRescueRecommendationCard";
import { SafetyStockAnalysisPanel, type SafetyStockData } from "./SafetyStockAnalysisPanel";
import { ColdChainAlertCard, type ColdChainAlertData } from "./ColdChainAlertCard";
import { MultiStopRoutePlanner, type MultiStopRouteData } from "./MultiStopRoutePlanner";
import { ReceivingVerificationPanel, type ReceivingVerificationData } from "./ReceivingVerificationPanel";
import { ProactiveRiskCard, type ProactiveRiskData } from "./ProactiveRiskCard";
import { OperationalAlertTimeline, type AlertTimelineEntry } from "./OperationalAlertTimeline";
import { NextBestActionPanel, type NextBestActionItem } from "./NextBestActionPanel";
import { SupplyShockScenarioBuilder, type SupplyShockScenarioData } from "./SupplyShockScenarioBuilder";
import { NationalSupplyExchangeDashboard, type NationalSupplyExchangeData } from "./NationalSupplyExchangeDashboard";
import { DynamicOperationalCanvas } from "../dynamic-canvas/DynamicOperationalCanvas";
import { ArrheniusStabilityGauge, type ArrheniusStabilityGaugeProps } from "../../../components/telemetry/ArrheniusStabilityGauge";
import { RecallContainmentRadar, type RecallContainmentRadarProps } from "../../../components/telemetry/RecallContainmentRadar";
import { EpidemicSurgeEnvelope, type EpidemicSurgeEnvelopeProps } from "../../../components/telemetry/EpidemicSurgeEnvelope";
import { EcoLogisticsPill, type EcoLogisticsPillProps } from "../../../components/telemetry/EcoLogisticsPill";
import { FormularyLogisticsMatrix, type FormularyLogisticsMatrixProps } from "../../../components/telemetry/FormularyLogisticsMatrix";
import { EcoLogisticsPanel, type EcoLogisticsPanelProps } from "../../../components/telemetry/EcoLogisticsPanel";
import { SupplierRiskPanel, type SupplierRiskPanelProps } from "../../../components/telemetry/SupplierRiskPanel";
import type { DynamicCanvasDSL } from "../dynamic-canvas/dynamicCanvasTypes";
import { Renderer as OpenUIRenderer } from "@openuidev/react-lang";
import { aseronaOpenUILibrary } from "./openuiLibrary";
import { AlertTriangle, Sparkles } from "lucide-react";
import "../coordinator.css";

// ─── Phase 03 Strongly-Typed Structured UI Contract ──────────────────────────

export interface ResponseMetadata {
  status: "success" | "partial" | "error";
  is_partial?: boolean;
  timestamp?: string;
  correlation_id?: string;
  errors?: string[];
}

export interface StructuredUIResponse {
  schema_version: string;
  message: string;
  response_type?: "openui" | "plain_text" | "hybrid";
  ui_component?: string | null;
  openui_lang?: string | null;
  component_props?: Record<string, unknown> | null;
  follow_up_chips?: string[];
  response_metadata?: ResponseMetadata;
}

// ─── Stage D: Strict Allowlist Component Registry ────────────────────────────

const ALLOWED_COMPONENTS = new Set([
  "MedicineStockCard",
  "MultiFacilityCatalogueView",
  "TransferLiveMap",
  "DualSignatureModal",
  "ExpiryBatchTable",
  "ContextualFollowUps",
  "ExpiryRescueRecommendationCard",
  "SafetyStockAnalysisPanel",
  "ColdChainAlertCard",
  "MultiStopRoutePlanner",
  "ReceivingVerificationPanel",
  "ProactiveRiskCard",
  "OperationalAlertTimeline",
  "NextBestActionPanel",
  "SupplyShockScenarioBuilder",
  "NationalSupplyExchangeDashboard",
  "DynamicOperationalCanvas",
  "ArrheniusStabilityGauge",
  "RecallContainmentRadar",
  "EpidemicSurgeEnvelope",
  "ATCSubstitutionMatrix",
  "EcoLogisticsPill",
  "FormularyLogisticsMatrix",
  "EcoLogisticsPanel",
  "SupplierRiskPanel",
]);

interface AdaptiveResponseRendererProps {
  message: ChatMessage;
  onSelectPrompt?: (promptText: string) => void;
  onRetry?: () => void;
  onEdit?: () => void;
  className?: string;
}

export function AdaptiveResponseRenderer({
  message,
  onSelectPrompt,
  onRetry,
  onEdit,
  className = "",
}: AdaptiveResponseRendererProps) {
  const isUser = message.sender === "user";
  const [openUIParseError, setOpenUIParseError] = useState<string | null>(null);

  // Parse structured data safely from workflow run
  const parsedData = useMemo(() => {
    if (!message.workflowRun?.resultJson) return null;
    try {
      return typeof message.workflowRun.resultJson === "string"
        ? JSON.parse(message.workflowRun.resultJson)
        : message.workflowRun.resultJson;
    } catch {
      return null;
    }
  }, [message.workflowRun]);

  // Extract structured UI payload (Phase 03 contract)
  // Extract Dynamic Canvas DSL (Phase 10 Composable UI Primitives)
  const dynamicCanvasDsl: DynamicCanvasDSL | null = useMemo(() => {
    if (!parsedData) return null;
    if (parsedData.dynamic_canvas && parsedData.dynamic_canvas.canvasId) {
      return parsedData.dynamic_canvas as DynamicCanvasDSL;
    }
    if (parsedData.canvas_dsl && parsedData.canvas_dsl.canvasId) {
      return parsedData.canvas_dsl as DynamicCanvasDSL;
    }
    if (parsedData.component_props?.dynamic_canvas) {
      return parsedData.component_props.dynamic_canvas as DynamicCanvasDSL;
    }
    return null;
  }, [parsedData]);

  const structuredUI: StructuredUIResponse | null = useMemo(() => {
    if (!parsedData) return null;
    if (parsedData.schema_version && parsedData.message) {
      return parsedData as StructuredUIResponse;
    }
    if (parsedData.structured_ui && typeof parsedData.structured_ui === "object") {
      return parsedData.structured_ui as StructuredUIResponse;
    }
    return null;
  }, [parsedData]);

  // Component allowlist resolution with safe fallback
  const resolvedComponent = useMemo(() => {
    if (!structuredUI?.ui_component) return null;
    const name = structuredUI.ui_component;
    if (!ALLOWED_COMPONENTS.has(name)) {
      console.warn(`[AdaptiveResponseRenderer] Unknown or unauthorized UI component identifier '${name}' rejected. Falling back to safe text.`);
      return null;
    }
    return name;
  }, [structuredUI]);

  // Extract catalogue items for legacy / markdown fallback
  const catalogueList: CatalogueItem[] | null = useMemo(() => {
    if (structuredUI?.ui_component === "MultiFacilityCatalogueView" && structuredUI.component_props?.items) {
      return structuredUI.component_props.items;
    }
    if (parsedData?.inventory_data?.catalogue && parsedData.inventory_data.catalogue.length > 0) {
      return parsedData.inventory_data.catalogue;
    }
    if (parsedData?.catalogue && parsedData.catalogue.length > 0) {
      return parsedData.catalogue;
    }
    const text = message.text || "";
    if (text.includes("|") && (text.includes("On Hand") || text.includes("Available") || text.includes("Min Stock"))) {
      const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|") && l.endsWith("|"));
      if (lines.length >= 4) {
        const header = lines[0].toLowerCase();
        if (header.includes("medicine")) {
          const items: CatalogueItem[] = [];
          for (let i = 2; i < lines.length; i++) {
            const cols = lines[i].split("|").map((c) => c.trim()).filter(Boolean);
            if (cols.length >= 4) {
              const name = cols[0];
              const unit = cols.length >= 5 ? cols[1] : "units";
              const minStock = parseFloat(cols.length >= 5 ? cols[2] : cols[1]) || 50;
              const onHand = parseFloat(cols.length >= 5 ? cols[3] : cols[2]) || 0;
              items.push({
                name,
                category: name.includes("Amox") || name.includes("Azith") ? "Antibiotics" : name.includes("Paracetamol") || name.includes("Ibu") ? "Analgesics" : "Essential",
                total_stock: onHand,
                min_stock: minStock,
                status: onHand >= minStock ? "Adequate" : "Below",
                facilities_count: Math.min(4, Math.max(1, Math.round(onHand / 500) || 1)),
                unit,
              });
            }
          }
          if (items.length > 0) return items;
        }
      }
    }
    return null;
  }, [parsedData, message.text, structuredUI]);

  // Extract inventory data for legacy fallback
  const legacyInventoryData: MedicineStockData | null = useMemo(() => {
    if (structuredUI?.ui_component === "MedicineStockCard" && structuredUI.component_props) {
      return structuredUI.component_props as unknown as MedicineStockData;
    }
    if (catalogueList && catalogueList.length > 0) return null;

    const rawInv = parsedData?.inventory_data || parsedData?.inventoryData;
    if (rawInv) {
      if (rawInv.not_found || rawInv.stock_on_hand === null || rawInv.stock_on_hand === undefined) {
        return null;
      }
      if (rawInv.medicine === "Essential Pharmaceutical") {
        return null;
      }
      const minThresh = Number(rawInv.minimum_stock_threshold ?? rawInv.minimumStockThreshold ?? rawInv.minimum_stock_level ?? rawInv.minimumStockLevel ?? rawInv.minStock ?? 50);
      const stock = Number(rawInv.stock_on_hand ?? rawInv.stockOnHand ?? rawInv.usableStock ?? 0);
      const avail = Number(rawInv.available_stock ?? rawInv.availableStock ?? rawInv.usableStock ?? stock);
      return {
        medicine: rawInv.medicine || parsedData?.medicine || "Requested Medicine",
        facility: rawInv.facility || parsedData?.facility || "Facility",
        stock_on_hand: stock,
        available_stock: avail,
        reserved_stock: Number(rawInv.reserved_stock ?? rawInv.reservedStock ?? 0),
        minimum_stock_threshold: minThresh,
        unit: rawInv.unit || parsedData?.unit || "units",
        stock_status: rawInv.stock_status || (avail < minThresh ? "CRITICAL_DEFICIT" : "NORMAL"),
        active_batches: rawInv.active_batches || rawInv.activeBatches || [],
        facility_breakdown: rawInv.facility_breakdown || parsedData?.inventory_data?.facility_breakdown,
      };
    }
    if (parsedData?.not_found) return null;
    if (parsedData && parsedData.medicine && parsedData.medicine !== "Essential Pharmaceutical" && (parsedData.usableStock !== undefined || parsedData.stock_on_hand !== undefined)) {
      const stock = Number(parsedData.usableStock ?? parsedData.stock_on_hand ?? 0);
      const minThresh = Number(parsedData.minimum_stock_threshold ?? parsedData.minimumStockLevel ?? parsedData.minimum_stock_level ?? parsedData.minStock ?? 50);
      return {
        medicine: parsedData.medicine,
        facility: parsedData.facility || "Central Facility",
        stock_on_hand: Number(parsedData.stock_on_hand ?? stock),
        available_stock: stock,
        reserved_stock: Number(parsedData.reserved_stock ?? parsedData.reservedStock ?? 0),
        minimum_stock_threshold: minThresh,
        unit: parsedData.unit || "units",
        stock_status: stock < minThresh ? "CRITICAL_DEFICIT" : "NORMAL",
        active_batches: parsedData.active_batches || [],
        facility_breakdown: parsedData.facility_breakdown || parsedData.inventory_data?.facility_breakdown,
      };
    }
    return null;
  }, [parsedData, catalogueList, structuredUI]);

  // Extract expiry data for legacy fallback
  const legacyExpiryData: ExpiryAuditData | null = useMemo(() => {
    if (structuredUI?.ui_component === "ExpiryBatchTable" && structuredUI.component_props) {
      return structuredUI.component_props as unknown as ExpiryAuditData;
    }
    const rawInv = parsedData?.inventory_data || parsedData?.inventoryData;
    if (rawInv?.expiry_audit === true && rawInv.expiring_batches) {
      return rawInv as ExpiryAuditData;
    }
    return null;
  }, [parsedData, structuredUI]);

  const shortageData = useMemo(() => {
    if (catalogueList && catalogueList.length > 0) return null;
    const rawShortage = parsedData?.shortage_analysis || parsedData?.shortageAnalysis;
    if (rawShortage) {
      if (rawShortage.medicine === "Essential Pharmaceutical") return null;
      return rawShortage;
    }
    if (parsedData && (parsedData.dailyBurnRate !== undefined || parsedData.daysOfSupply !== undefined)) {
      return {
        daily_consumption_rate: Number(parsedData.dailyBurnRate ?? 14.5),
        days_of_supply_remaining: Number(parsedData.daysOfSupply ?? 0.8),
        forecast_horizon_days: Number(parsedData.forecastHorizonDays ?? 30),
        projected_deficit_units: Number(parsedData.projectedDeficit ?? 423),
      };
    }
    return null;
  }, [parsedData, catalogueList]);

  const redistProposal = parsedData?.redistribution_proposal || parsedData?.redistributionProposal || null;
  const procurProposal = parsedData?.procurement_proposal || parsedData?.procurementProposal || null;
  const intent = parsedData?.intent || message.intent || message.workflowRun?.workflowType;

  // Medicine & facility names
  const medicineName =
    legacyInventoryData?.medicine ||
    parsedData?.medicine_name ||
    parsedData?.medicine ||
    "Requested Medicine";
  const facilityName =
    legacyInventoryData?.facility ||
    parsedData?.facility_name ||
    parsedData?.facility ||
    "Facility";

  // Analytical charts conditions
  const textLower = (message.text || "").toLowerCase();
  const showStockThresholdChart =
    !catalogueList &&
    !structuredUI &&
    legacyInventoryData &&
    legacyInventoryData.stock_on_hand !== undefined &&
    legacyInventoryData.minimum_stock_threshold !== undefined &&
    (textLower.includes("chart") ||
      textLower.includes("stock vs minimum threshold") ||
      textLower.includes("threshold chart") ||
      textLower.includes("distinct facilit") ||
      textLower.includes("each facilit") ||
      textLower.includes("across facilit") ||
      Boolean(legacyInventoryData.facility_breakdown && legacyInventoryData.facility_breakdown.length > 1));

  const showDemandRunwayChart =
    !catalogueList &&
    !structuredUI &&
    shortageData &&
    shortageData.daily_consumption_rate !== undefined &&
    shortageData.days_of_supply_remaining !== undefined &&
    (intent === "DemandForecast" ||
      intent === "ShortageAnalysis" ||
      textLower.includes("forecast") ||
      textLower.includes("consumption") ||
      textLower.includes("demand") ||
      textLower.includes("runway") ||
      textLower.includes("burn rate") ||
      textLower.includes("days of supply") ||
      textLower.includes("runway chart") ||
      textLower.includes("forecast chart"));

  const proposalType =
    redistProposal?.feasible && procurProposal?.needed
      ? "combined"
      : redistProposal?.feasible
      ? "redistribution"
      : procurProposal?.needed
      ? "procurement"
      : null;

  // Message content display
  const displayContent = useMemo(() => {
    if (structuredUI?.message) {
      return structuredUI.message;
    }
    if (!message.text) return "";
    if (catalogueList && catalogueList.length > 0) {
      const stripped = message.text
        .replace(/\|[^\r\n]+\|(\r?\n)?/g, "")
        .replace(/\n\s*\n\s*\n/g, "\n\n")
        .trim();
      return stripped || "Here are the available medicines with current stock levels compared to minimum thresholds across all facilities:";
    }
    if (legacyExpiryData) {
      if (legacyExpiryData.total_expiring > 0) {
        return `Authoritative batch expiry audit across registered healthcare facilities. Found **${legacyExpiryData.total_expiring} expiring lots** within the next ${legacyExpiryData.window_days} days (${legacyExpiryData.batches_scanned} total batches scanned):`;
      }
      return `All batches across our facilities are well within safe shelf life. No lots expiring within the next ${legacyExpiryData.window_days} days (${legacyExpiryData.batches_scanned} batches scanned).`;
    }
    return message.text;
  }, [message.text, catalogueList, legacyExpiryData, structuredUI]);

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Partial result disclaimer banner */}
      {!isUser && structuredUI?.response_metadata?.is_partial && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          <span>Notice: Partial operational response: some specialist metrics could not be verified from backend.</span>
        </div>
      )}

      {/* 1. Main Conversational Answer / Markdown */}
      <div className="text-slate-800 text-[13px] leading-relaxed">
        {isUser ? (
          <span className="whitespace-pre-wrap">{message.text}</span>
        ) : (
          <MarkdownMessage content={displayContent} />
        )}
      </div>

      {/* 1. Primary: Dynamic Operational Canvas (Phase 10 Composable UI Primitives Engine) */}
      {!isUser && dynamicCanvasDsl && (
        <div className="my-2">
          <DynamicOperationalCanvas
            dsl={dynamicCanvasDsl}
            onActionGateSubmit={(actionId, payload) => {
              onSelectPrompt?.(`Authorize action ${actionId}: ${JSON.stringify(payload)}`);
            }}
          />
        </div>
      )}

      {/* 2. Primary: OpenUI by Thesys Generative UI Engine */}
      {!isUser && structuredUI?.openui_lang && !openUIParseError && (
        <div className="my-2 border border-teal-100 rounded-xl p-0.5 bg-gradient-to-b from-teal-50/20 to-transparent">
          <div className="flex items-center gap-1.5 px-3 py-1 text-[10px] text-teal-700 font-medium border-b border-teal-100/60 mb-1">
            <Sparkles className="w-3 h-3 text-teal-600" />
            <span>Generative Interface powered by OpenUI (Thesys)</span>
          </div>
          <OpenUIRenderer
            response={structuredUI.openui_lang}
            library={aseronaOpenUILibrary}
            onError={(err: unknown) => {
              console.warn("[OpenUI] Parser error, failing over to verified React archetype:", err);
              setOpenUIParseError(String(err));
            }}
          />
        </div>
      )}

      {/* 2b. Secondary: Direct Validated Archetype Rendering (fallback if OpenUI Lang is absent or in failover) */}
      {!isUser && resolvedComponent && structuredUI?.component_props && (!structuredUI.openui_lang || Boolean(openUIParseError)) && (
        <div className="my-1.5">
          {resolvedComponent === "MedicineStockCard" && (
            <MedicineStockCard
              data={structuredUI.component_props as unknown as MedicineStockData}
              onQuickAction={onSelectPrompt}
            />
          )}

          {resolvedComponent === "MultiFacilityCatalogueView" && (
            <MultiFacilityCatalogueView
              items={(structuredUI.component_props.items as unknown as CatalogueItem[]) || []}
              matrixData={structuredUI.component_props.matrix_data as unknown as FacilityStockMatrixItem[] | undefined}
              totalMedicines={structuredUI.component_props.total_medicines as unknown as number | undefined}
              activeFacilities={structuredUI.component_props.active_facilities as unknown as number | undefined}
              aboveThresholdCount={structuredUI.component_props.above_threshold_count as unknown as number | undefined}
              belowThresholdCount={structuredUI.component_props.below_threshold_count as unknown as number | undefined}
              onSelectMedicine={(medName) =>
                onSelectPrompt?.(`What is the current stock of ${medName}?`)
              }
            />
          )}

          {resolvedComponent === "TransferLiveMap" && (
            <TransferLiveMap
              data={structuredUI.component_props as unknown as TransferLiveMapData}
              onQuickAction={onSelectPrompt}
            />
          )}

          {resolvedComponent === "DualSignatureModal" && (
            <DualSignatureModal
              data={structuredUI.component_props as unknown as DualSignatureCardData}
              onQuickAction={onSelectPrompt}
            />
          )}

          {resolvedComponent === "ExpiryBatchTable" && (
            <ExpiryBatchTable
              data={structuredUI.component_props as unknown as ExpiryAuditData}
              onSelectMedicine={(medName) =>
                onSelectPrompt?.(`What is the current stock of ${medName}?`)
              }
            />
          )}

          {resolvedComponent === "ExpiryRescueRecommendationCard" && (
            <ExpiryRescueRecommendationCard
              data={structuredUI.component_props as unknown as ExpiryRescueCardData}
            />
          )}

          {resolvedComponent === "SafetyStockAnalysisPanel" && (
            <SafetyStockAnalysisPanel
              data={structuredUI.component_props as unknown as SafetyStockData}
            />
          )}

          {resolvedComponent === "ColdChainAlertCard" && (
            <ColdChainAlertCard
              data={structuredUI.component_props as unknown as ColdChainAlertData}
            />
          )}

          {resolvedComponent === "MultiStopRoutePlanner" && (
            <MultiStopRoutePlanner
              data={structuredUI.component_props as unknown as MultiStopRouteData}
            />
          )}

          {resolvedComponent === "ReceivingVerificationPanel" && (
            <ReceivingVerificationPanel
              data={structuredUI.component_props as unknown as ReceivingVerificationData}
            />
          )}

          {resolvedComponent === "ProactiveRiskCard" && (
            <ProactiveRiskCard
              data={structuredUI.component_props as unknown as ProactiveRiskData}
            />
          )}

          {resolvedComponent === "OperationalAlertTimeline" && (
            <OperationalAlertTimeline
              alerts={(structuredUI.component_props?.alerts as unknown as AlertTimelineEntry[]) || []}
            />
          )}

          {resolvedComponent === "NextBestActionPanel" && (
            <NextBestActionPanel
              actions={(structuredUI.component_props?.actions as unknown as NextBestActionItem[]) || []}
              onActionClick={(act) => onSelectPrompt?.(`Execute action: ${act.title}`)}
            />
          )}

          {resolvedComponent === "SupplyShockScenarioBuilder" && (
            <SupplyShockScenarioBuilder
              data={structuredUI.component_props as unknown as SupplyShockScenarioData}
            />
          )}

          {resolvedComponent === "NationalSupplyExchangeDashboard" && (
            <NationalSupplyExchangeDashboard
              data={structuredUI.component_props as unknown as NationalSupplyExchangeData}
            />
          )}

          {resolvedComponent === "ArrheniusStabilityGauge" && (
            <ArrheniusStabilityGauge {...(structuredUI.component_props as unknown as ArrheniusStabilityGaugeProps)} />
          )}

          {resolvedComponent === "RecallContainmentRadar" && (
            <RecallContainmentRadar {...(structuredUI.component_props as unknown as RecallContainmentRadarProps)} />
          )}

          {resolvedComponent === "EpidemicSurgeEnvelope" && (
            <EpidemicSurgeEnvelope {...(structuredUI.component_props as unknown as EpidemicSurgeEnvelopeProps)} />
          )}

          {resolvedComponent === "ATCSubstitutionMatrix" && (
            <FormularyLogisticsMatrix {...(structuredUI.component_props as unknown as FormularyLogisticsMatrixProps)} />
          )}

          {resolvedComponent === "EcoLogisticsPill" && (
            <EcoLogisticsPill {...(structuredUI.component_props as unknown as EcoLogisticsPillProps)} />
          )}

          {resolvedComponent === "FormularyLogisticsMatrix" && (
            <FormularyLogisticsMatrix {...(structuredUI.component_props as unknown as FormularyLogisticsMatrixProps)} />
          )}

          {resolvedComponent === "EcoLogisticsPanel" && (
            <EcoLogisticsPanel {...(structuredUI.component_props as unknown as EcoLogisticsPanelProps)} />
          )}

          {resolvedComponent === "SupplierRiskPanel" && (
            <SupplierRiskPanel {...(structuredUI.component_props as unknown as SupplierRiskPanelProps)} />
          )}
        </div>
      )}

      {/* 3. Backward Compatibility Fallbacks (when structured_ui is not provided) */}
      {!isUser && !resolvedComponent && !structuredUI?.openui_lang && (
        <>
          {catalogueList && catalogueList.length > 0 && (
            <MultiFacilityCatalogueView
              items={catalogueList}
              matrixData={parsedData?.inventory_data?.facility_matrix}
              totalMedicines={parsedData?.inventory_data?.total_medicines}
              activeFacilities={parsedData?.inventory_data?.active_facilities}
              aboveThresholdCount={parsedData?.inventory_data?.above_threshold_count}
              belowThresholdCount={parsedData?.inventory_data?.below_threshold_count}
              onSelectMedicine={(medName) =>
                onSelectPrompt?.(`What is the current stock of ${medName}?`)
              }
            />
          )}

          {legacyExpiryData && !catalogueList && (
            <ExpiryBatchTable
              data={legacyExpiryData}
              onSelectMedicine={(medName) =>
                onSelectPrompt?.(`What is the current stock of ${medName}?`)
              }
            />
          )}

          {legacyInventoryData && !catalogueList && !legacyExpiryData && legacyInventoryData.stock_on_hand !== undefined && (
            <MedicineStockCard
              data={legacyInventoryData}
              onQuickAction={onSelectPrompt}
            />
          )}

          {showDemandRunwayChart && shortageData && (
            <DemandRunwayChart
              medicine={medicineName}
              usableStock={legacyInventoryData?.available_stock ?? 300}
              dailyConsumptionRate={shortageData.daily_consumption_rate}
              daysOfSupply={shortageData.days_of_supply_remaining}
              forecastHorizonDays={shortageData.forecast_horizon_days || 30}
              unit={legacyInventoryData?.unit || "units"}
            />
          )}

          {showStockThresholdChart && legacyInventoryData && (
            <StockThresholdChart
              medicine={medicineName}
              usableStock={legacyInventoryData.available_stock ?? legacyInventoryData.stock_on_hand}
              reservedStock={legacyInventoryData.reserved_stock ?? 0}
              minimumThreshold={legacyInventoryData.minimum_stock_threshold}
              unit={legacyInventoryData.unit || "units"}
              facilities={legacyInventoryData.facility_breakdown}
            />
          )}

          {proposalType && (
            <DecisionProposalCard
              type={proposalType}
              medicineName={medicineName}
              redistribution={redistProposal}
              procurement={procurProposal}
            />
          )}
        </>
      )}

      {/* 4. Contextual Follow-Up Suggestions / Chips */}
      {!isUser && onSelectPrompt && (
        <ContextualFollowUps
          intent={intent}
          medicineName={medicineName}
          facilityName={facilityName}
          chips={structuredUI?.follow_up_chips}
          onSelectPrompt={onSelectPrompt}
        />
      )}

      {/* 5. Action Toolbar */}
      <MessageToolbar
        textToCopy={message.text}
        timestamp={message.timestamp}
        isUser={isUser}
        status={message.status}
        isEdited={message.isEdited}
        onRetry={onRetry}
        onEdit={onEdit}
      />
    </div>
  );
}
