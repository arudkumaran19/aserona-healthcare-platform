/**
 * EcoLogisticsPanel.tsx
 * Healthcare Intelligence Visualizer for Green Freight & Carbon Accounting.
 * Standards: ISO 14083:2023 / GLEC Framework v3.0.
 * Anti-Fabrication Guardrail: Explicitly labels modeled factors vs verified telemetry.
 */
import React, { useState } from "react";
import {
  Leaf,
  Truck,
  TrendingDown,
  Gauge,
  ThermometerSnowflake,
  Info,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Radio,
  Clock,
  Layers,
} from "lucide-react";

export type VehicleClassification =
  | "ELECTRIC_COLD_VAN"
  | "REFRIGERATED_LIGHT_VAN"
  | "RIGID_REEFER_TRUCK"
  | "HEAVY_REEFER_TRUCK"
  | "AMBIENT_STANDARD_VAN";

export interface RouteWaypoint {
  facilityId: string;
  facilityName: string;
  sequenceOrder: number;
  estimatedArrivalMinutes?: number;
  latitude?: number;
  longitude?: number;
}

export interface RouteLeg {
  fromFacilityName: string;
  toFacilityName: string;
  distanceKm: number;
  durationMinutes: number;
  legEmissionsCo2eKg?: number;
}

export interface OptimizedRouteInfo {
  routeId?: string;
  originFacilityName: string;
  destinationFacilityName?: string;
  totalDistanceKm: number;
  totalDurationMinutes: number;
  stopsCount?: number;
  waypoints?: RouteWaypoint[];
  legs?: RouteLeg[];
  optimizationMethod?: string;
}

export interface RouteAlternativeScenario {
  id: string;
  scenarioName: string;
  routeMode: "DIRECT_POINT_TO_POINT" | "CONSOLIDATED_MILK_RUN" | "ECO_SPEED_CORRIDOR";
  totalDistanceKm: number;
  totalDurationMinutes: number;
  estimatedCo2eKg: number;
  co2eSavingsPct: number;
  donorRetentionSafe: boolean;
  donorRetentionDays?: number;
  rationale: string;
}

export interface CalculationAssumptions {
  standardsFramework: string;
  fuelType: string;
  fuelConsumptionBaselineL100km?: number;
  gridCarbonIntensityKgKwh?: number;
  emptyRunningBackhaulFactorPct: number;
  coolingSetpointCelsius?: number;
  ambientDeltaCelsius?: number;
  truAuxiliaryDrawLPerHour?: number;
  wellToWheelFactorPct?: number;
}

export interface EcoLogisticsPanelProps {
  route: OptimizedRouteInfo;
  vehicleType: VehicleClassification;
  payloadUtilizationPct: number;
  estimatedCo2eKg: number;
  emissionFactorSource: string;
  refrigerationEnergyKwh?: number;
  truFuelEquivalentLiters?: number;
  alternatives?: RouteAlternativeScenario[];
  assumptions?: CalculationAssumptions;
  isTelemetryVerified?: boolean;
  sensorId?: string;
  onSelectAlternative?: (scenarioId: string) => void;
  className?: string;
}

const VEHICLE_LABELS: Record<
  VehicleClassification,
  { name: string; capacity: string; fuel: string }
> = {
  ELECTRIC_COLD_VAN: {
    name: "Electric Cold-Van (BEV < 3.5t)",
    capacity: "0.8 Tonne Payload",
    fuel: "Battery Electric",
  },
  REFRIGERATED_LIGHT_VAN: {
    name: "Refrigerated Light Van (< 3.5t)",
    capacity: "1.2 Tonne Payload",
    fuel: "Diesel (B7)",
  },
  RIGID_REEFER_TRUCK: {
    name: "Rigid Reefer Truck (7.5t–12t)",
    capacity: "4.5 Tonne Payload",
    fuel: "Diesel (B7)",
  },
  HEAVY_REEFER_TRUCK: {
    name: "Heavy Reefer Truck (16t–26t)",
    capacity: "14.0 Tonne Payload",
    fuel: "Diesel (B7)",
  },
  AMBIENT_STANDARD_VAN: {
    name: "Standard Ambient Van (< 3.5t)",
    capacity: "1.5 Tonne Payload",
    fuel: "Diesel (B7)",
  },
};

