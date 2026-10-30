import React, { useState } from "react";
import {
  Truck,
  Navigation,
  Clock,
  MapPin,
  AlertCircle,
  ShieldCheck,
  Radio,
  Eye,
  RotateCcw,
} from "lucide-react";
import TransferLiveMapLeaflet from "@/features/redistribution/TransferLiveMap";

export interface TransferLiveMapData {
  transfer_id?: string;
  source_facility_name: string;
  source_coords: [number, number];
  destination_facility_name: string;
  destination_coords: [number, number];
  vehicle_coords?: [number, number] | null;
  waypoints?: Array<{ latitude: number; longitude: number; label?: string }>;
  distance_km?: number;
  duration_minutes?: number;
  status: string;
  last_telemetry_timestamp?: string;
  is_simulated?: boolean;
  is_stale?: boolean;
  location_available?: boolean;
}

interface TransferLiveMapCardProps {
  data: TransferLiveMapData;
  onQuickAction?: (promptText: string) => void;
  className?: string;
}

export function TransferLiveMap({
  data,
  onQuickAction,
  className = "",
}: TransferLiveMapCardProps) {
  const [showFullMap, setShowFullMap] = useState(true);

  const isLocationAvailable = data.location_available !== false && Boolean(data.source_coords && data.destination_coords);

  const statusColors: Record<string, { bg: string; text: string; border: string }> = {
    IN_TRANSIT: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
    DISPATCHED: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
    DELIVERED: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
    COMPLETED: { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
    PENDING: { bg: "bg-slate-50", text: "text-slate-700", border: "border-slate-200" },
  };

  const currentStatus = statusColors[data.status.toUpperCase()] || statusColors.IN_TRANSIT;

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden text-xs my-2 ${className}`}
      data-testid="transfer-live-map-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded bg-teal-100 text-teal-700">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-slate-800 text-[13px]">
              Live Transfer & Delivery Tracking
            </span>
            {data.transfer_id && (
              <span className="ml-2 font-mono text-[11px] text-slate-500">
                #{data.transfer_id}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {data.is_simulated && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
              <Radio className="w-2.5 h-2.5" />
              Simulated Telemetry
            </span>
          )}
          {data.is_stale && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
              <Clock className="w-2.5 h-2.5" />
              Stale Signal
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${currentStatus.bg} ${currentStatus.text} ${currentStatus.border}`}
          >
            {data.status.replace(/_/g, " ")}
          </span>
        </div>
      </div>

      {/* Transit Route Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-slate-50/50 border-b border-slate-100 text-[11px]">
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Origin</span>
          <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
            {data.source_facility_name}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Destination</span>
          <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5 truncate">
            <MapPin className="w-3 h-3 text-rose-600 shrink-0" />
            {data.destination_facility_name}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Distance</span>
          <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
            <Navigation className="w-3 h-3 text-blue-600 shrink-0" />
            {data.distance_km !== undefined ? `${data.distance_km.toFixed(1)} km` : "Pending routing"}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Estimated Transit</span>
          <span className="font-medium text-slate-800 flex items-center gap-1 mt-0.5">
            <Clock className="w-3 h-3 text-amber-600 shrink-0" />
            {data.duration_minutes !== undefined ? `${Math.round(data.duration_minutes)} mins` : "Pending ETA"}
          </span>
        </div>
      </div>

      {/* Map View or Fallback */}
      {isLocationAvailable ? (
        <div className="relative">
          {showFullMap ? (
            <div className="h-64 w-full">
              <TransferLiveMapLeaflet
                sourceFacilityName={data.source_facility_name}
                sourceCoords={data.source_coords}
                destinationFacilityName={data.destination_facility_name}
                destinationCoords={data.destination_coords}
                vehicleCoords={data.vehicle_coords}
                waypoints={data.waypoints}
                distanceKm={data.distance_km}
                durationMinutes={data.duration_minutes}
                status={data.status}
                showSimulationControls={false}
              />
            </div>
          ) : (
            <div className="py-6 px-4 text-center bg-slate-50 text-slate-500">
              <p>Map view minimized.</p>
              <button
                type="button"
                onClick={() => setShowFullMap(true)}
                className="mt-2 text-teal-600 font-medium hover:underline inline-flex items-center gap-1"
              >
                <Eye className="w-3 h-3" /> Show live map
              </button>
            </div>
          )}

          {data.last_telemetry_timestamp && (
            <div className="px-3 py-1.5 bg-white/95 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
              <span>Telemetry ping: {new Date(data.last_telemetry_timestamp).toLocaleTimeString()}</span>
              <span className="text-slate-400">Deterministic Haversine & OpenRouteService Engine</span>
            </div>
          )}
        </div>
      ) : (
        <div className="py-8 px-4 text-center bg-slate-50/70 border-t border-slate-100">
          <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" />
          <h4 className="font-medium text-slate-800 text-[13px]">Live GPS Telemetry Unavailable</h4>
          <p className="text-slate-500 text-[11px] max-w-sm mx-auto mt-1">
            Real-time coordinates are currently not reporting for this transfer vehicle. Origin and destination dispatch records remain authoritative.
          </p>
          <div className="mt-3 flex items-center justify-center gap-2">
            {onQuickAction && (
              <button
                type="button"
                onClick={() => onQuickAction(`Check current dispatch status for transfer ${data.transfer_id || ""}`)}
                className="px-2.5 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-medium hover:bg-slate-300"
              >
                Refresh Dispatch Status
              </button>
            )}
          </div>
        </div>
      )}

      {/* Action Chips */}
      {onQuickAction && (
        <div className="px-3 py-2 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-medium text-slate-400 uppercase mr-1">Actions:</span>
          <button
            type="button"
            onClick={() => onQuickAction(`What is the stock level at destination ${data.destination_facility_name}?`)}
            className="px-2 py-0.5 rounded text-[11px] bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 text-slate-600 transition-colors"
          >
            Check destination stock
          </button>
          <button
            type="button"
            onClick={() => onQuickAction(`Verify cold-chain temperature telemetry for transfer ${data.transfer_id || ""}`)}
            className="px-2 py-0.5 rounded text-[11px] bg-white border border-slate-200 hover:border-teal-500 hover:text-teal-700 text-slate-600 transition-colors"
          >
            Cold-chain status
          </button>
        </div>
      )}
    </div>
  );
}

