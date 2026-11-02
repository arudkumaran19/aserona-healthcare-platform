import { apiRequest } from "./apiClient";

export interface ColdChainEvaluationRequest {
  batch_number: string;
  facility_id: string;
  readings_celsius: number[];
  medicine_name?: string;
  sample_interval_minutes?: number;
  activation_energy_kj_mol?: number;
}

export interface ColdChainEvaluationResponse {
  batch_number: string;
  medicine_name: string;
  facility_id: string;
  total_telemetry_points: number;
  mean_kinetic_temperature_c: number;
  status: string;
  action: "ACCEPT" | "PRIORITY_CONSUMPTION" | "MANDATORY_QUARANTINE" | "INVESTIGATE";
  reasoning: string;
  acceleration_factor: number;
  equivalent_hours_lost: number;
  evidence: Array<Record<string, unknown>>;
  timestamp_utc: string;
  non_clinical_disclaimer: string;
}

export interface RecallContainmentRequest {
  recall_id: string;
  target_lot_number: string;
  target_gtin: string;
  recall_class?: "CLASS_I" | "CLASS_II" | "CLASS_III";
  exposed_facilities_data?: Array<Record<string, unknown>>;
  central_depot?: Record<string, unknown>;
}

export interface RecallContainmentResponse {
  recall_id: string;
  target_lot_number: string;
  target_gtin: string;
  classification_level: string;
  containment_status: string;
  total_units_quarantined: number;
  active_in_transit_units: number;
  affected_facility_count: number;
  facilities_exposed: Array<{
    facility_id: string;
    facility_name: string;
    units_on_hand: number;
    storage_location: string;
    is_frozen: boolean;
  }>;
  reverse_manifest_id?: string;
  reverse_legs: Array<{
    pickup_facility_id: string;
    pickup_facility_name: string;
    destination_depot_id: string;
    destination_depot_name: string;
    units_to_return: number;
    chain_of_custody_hash: string;
    estimated_transit_hours: number;
  }>;
  action_items: string[];
  timestamp_utc: string;
  regulatory_disclaimer: string;
}

export interface FormularyEquivalenceRequest {
  medicine_id: string;
  needed_quantity?: number;
  source_strength_mg?: number;
  target_strength_mg?: number;
}

export interface FormularyEquivalenceResponse {
  origin_medicine_id: string;
  active_ingredient: string;
  atc_code: string;
  candidates_count: number;
  candidate_options: Array<{
    medicine_code: string;
    brand_name: string;
    active_ingredient: string;
    strength: string;
    dosage_form: string;
    atc_code: string;
    neml_listed: boolean;
    conversion_factor: number;
  }>;
  conversion_calculation?: {
    needed_source_units: number;
    conversion_factor: number;
    target_quantity_needed: number;
  };
  reasoning: string;
  timestamp_utc: string;
  non_clinical_disclaimer: string;
}

export interface EpidemicSurgeRequest {
  disease_profile: string;
  baseline_daily_consumption: number;
  current_stock: number;
  r0?: number;
  outbreak_day?: number;
  regional_depots?: Array<Record<string, unknown>>;
}

export interface EpidemicSurgeResponse {
  disease_profile: string;
  effective_r0: number;
  surge_multiplier: number;
  projected_peak_daily_consumption: number;
  days_to_stockout: number;
  buffer_deficit_units: number;
  recommended_preposition_units: number;
  prepositioning_proposals: Array<{
    donor_depot_id: string;
    donor_depot_name: string;
    recipient_facility_id: string;
    recipient_facility_name: string;
    units_to_transfer: number;
    donor_retained_buffer_days: number;
    estimated_transit_hours: number;
    urgency_level: string;
  }>;
  recommendations: string[];
  timestamp_utc: string;
}

export interface SupplierRiskRequest {
  supplier_id: string;
  planned_order_quantity?: number;
  backup_supplier_id?: string;
}

export interface SupplierRiskResponse {
  supplier_id: string;
  supplier_name: string;
  risk_tier: string;
  is_reliable: boolean;
  on_time_delivery_rate: number;
  fulfillment_rate: number;
  average_lead_time_days: number;
  lead_time_variance_days: number;
  data_quality_caveats: string[];
  dual_sourcing_recommendation?: {
    primary_supplier_id: string;
    primary_share_pct: number;
    primary_order_quantity: number;
    secondary_supplier_id: string;
    secondary_share_pct: number;
    secondary_order_quantity: number;
    risk_mitigation_rationale: string;
  };
  summary_text: string;
  timestamp_utc: string;
}

export const specializedAgentApi = {
  async evaluateColdChain(request: ColdChainEvaluationRequest): Promise<ColdChainEvaluationResponse> {
    return apiRequest<ColdChainEvaluationResponse>("/api/agents/cold-chain/evaluate", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async executeRecallContainment(request: RecallContainmentRequest): Promise<RecallContainmentResponse> {
    return apiRequest<RecallContainmentResponse>("/api/agents/recall/containment", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async findFormularyEquivalents(request: FormularyEquivalenceRequest): Promise<FormularyEquivalenceResponse> {
    return apiRequest<FormularyEquivalenceResponse>("/api/agents/formulary/equivalents", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async forecastEpidemicSurge(request: EpidemicSurgeRequest): Promise<EpidemicSurgeResponse> {
    return apiRequest<EpidemicSurgeResponse>("/api/agents/epidemic/forecast", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },

  async evaluateSupplierRisk(request: SupplierRiskRequest): Promise<SupplierRiskResponse> {
    return apiRequest<SupplierRiskResponse>("/api/agents/supplier-risk/evaluate", {
      method: "POST",
      body: JSON.stringify(request),
    });
  },
};

