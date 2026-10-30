import React from "react";
import { BarChart3, AlertCircle, CheckCircle2, TrendingDown, Clock, ShieldAlert } from "lucide-react";

export interface SafetyStockData {
  facility_name: string;
  medicine_name: string;
  current_on_hand: number;
  current_reserved: number;
  current_quarantined: number;
  available_stock: number;
  average_daily_demand: number;
  lead_time_days: number;
  service_level_pct: number;
  safety_stock_units: number;
  reorder_point: number;
  expected_incoming: number;
  days_of_stock_remaining: number;
  replenishment_required: boolean;
  recommended_action: "REORDER_SUPPLIER" | "REDISTRIBUTE" | "SUFFICIENT";
  confidence_score: number;
}

export const SafetyStockAnalysisPanel: React.FC<{ data: SafetyStockData }> = ({ data }) => {
  const actionStyles = {
    REORDER_SUPPLIER: "bg-rose-500/10 text-rose-300 border-rose-500/30",
    REDISTRIBUTE: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    SUFFICIENT: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  };

  return (
    <div className="my-3 rounded-xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">Dynamic Safety Stock Analysis</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium border ${actionStyles[data.recommended_action] || actionStyles.SUFFICIENT}`}>
              ACTION: {data.recommended_action.replace("_", " ")}
            </span>
          </div>
          <h3 className="mt-1 text-base font-semibold text-foreground">{data.medicine_name}</h3>
          <p className="text-xs text-muted-foreground">{data.facility_name}</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">Service Level</div>
          <div className="font-semibold text-foreground">{data.service_level_pct}% Confidence</div>
        </div>
      </div>

      {/* Stock Decomposition */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-muted/20 p-2.5 border border-border/40 text-center">
          <div className="text-[11px] text-muted-foreground">On-Hand Total</div>
          <div className="text-base font-bold text-foreground">{data.current_on_hand}</div>
        </div>
        <div className="rounded-lg bg-muted/20 p-2.5 border border-border/40 text-center">
          <div className="text-[11px] text-muted-foreground">Reserved</div>
          <div className="text-base font-bold text-muted-foreground">{data.current_reserved}</div>
        </div>
        <div className="rounded-lg bg-rose-500/10 p-2.5 border border-rose-500/20 text-center">
          <div className="text-[11px] text-rose-300">Quarantined</div>
          <div className="text-base font-bold text-rose-400">{data.current_quarantined}</div>
          <div className="text-[9px] text-rose-300/80">strictly excluded</div>
        </div>
        <div className="rounded-lg bg-primary/10 p-2.5 border border-primary/20 text-center">
          <div className="text-[11px] text-primary font-medium">Available Usable</div>
          <div className="text-base font-bold text-primary">{data.available_stock}</div>
        </div>
      </div>

      {/* Dynamic Inventory Formulas */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-lg border border-border/40 bg-muted/10 p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
            <span>Daily Consumption (d̄)</span>
          </div>
          <div className="mt-1 text-lg font-bold text-foreground">{data.average_daily_demand} <span className="text-xs font-normal text-muted-foreground">units/day</span></div>
          <div className="text-[10px] text-muted-foreground">Lead time: {data.lead_time_days} days</div>
        </div>

        <div className="rounded-lg border border-border/40 bg-muted/10 p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            <span>Safety Stock (SS)</span>
          </div>
          <div className="mt-1 text-lg font-bold text-foreground">{data.safety_stock_units} <span className="text-xs font-normal text-muted-foreground">units</span></div>
          <div className="text-[10px] text-muted-foreground">ROP: {data.reorder_point} units</div>
        </div>

        <div className="rounded-lg border border-border/40 bg-muted/10 p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-blue-400" />
            <span>Supply Remaining</span>
          </div>
          <div className="mt-1 text-lg font-bold text-foreground">{data.days_of_stock_remaining} <span className="text-xs font-normal text-muted-foreground">days</span></div>
          <div className="text-[10px] text-muted-foreground">Incoming: {data.expected_incoming} units</div>
        </div>
      </div>

      {data.replenishment_required && (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-300 border border-amber-500/20">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Available stock plus incoming commitments ({data.available_stock + data.expected_incoming} units) is below the recommended Reorder Point ({data.reorder_point} units). {data.recommended_action === "REDISTRIBUTE" ? "Regional redistribution recommended." : "Supplier procurement order recommended."}
          </span>
        </div>
      )}
    </div>
  );
};

