/**
 * FormularyLogisticsMatrix.tsx
 * Healthcare Intelligence Visualizer for Multi-Facility Product Availability & Verified Metadata.
 * Strict Anti-Conflation Guardrails:
 * - NEVER equates products therapeutically based on ATC/INN chemical classifications.
 * - Zero mathematical dosage conversions.
 * - Non-clinical logistics availability only.
 */
import React, { useMemo, useState } from "react";
import {
  Pill,
  ShieldAlert,
  ShieldCheck,
  Building2,
  CheckCircle2,
  Search,
  Filter,
  Layers,
  ArrowRightLeft,
  Info,
} from "lucide-react";

// ============================================================================
// TypeScript Interfaces (PROJECT.md line 75)
// ============================================================================

export interface Facility {
  id: string;
  code: string;
  name: string;
  address?: string;
  isActive: boolean;
}

export interface FacilityStockLevel {
  facilityId: string;
  facilityName: string;
  quantityOnHand: number;
  quantityQuarantined: number;
  availableQuantity: number;
  reorderLevel?: number;
  stockStatus: "OPTIMAL" | "LOW" | "STOCKOUT" | "CRITICAL";
}

export type CatalogueSource =
  | "WHO_NEML"
  | "NATIONAL_FORMULARY"
  | "HOSPITAL_CORE"
  | "SUPPLEMENTAL";

export interface FormularyItem {
  medicineId: string;
  medicineCode: string;
  brandName: string;
  genericName: string; // INN Chemical Name
  atcCode: string;
  atcClassificationName?: string;
  strength: string;
  dosageForm: string;
  packSize: string;
  catalogueSource: CatalogueSource;
  catalogueReference?: string;
  isInFormulary: boolean;
  isControlledSubstance: boolean;
  requiresRefrigeration: boolean;
  totalNetworkStock: number;
  facilityAvailability: FacilityStockLevel[];
  verificationStatus: "REGULATORY_VERIFIED" | "PROVISIONAL" | "PENDING_REVIEW";
  lastVerifiedAtUtc: string;
  verifiedByAuthority: string;
}

export interface DataQualityRecord {
  freshnessTimestampUtc: string;
  completenessScorePct: number;
  validationSource: string;
  unverifiedAttributesCount: number;
  notes?: string;
}

export interface FormularyLogisticsMatrixProps {
  items: FormularyItem[];
  authorizedFacilities: Facility[];
  onCompare?: (selectedIds: string[]) => void;
  dataQualityStatus: DataQualityRecord;
  className?: string;
}

