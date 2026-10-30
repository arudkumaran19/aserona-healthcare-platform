import React from "react";
import { Sparkles, ArrowRight } from "lucide-react";

export interface ContextualFollowUpsProps {
  intent?: string;
  medicineName?: string;
  facilityName?: string;
  chips?: string[];
  onSelectPrompt: (promptText: string) => void;
  disabled?: boolean;
}

export function ContextualFollowUps({
  intent,
  medicineName,
  facilityName,
  chips,
  onSelectPrompt,
  disabled = false,
}: ContextualFollowUpsProps) {
  const med = medicineName || "Paracetamol 500 mg";
  const fac = facilityName || "Central Facility";

  let suggestions: { label: string; prompt: string }[];

  if (chips && chips.length > 0) {
    suggestions = chips.map((c) => ({
      label: c,
      prompt: c,
    }));
  } else {
    switch (intent) {
      case "InventoryAudit":
        suggestions = [
          {
            label: `Forecast 30-day demand for ${med}`,
            prompt: `What is the 30-day forecast demand and consumption rate for ${med}?`,
          },
          {
            label: "View all medicine stocks",
            prompt: "What medicines are available and what are their total stocks?",
          },
          {
            label: `Check expiry batches for ${med}`,
            prompt: `Inspect active batches and expiry schedule for ${med} at ${fac}`,
          },
        ];
        break;

      case "CatalogueQuery":
        suggestions = [
          {
            label: "Show low stock items only",
            prompt: "Which registered medicines are currently below their minimum safety thresholds?",
          },
          {
            label: "View facility-wise breakdown",
            prompt: "Show the stock versus minimum threshold chart for distinct facilities",
          },
          {
            label: "Generate procurement recommendations",
            prompt: "Draft autonomous procurement proposals for medicines in critical deficit",
          },
          {
            label: "Check expiry dates",
            prompt: "Which batches across our facilities expire within the next 90 days?",
          },
        ];
        break;

      case "ShortageAnalysis":
      case "ShortageResolution":
        suggestions = [
          {
            label: `Audit surplus donors for ${med}`,
            prompt: `Find candidate donor hospitals within 50 km for emergency transfer of ${med}`,
          },
          {
            label: `Check supplier lead times for ${med}`,
            prompt: `Evaluate verified supplier pricing and catalog delivery lead time for ${med}`,
          },
          {
            label: `Generate combined resolution proposal`,
            prompt: `Synthesize combined regional transfer and procurement proposal for ${med}`,
          },
        ];
        break;

      case "DemandForecast":
        suggestions = [
          {
            label: `Run shortage analysis for ${med}`,
            prompt: `Run full shortage analysis and donor evaluation for ${med} at ${fac}`,
          },
          {
            label: "Extend forecast horizon to 60 days",
            prompt: `Forecast demand for ${med} at ${fac} over a 60-day horizon`,
          },
          {
            label: `Check available stock of ${med}`,
            prompt: `What is the current stock level and batch breakdown for ${med} at ${fac}?`,
          },
        ];
        break;

      case "StockRedistribution":
        suggestions = [
          {
            label: "Evaluate alternative donor hospitals",
            prompt: `Compare candidate donor hospitals within 100 km for ${med}`,
          },
          {
            label: "Check cold-chain route constraints",
            prompt: `Verify cold-chain temperature control and route terrain for transfer of ${med}`,
          },
          {
            label: "Check destination facility stock",
            prompt: `What is the current stock of ${med} at the receiving facility?`,
          },
        ];
        break;

      case "AutonomousProcurement":
        suggestions = [
          {
            label: "Compare supplier reliability scores",
            prompt: `Compare verified supplier lead times and historical fulfillment scores for ${med}`,
          },
          {
            label: "Explore inter-facility transfer instead",
            prompt: `Can regional hospital surplus fulfill the ${med} deficit before purchasing?`,
          },
          {
            label: "Review procurement policy limits",
            prompt: `What are the financial threshold approval tiers for this purchase order?`,
          },
        ];
        break;

      case "ExpiryAudit":
        suggestions = [
          {
            label: "Show critical batches (expiring < 30 days)",
            prompt: "Which batches across all facilities expire within the next 30 days?",
          },
          {
            label: `Check stock level of ${med}`,
            prompt: `What is the current usable stock of ${med} at ${fac}?`,
          },
          {
            label: "Review transfer options for near-expiry stock",
            prompt: `Can near-expiry batches of ${med} be transferred to higher-consumption facilities?`,
          },
        ];
        break;

      default:
        suggestions = [
          {
            label: "List all medicines and stock",
            prompt: "What medicines are available in the system and what are their total stocks?",
          },
          {
            label: "Check expiring batches",
            prompt: "Which medicine batches across all facilities expire within the next 90 days?",
          },
          {
            label: "Forecast demand for Paracetamol",
            prompt: "What is the 30-day forecast demand and consumption rate for Paracetamol 500 mg at Colombo General Hospital?",
          },
          {
            label: "Forecast demand for Omeprazole",
            prompt: "What is the 30-day forecast demand and consumption rate for Omeprazole 20 mg?",
          },
        ];
        break;
    }
  }

  if (suggestions.length === 0) return null;

  return (
    <div
      style={{
        marginTop: 14,
        paddingTop: 10,
        borderTop: "1px solid #f1f5f9",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: "0.6875rem",
          fontWeight: 600,
          color: "#64748b",
          marginBottom: 8,
        }}
      >
        <Sparkles size={12} color="#0d9488" />
        <span>Suggested Follow-Ups:</span>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        {suggestions.map((item, idx) => (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            onClick={() => onSelectPrompt(item.prompt)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "5px 12px",
              fontSize: "0.6875rem",
              fontWeight: 500,
              color: "#334155",
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 9999,
              cursor: disabled ? "not-allowed" : "pointer",
              boxShadow: "0 1px 2px rgba(0, 0, 0, 0.03)",
              transition: "all 120ms ease",
              opacity: disabled ? 0.5 : 1,
            }}
            onMouseEnter={(e) => {
              if (!disabled) {
                e.currentTarget.style.background = "#f0fdfa";
                e.currentTarget.style.borderColor = "#99f6e4";
                e.currentTarget.style.color = "#0f766e";
              }
            }}
            onMouseLeave={(e) => {
              if (!disabled) {
                e.currentTarget.style.background = "#ffffff";
                e.currentTarget.style.borderColor = "#e2e8f0";
                e.currentTarget.style.color = "#334155";
              }
            }}
          >
            <span>{item.label}</span>
            <ArrowRight size={10} color="#94a3b8" />
          </button>
        ))}
      </div>
    </div>
  );
}
