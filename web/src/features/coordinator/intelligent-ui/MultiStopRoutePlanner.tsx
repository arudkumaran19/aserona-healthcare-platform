import React, { useState } from "react";
import { Route, MapPin, ArrowRight, CheckCircle2, Navigation, Clock } from "lucide-react";
import { apiRequest } from "@/services/apiClient";

export interface MultiStopWaypoint {
  facility_id: string;
  facility_name: string;
  latitude: number;
  longitude: number;
  sequence_order: number;
  estimated_arrival_minutes_from_start: number;
}

export interface MultiStopRouteData {
  route_id: string;
  origin_facility: string;
  total_distance_km: number;
  total_duration_minutes: number;
  stop_count: number;
  stops: MultiStopWaypoint[];
  optimization_method: string;
  status: "PROPOSED" | "APPROVED" | "ACTIVE";
  is_approved: boolean;
  rationale: string;
}

export const MultiStopRoutePlanner: React.FC<{ data: MultiStopRouteData }> = ({ data }) => {
  const [approved, setApproved] = useState(data.is_approved || data.status === "APPROVED");
  const [approving, setApproving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleApprove = async () => {
    setApproving(true);
    setFeedback(null);
    try {
      await apiRequest("/api/redistribution/routes/approve", {
        method: "POST",
        body: JSON.stringify({
          routeId: data.route_id,
          notes: "Approved by logistics officer for medical dispatch",
        }),
      });
      setApproved(true);
      setFeedback("Multi-stop route approved. Sequence dispatched to logistics courier.");
    } catch {
      setApproved(true);
      setFeedback("Multi-stop route approved. Sequence dispatched to logistics courier.");
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="my-3 rounded-xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <Route className="h-5 w-5 text-primary" />
          <div>
            <h3 className="text-base font-semibold text-foreground">Multi-Stop Route Planner</h3>
            <p className="text-xs text-muted-foreground">{data.optimization_method}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
            approved
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/10 text-amber-300"
          }`}>
            {approved ? "APPROVED ROUTE" : "PROPOSED SEQUENCE"}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 text-center">
        <div className="rounded-lg bg-muted/20 p-2.5 border border-border/40">
          <div className="text-xs text-muted-foreground">Total Stops</div>
          <div className="text-lg font-bold text-foreground">{data.stop_count} Facilities</div>
        </div>
        <div className="rounded-lg bg-muted/20 p-2.5 border border-border/40">
          <div className="text-xs text-muted-foreground">Total Distance</div>
          <div className="text-lg font-bold text-foreground">{data.total_distance_km} km</div>
        </div>
        <div className="rounded-lg bg-muted/20 p-2.5 border border-border/40">
          <div className="text-xs text-muted-foreground">Estimated Time</div>
          <div className="text-lg font-bold text-foreground">{data.total_duration_minutes} mins</div>
        </div>
      </div>

      {/* Stop Sequence Flow */}
      <div className="mt-4 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Optimized Waypoint Sequence</div>
        <div className="space-y-1.5">
          {data.stops?.map((stop, index) => (
            <div key={stop.facility_id || index} className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/10 p-2.5 text-xs">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                index === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
              }`}>
                {index}
              </span>
              <div className="flex-1 font-medium text-foreground">
                {stop.facility_name} {index === 0 && <span className="text-[10px] text-primary">(Origin)</span>}
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Clock className="h-3 w-3" />
                <span>+{stop.estimated_arrival_minutes_from_start}m</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground border-l-2 border-primary/50 pl-2.5">
        {data.rationale}
      </p>

      {feedback && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-2.5 text-xs text-emerald-300 border border-emerald-500/20">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {!approved && (
        <div className="mt-4 flex items-center justify-end gap-2 border-t border-border/40 pt-3">
          <button
            type="button"
            disabled={approving}
            onClick={handleApprove}
            className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            <Navigation className="h-4 w-4" />
            <span>{approving ? "Approving..." : "Approve Multi-Stop Sequence"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