export function FormularyLogisticsMatrix({
  items = [],
  authorizedFacilities = [],
  onCompare,
  dataQualityStatus,
  className = "",
}: FormularyLogisticsMatrixProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSource, setSelectedSource] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showComparisonView, setShowComparisonView] = useState(false);

  // Filter items by search query and catalogue source
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        searchQuery.trim() === "" ||
        item.brandName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.genericName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.medicineCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.atcCode.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesSource =
        selectedSource === "ALL" || item.catalogueSource === selectedSource;

      return matchesSearch && matchesSource;
    });
  }, [items, searchQuery, selectedSource]);

  // Handle row checkbox selection for comparison
  const handleToggleSelect = (medicineId: string) => {
    setSelectedIds((prev) =>
      prev.includes(medicineId)
        ? prev.filter((id) => id !== medicineId)
        : [...prev, medicineId]
    );
  };

  const handleTriggerCompare = () => {
    if (selectedIds.length > 0) {
      setShowComparisonView(true);
      onCompare?.(selectedIds);
    }
  };

  const selectedProducts = useMemo(() => {
    return items.filter((item) => selectedIds.includes(item.medicineId));
  }, [items, selectedIds]);

  return (
    <div
      role="region"
      aria-label="Formulary Multi-Facility Logistics Matrix"
      className={`p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 text-slate-800 dark:text-slate-100 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-300 dark:border-teal-800 shadow-xs">
            <Pill className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Formulary Logistics & Verified Stock Matrix
              </h4>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 rounded">
                {items.length} Registered Products
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Multi-facility distribution across {authorizedFacilities.length} authorized supply nodes
            </p>
          </div>
        </div>

        {/* Data Quality & Verification Authority Badge */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Completeness: {dataQualityStatus.completenessScorePct.toFixed(1)}%</span>
            <span className="text-slate-400">|</span>
            <span className="text-[10px] text-slate-500 font-mono">
              {dataQualityStatus.validationSource}
            </span>
          </div>
        </div>
      </div>

      {/* Strict Clinical & Anti-Conflation Guardrail Banner (Requirement R4) */}
      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-400 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold uppercase tracking-wide">
            Mandatory Clinical Boundary: ATC / Chemical Classification ≠ Therapeutic Equivalence
          </div>
          <p className="leading-relaxed text-amber-900 dark:text-amber-300 text-[11px]">
            Sharing an Anatomical Therapeutic Chemical (ATC) code or Active Pharmaceutical Ingredient (API) does NOT establish bioequivalence or interchangeable clinical safety. This matrix displays <strong>physical warehouse availability and packaging metadata only</strong>. No mathematical dosage conversion or automatic patient-specific substitution is permitted without physician/licensed pharmacist prescription.
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Brand, INN generic, or ATC code..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
              aria-label="Search Formulary Items"
            />
          </div>

          <div className="flex items-center gap-1">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="py-1.5 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:outline-none"
              aria-label="Filter by Catalogue Source"
            >
              <option value="ALL">All Catalogues</option>
              <option value="WHO_NEML">WHO Essential Medicines (NEML)</option>
              <option value="NATIONAL_FORMULARY">National Formulary</option>
              <option value="HOSPITAL_CORE">Hospital Core</option>
              <option value="SUPPLEMENTAL">Supplemental</option>
            </select>
          </div>
        </div>

        {/* Multi-Product Selection Comparison Action */}
        <div className="flex items-center gap-2">
          {selectedIds.length > 0 && (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {selectedIds.length} selected
            </span>
          )}
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleTriggerCompare}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white disabled:text-slate-500 font-semibold text-xs transition-colors focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Compare Selected Products</span>
          </button>
        </div>
      </div>

      {/* Main Verified Metadata & Availability Data Table (WCAG 2.2 AA) */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="w-full text-left text-xs border-collapse"
            aria-label="Verified Formulary Items and Physical Stock Availability Table"
          >
            <caption className="sr-only">
              Verified Formulary Logistics Matrix showing product metadata, packaging, and facility stock
            </caption>
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                <th scope="col" className="p-3 w-10">
                  <span className="sr-only">Select</span>
                </th>
                <th scope="col" className="p-3 font-semibold">Product & Identifier</th>
                <th scope="col" className="p-3 font-semibold">Active INN & ATC</th>
                <th scope="col" className="p-3 font-semibold">Strength & Form</th>
                <th scope="col" className="p-3 font-semibold">Pack Size</th>
                <th scope="col" className="p-3 font-semibold">Catalogue Source</th>
                <th scope="col" className="p-3 font-semibold">Network Stock</th>
                <th scope="col" className="p-3 font-semibold">Regulatory Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400 text-xs">
                    No matching formulary items found. Adjust filters or search terms.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isChecked = selectedIds.includes(item.medicineId);
                  return (
                    <tr
                      key={item.medicineId}
                      className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${
                        isChecked ? "bg-teal-50/30 dark:bg-teal-950/20" : ""
                      }`}
                    >
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelect(item.medicineId)}
                          aria-label={`Select ${item.brandName} (${item.medicineCode}) for comparison`}
                          className="rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500 h-4 w-4"
                        />
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {item.brandName}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {item.medicineCode}
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {item.genericName}
                        </div>
                        <div className="font-mono text-[10px] text-teal-700 dark:text-teal-400 font-semibold">
                          ATC: {item.atcCode}
                        </div>
                      </td>

                      <td className="p-3 text-slate-600 dark:text-slate-400">
                        <div>{item.strength}</div>
                        <div className="text-[11px] text-slate-500">{item.dosageForm}</div>
                      </td>

                      <td className="p-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                        {item.packSize}
                      </td>

                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.catalogueSource === "WHO_NEML"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300"
                              : item.catalogueSource === "NATIONAL_FORMULARY"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300"
                          }`}
                        >
                          {item.catalogueSource.replace(/_/g, " ")}
                        </span>
                        {item.catalogueReference && (
                          <div className="text-[9px] font-mono text-slate-400 mt-0.5 truncate max-w-[120px]" title={item.catalogueReference}>
                            {item.catalogueReference}
                          </div>
                        )}
                      </td>

                      <td className="p-3">
                        <div className="font-bold font-mono text-slate-900 dark:text-slate-100">
                          {item.totalNetworkStock} units
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {item.facilityAvailability.filter((f) => f.availableQuantity > 0).length} of {authorizedFacilities.length || item.facilityAvailability.length} nodes
                        </div>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="font-medium text-[11px] text-emerald-800 dark:text-emerald-300">
                            {item.verificationStatus.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {item.verifiedByAuthority}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comparison Drawer / Side-by-Side Metadata Comparison */}
      {showComparisonView && selectedProducts.length > 0 && (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <h5 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                Logistics Metadata Comparison ({selectedProducts.length} items)
              </h5>
            </div>
            <button
              type="button"
              onClick={() => setShowComparisonView(false)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Close Comparison
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedProducts.map((p) => (
              <div
                key={p.medicineId}
                className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-slate-100">
                  <span>{p.brandName}</span>
                  <span className="font-mono text-[10px] text-slate-500">{p.medicineCode}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-400 text-[11px]">
                  <strong>INN:</strong> {p.genericName}
                </div>
                <div className="text-slate-600 dark:text-slate-400 text-[11px]">
                  <strong>Strength:</strong> {p.strength} | <strong>Form:</strong> {p.dosageForm}
                </div>
                <div className="text-slate-600 dark:text-slate-400 text-[11px]">
                  <strong>Pack Size:</strong> {p.packSize}
                </div>
                <div className="text-slate-600 dark:text-slate-400 text-[11px]">
                  <strong>ATC Code:</strong> {p.atcCode}
                </div>
                <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-500">
                  Availability: {p.facilityAvailability.map((f) => `${f.facilityName}: ${f.availableQuantity}`).join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Authorized Facility Availability Breakdown */}
      {items.length > 0 && items[0].facilityAvailability.length > 0 && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
          <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
            <Building2 className="w-4 h-4 text-indigo-500" />
            <span>Authorized Network Distribution Nodes</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
            {items[0].facilityAvailability.map((fac) => (
              <div
                key={fac.facilityId}
                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate">
                  {fac.facilityName}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Avail: <strong className="text-slate-800 dark:text-slate-100">{fac.availableQuantity}</strong> ({fac.quantityOnHand} on hand)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Non-Clinical Operational Boundary Notice */}
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <strong>Operational Warehouse Notice:</strong> All metrics represent physical inventory levels recorded by warehouse logistics management. Bioavailability and clinical efficacy comparisons require independent laboratory monographs and medical board approval.
        </div>
      </div>
    </div>
  );
}