export function EcoLogisticsPanel({
  route,
  vehicleType,
  payloadUtilizationPct,
  estimatedCo2eKg,
  emissionFactorSource,
  refrigerationEnergyKwh,
  truFuelEquivalentLiters,
  alternatives = [],
  assumptions,
  isTelemetryVerified = false,
  sensorId,
  onSelectAlternative,
  className = "",
}: EcoLogisticsPanelProps) {
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    alternatives[0]?.id || "baseline"
  );

  const vehicleInfo = VEHICLE_LABELS[vehicleType] || {
    name: vehicleType,
    capacity: "Standard Payload",
    fuel: "Diesel",
  };

  const isOptimalPayload = payloadUtilizationPct >= 75;
  const isModeratePayload = payloadUtilizationPct >= 50 && payloadUtilizationPct < 75;

  const payloadBarColor = isOptimalPayload
    ? "bg-emerald-500"
    : isModeratePayload
    ? "bg-amber-500"
    : "bg-rose-500";

  return (
    <div
      role="region"
      aria-label="EcoLogistics Environmental Telemetry & Carbon Accounting Panel"
      className={`p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-sm space-y-5 text-slate-800 dark:text-slate-100 ${className}`}
    >
      {/* 1. Header with Model Fidelity Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shadow-xs">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              EcoLogistics Green Freight & Emissions Accounting
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Corridor: <span className="font-semibold text-slate-700 dark:text-slate-300">{route.originFacilityName}</span>
              {route.destinationFacilityName ? ` → ${route.destinationFacilityName}` : ` (${route.stopsCount ?? route.waypoints?.length ?? 1} stops)`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isTelemetryVerified ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs"
            >
              <Radio className="w-3.5 h-3.5 motion-safe:animate-pulse text-emerald-600" />
              <span>TELEMETRY VERIFIED {sensorId ? `(${sensorId})` : ""}</span>
            </span>
          ) : (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-2xs"
            >
              <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>MODELLED ESTIMATE ({emissionFactorSource || "ISO 14083 / GLEC v3.0"})</span>
            </span>
          )}
        </div>
      </div>

      {/* 2. Primary Metrics Bento Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Route Distance */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Route Distance</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {route.totalDistanceKm.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">km</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            ~{Math.round(route.totalDurationMinutes)} min transit time
          </span>
        </div>

        {/* Payload Utilization */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Payload Utilization</span>
            <Gauge className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {payloadUtilizationPct.toFixed(0)}%
            </span>
            <span className="text-xs text-slate-500 font-medium">capacity</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 mt-2 overflow-hidden">
            <div
              className={`h-1.5 rounded-full ${payloadBarColor}`}
              style={{ width: `${Math.min(100, Math.max(0, payloadUtilizationPct))}%` }}
            />
          </div>
        </div>

        {/* Refrigeration Energy */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Refrigeration Energy</span>
            <ThermometerSnowflake className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">
              {refrigerationEnergyKwh !== undefined
                ? refrigerationEnergyKwh.toFixed(1)
                : truFuelEquivalentLiters !== undefined
                ? truFuelEquivalentLiters.toFixed(1)
                : "N/A"}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {refrigerationEnergyKwh !== undefined ? "kWh" : truFuelEquivalentLiters !== undefined ? "L diesel" : ""}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            {refrigerationEnergyKwh !== undefined ? "Electric TRU draw" : truFuelEquivalentLiters !== undefined ? "Auxiliary TRU fuel" : "Ambient route"}
          </span>
        </div>

        {/* Estimated Emissions */}
        <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
          <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
            <span>Estimated Emissions</span>
            <TrendingDown className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-emerald-900 dark:text-emerald-100">
              {estimatedCo2eKg.toFixed(1)}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">kg CO2e</span>
          </div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 block">
            Well-to-Wheel (WTW)
          </span>
        </div>
      </div>

      {/* 3. Vehicle Classification Strip */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Truck className="w-4 h-4 text-slate-500" />
          <span>Vehicle: <strong>{vehicleInfo.name}</strong></span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <span>Rating: {vehicleInfo.capacity}</span>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <span>Fuel: {vehicleInfo.fuel}</span>
        </div>
        <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
          Factor: {emissionFactorSource || "ISO 14083 / GLEC v3.0"}
        </div>
      </div>

      {/* 4. Alternative Route & Consolidation Scenarios */}
      {alternatives.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-600" />
              Route Consolidation & Decarbonization Scenarios
            </h4>
            <span className="text-[11px] text-slate-400">Baseline comparison</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {alternatives.map((alt) => {
              const isSelected = activeScenarioId === alt.id;
              const isMilkRun = alt.routeMode === "CONSOLIDATED_MILK_RUN";

              return (
                <div
                  key={alt.id}
                  onClick={() => {
                    setActiveScenarioId(alt.id);
                    onSelectAlternative?.(alt.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setActiveScenarioId(alt.id);
                      onSelectAlternative?.(alt.id);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 shadow-xs ring-1 ring-emerald-500"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between pb-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {alt.scenarioName}
                    </span>
                    {alt.co2eSavingsPct > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">
                        -{alt.co2eSavingsPct.toFixed(0)}% CO2e
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                        Baseline
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 my-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Distance:</span>
                      <span className="font-mono font-medium">{alt.totalDistanceKm.toFixed(1)} km</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Emissions:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {alt.estimatedCo2eKg.toFixed(1)} kg CO2e
                      </span>
                    </div>
                    {isMilkRun && alt.donorRetentionSafe && (
                      <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Donor retention safe ({alt.donorRetentionDays ?? 45}d buffer)</span>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {alt.rationale}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Calculation Assumptions Disclosure */}
      <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => setShowAssumptions(!showAssumptions)}
          aria-expanded={showAssumptions}
          aria-controls="eco-assumptions-details"
          className="flex items-center justify-between w-full text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
        >
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-400" />
            Calculation Assumptions & Mathematical Factors
          </span>
          {showAssumptions ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showAssumptions && (
          <div id="eco-assumptions-details" className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400">Standards Framework: </span>
                <span className="font-mono font-semibold">{assumptions?.standardsFramework || "ISO 14083:2023 / GLEC v3.0"}</span>
              </div>
              <div>
                <span className="text-slate-400">Fuel Allocation: </span>
                <span className="font-mono font-semibold">{assumptions?.fuelType || "Ultra-Low Sulfur Diesel (B7)"}</span>
              </div>
              <div>
                <span className="text-slate-400">Empty Backhaul Allocation: </span>
                <span className="font-mono font-semibold">{assumptions?.emptyRunningBackhaulFactorPct ?? 20}% return allowance</span>
              </div>
              <div>
                <span className="text-slate-400">Well-to-Wheel Upstream Factor: </span>
                <span className="font-mono font-semibold">+{assumptions?.wellToWheelFactorPct ?? 21}% (Well-to-Tank WTT)</span>
              </div>
              {assumptions?.coolingSetpointCelsius !== undefined && (
                <div>
                  <span className="text-slate-400">Cold-Chain Setpoint: </span>
                  <span className="font-mono font-semibold">{assumptions.coolingSetpointCelsius}°C (ΔT = {assumptions.ambientDeltaCelsius ?? 26}°C vs ambient)</span>
                </div>
              )}
              {assumptions?.truAuxiliaryDrawLPerHour !== undefined && (
                <div>
                  <span className="text-slate-400">TRU Auxiliary Fuel Rate: </span>
                  <span className="font-mono font-semibold">{assumptions.truAuxiliaryDrawLPerHour} L/hour auxiliary diesel</span>
                </div>
              )}
            </div>
            <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-700">
              Notice: Direct tailpipe emissions are calculated per activity unit (tonne-km) according to vehicle weight classification. Empty runs are apportioned according to ISO 14083 transport chain allocation principles.
            </p>
          </div>
        )}
      </div>

      {/* 6. Anti-Fabrication Notice & Guardrail Footer */}
      <div
        role="note"
        aria-label="Guardrail Notice: Emissions values are deterministic models calculated using ISO 14083 / GLEC Framework v3.0 activity factors. They are not direct exhaust sensor measurements unless tagged as Telemetry Verified."
        data-testid="ecologistics-guardrail-notice"
        className="p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2"
      >
        <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <strong className="font-semibold">Guardrail Notice: </strong>
          Emissions values are deterministic models calculated using ISO 14083 / GLEC Framework v3.0 activity factors. They are not direct exhaust sensor measurements unless tagged as <span className="italic">Telemetry Verified</span>.
        </div>
      </div>
    </div>
  );
}
