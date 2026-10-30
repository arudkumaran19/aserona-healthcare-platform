import React from "react";
import { ThermometerSnowflake, AlertOctagon, ShieldAlert, CheckCircle2, Radio, Info } from "lucide-react";

export interface ColdChainAlertData {
  facility_name: string;
  medicine_name: string;
  batch_number?: string | null;
  storage_zone: string;
  recorded_temperature: number;
  min_threshold: number;
  max_threshold: number;
  is_excursion: boolean;
  telemetry_source: "LiveSensor" | "ManualLog" | "SimulatedDev";
  quarantine_status: "QUARANTINED" | "UNDER_INVESTIGATION" | "NORMAL";
  alert_severity: "CRITICAL" | "WARNING" | "NORMAL";
  notes?: string | null;
}

export const ColdChainAlertCard: React.FC<{ data: ColdChainAlertData }> = ({ data }) => {
  const isColdExcursion = data.recorded_temperature < data.min_threshold;
  const isHotExcursion = data.recorded_temperature > data.max_threshold;

  return (
    <div className={`my-3 rounded-xl border p-5 shadow-sm bg-card ${data.is_excursion ? "border-rose-500/40" : "border-border/60"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <ThermometerSnowflake className={`h-5 w-5 ${data.is_excursion ? "text-rose-400" : "text-primary"}`} />
          <div>
            <h3 className="text-base font-semibold text-foreground">Cold-Chain Monitoring</h3>
            <p className="text-xs text-muted-foreground">{data.facility_name} • {data.storage_zone}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border ${
            data.telemetry_source === "LiveSensor"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-muted-foreground/30 bg-muted/20 text-muted-foreground"
          }`}>
            <Radio className="h-3 w-3" />
            <span>{data.telemetry_source === "SimulatedDev" ? "Simulated Telemetry" : data.telemetry_source}</span>
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
            data.is_excursion
              ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
          }`}>
            {data.is_excursion ? "TEMPERATURE EXCURSION" : "WITHIN LIMITS"}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border/40 bg-muted/10 p-3">
          <div className="text-xs text-muted-foreground">Observed Temperature</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className={`text-2xl font-bold ${data.is_excursion ? "text-rose-400" : "text-emerald-400"}`}>
              {data.recorded_temperature}°C
            </span>
            <span className="text-xs text-muted-foreground">
              Allowed: {data.min_threshold}°C - {data.max_threshold}°C
            </span>
          </div>
          {isHotExcursion && (
            <p className="mt-1 text-[11px] text-rose-300 font-medium">Over upper threshold by {(data.recorded_temperature - data.max_threshold).toFixed(1)}°C</p>
          )}
          {isColdExcursion && (
            <p className="mt-1 text-[11px] text-blue-300 font-medium">Below freezing threshold by {(data.min_threshold - data.recorded_temperature).toFixed(1)}°C</p>
          )}
        </div>

        <div className="rounded-lg border border-border/40 bg-muted/10 p-3">
          <div className="text-xs text-muted-foreground">Affected Medicine & Batch</div>
          <div className="mt-1 font-semibold text-foreground">{data.medicine_name}</div>
          <div className="text-xs text-muted-foreground">Batch: <strong>{data.batch_number || "All zone batches"}</strong></div>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            <span>Quarantine status: <strong>{data.quarantine_status}</strong></span>
          </div>
        </div>
      </div>

      {data.is_excursion && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300 border border-rose-500/20">
          <AlertOctagon className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <div>
            <strong>Safety Quarantine Activated:</strong> Quarantined stock has been removed from usable available inventory balances.
            <div className="mt-1 text-[11px] text-rose-200/80">
              Governance Policy: AI cannot determine clinical safety or approve release. Disposition decisions require physical inspection and sign-off by an authorized Facility Manager or Pharmacist.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

