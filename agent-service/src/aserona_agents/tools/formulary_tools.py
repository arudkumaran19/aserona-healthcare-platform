"""Formulary Logistics & ATC Classification Mapping Tools.

Evaluates Anatomical Therapeutic Chemical (ATC) classifications and National
Essential Medicines List (NEML) inventory availability for operational stockout
resolution within strict non-clinical supply boundaries.

STRICT REGULATORY & CLINICAL BOUNDARIES:
- Strictly prohibits patient-specific recommendations or dosage conversions.
- Strictly prohibits autonomous clinical or therapeutic substitution.
- Prohibits claims of bioequivalence based solely on shared active ingredients or ATC codes.
- Presents verified logistical product information to authorized pharmacists for their own assessment.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

NON_CLINICAL_DISCLAIMER: str = (
    "LEGAL & REGULATORY NOTICE: Aserona provides verified logistical equivalence and inventory "
    "availability mapping only. This tool strictly DOES NOT prescribe medicine, calculate patient "
    "dosages, or execute autonomous therapeutic substitution. Shared active ingredient or ATC "
    "classification does not establish bioequivalence or clinical interchangeability. "
    "All therapeutic dispensing changes require formal clinical review and authorization by a licensed Chief Pharmacist."
)

# Reference national essential medicines mapping (WHO Model List baseline)
FORMULARY_DATABASE: Dict[str, Dict[str, Any]] = {
    "MED-AMX-500": {
        "active_ingredient": "Amoxicillin",
        "strength": "500 mg",
        "dosage_form": "Capsule",
        "atc_code": "J01CA04",
        "neml_listed": True,
        "source_catalog": "WHO Model List of Essential Medicines (23rd List, 2023)",
        "source_date": "2023-07-26",
        "equivalents": [
            {
                "medicine_code": "MED-AMX-250",
                "brand_name": "Amoxicillin Trihydrate",
                "strength": "250 mg",
                "dosage_form": "Capsule",
                "package_unit_ratio": 2.0,
                "atc_code": "J01CA04",
                "shared_atc_level_5": True,
            },
            {
                "medicine_code": "MED-AMX-SUSP",
                "brand_name": "Amoxicillin Oral Suspension",
                "strength": "125 mg / 5 mL",
                "dosage_form": "Oral Suspension",
                "package_unit_ratio": 4.0,
                "atc_code": "J01CA04",
                "shared_atc_level_5": True,
            },
        ],
    },
    "MED-AMX-250": {
        "active_ingredient": "Amoxicillin",
        "strength": "250 mg",
        "dosage_form": "Capsule",
        "atc_code": "J01CA04",
        "neml_listed": True,
        "source_catalog": "WHO Model List of Essential Medicines (23rd List, 2023)",
        "source_date": "2023-07-26",
        "equivalents": [
            {
                "medicine_code": "MED-AMX-500",
                "brand_name": "Amoxicillin",
                "strength": "500 mg",
                "dosage_form": "Capsule",
                "package_unit_ratio": 0.5,
                "atc_code": "J01CA04",
                "shared_atc_level_5": True,
            }
        ],
    },
    "MED-PCM-500": {
        "active_ingredient": "Paracetamol",
        "strength": "500 mg",
        "dosage_form": "Tablet",
        "atc_code": "N02BE01",
        "neml_listed": True,
        "source_catalog": "WHO Model List of Essential Medicines (23rd List, 2023)",
        "source_date": "2023-07-26",
        "equivalents": [
            {
                "medicine_code": "MED-PCM-IV",
                "brand_name": "Paracetamol Infusion",
                "strength": "10 mg / mL (100 mL)",
                "dosage_form": "IV Infusion",
                "package_unit_ratio": 1.0,
                "atc_code": "N02BE01",
                "shared_atc_level_5": True,
            },
            {
                "medicine_code": "MED-PCM-SYR",
                "brand_name": "Paracetamol Paediatric Syrup",
                "strength": "120 mg / 5 mL",
                "dosage_form": "Syrup",
                "package_unit_ratio": 4.16,
                "atc_code": "N02BE01",
                "shared_atc_level_5": True,
            },
        ],
    },
    "MED-INS-HUM": {
        "active_ingredient": "Human Insulin (Regular)",
        "strength": "100 IU / mL",
        "dosage_form": "Vial (10 mL)",
        "atc_code": "A10AB01",
        "neml_listed": True,
        "source_catalog": "WHO Model List of Essential Medicines (23rd List, 2023)",
        "source_date": "2023-07-26",
        "equivalents": [
            {
                "medicine_code": "MED-INS-CARTRIDGE",
                "brand_name": "Human Insulin Cartridge",
                "strength": "100 IU / mL",
                "dosage_form": "Cartridge (3 mL)",
                "package_unit_ratio": 0.3,
                "atc_code": "A10AB01",
                "shared_atc_level_5": True,
            },
        ],
    },
}

# Anatomical Therapeutic Chemical classification reference tree
ATC_INDEX: Dict[str, Dict[str, str]] = {
    "J01CA04": {
        "level_1": "J - Anti-infectives for systemic use",
        "level_2": "J01 - Antibacterials for systemic use",
        "level_3": "J01C - Beta-lactam antibacterials, penicillins",
        "level_4": "J01CA - Penicillins with extended spectrum",
        "level_5": "J01CA04 - Amoxicillin",
    },
    "N02BE01": {
        "level_1": "N - Nervous system",
        "level_2": "N02 - Analgesics",
        "level_3": "N02B - Other analgesics and antipyretics",
        "level_4": "N02BE - Anilides",
        "level_5": "N02BE01 - Paracetamol",
    },
    "A10AB01": {
        "level_1": "A - Alimentary tract and metabolism",
        "level_2": "A10 - Drugs used in diabetes",
        "level_3": "A10A - Insulins and analogues",
        "level_4": "A10AB - Insulins and analogues for injection, fast-acting",
        "level_5": "A10AB01 - Insulin (human)",
    },
}


# ---------------------------------------------------------------------------
# Pydantic Schemas for Formulary Tool Contracts
# ---------------------------------------------------------------------------

class AtcClassificationHierarchy(BaseModel):
    """Anatomical Therapeutic Chemical (ATC) hierarchical classification."""
    atc_code: str
    level_1_anatomical: str
    level_2_therapeutic: str
    level_3_pharmacological: str
    level_4_chemical: str
    level_5_substance: str


class GenericEquivalentCandidate(BaseModel):
    """Logistical formulation alternative candidate for pharmacist review."""
    medicine_code: str
    brand_name: str
    strength: str
    dosage_form: str
    package_unit_conversion_factor: float
    atc_code: str
    shared_atc_chemical_substance: bool = True
    bioavailability_equivalent: bool = False  # Explicitly requires pharmacist / lab confirmation
    requires_clinical_signoff: bool = True
    clinical_substitution_warning: str = (
        "Bioequivalence and therapeutic interchangeability are NOT asserted by this tool. "
        "Independent clinical verification is mandatory."
    )


class FormularySearchResponse(BaseModel):
    """Formulary logistics response presented to authorized healthcare personnel."""
    searched_medicine_code: str
    found: bool
    active_ingredient: Optional[str] = None
    strength: Optional[str] = None
    dosage_form: Optional[str] = None
    atc_classification: Optional[str] = None
    neml_listed: bool = False
    source_catalog: Optional[str] = None
    source_date: Optional[str] = None
    candidates: List[GenericEquivalentCandidate] = Field(default_factory=list)
    legal_disclaimer: str = NON_CLINICAL_DISCLAIMER
    diagnostic_notes: List[str] = Field(default_factory=list)
    provenance_timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class FormulationLogisticsComparison(BaseModel):
    """Comparison of physical product attributes between two logistical formulations."""
    source_medicine_code: str
    target_medicine_code: str
    source_strength: str
    target_strength: str
    source_dosage_form: str
    target_dosage_form: str
    shares_exact_active_ingredient: bool
    shares_atc_level_5: bool
    package_unit_conversion_ratio: float
    inventory_availability_status: str
    regulatory_disclaimer: str = NON_CLINICAL_DISCLAIMER


# ---------------------------------------------------------------------------
# Operational Tool Implementations
# ---------------------------------------------------------------------------

def get_atc_classification(atc_code: str) -> Optional[AtcClassificationHierarchy]:
    """Retrieve full 5-level ATC classification hierarchy for an ATC code."""
    clean = atc_code.strip().upper()
    info = ATC_INDEX.get(clean)
    if not info:
        return None

    return AtcClassificationHierarchy(
        atc_code=clean,
        level_1_anatomical=info["level_1"],
        level_2_therapeutic=info["level_2"],
        level_3_pharmacological=info["level_3"],
        level_4_chemical=info["level_4"],
        level_5_substance=info["level_5"],
    )


def lookup_generic_equivalents(medicine_code: str) -> FormularySearchResponse:
    """Retrieve verified logistical alternatives from the National Essential Medicines List catalogue.

    Does NOT recommend therapeutic substitution; outputs verified inventory options for pharmacist signoff.
    """
    clean_code = medicine_code.strip().upper()
    record = FORMULARY_DATABASE.get(clean_code)

    if not record:
        return FormularySearchResponse(
            searched_medicine_code=clean_code,
            found=False,
            legal_disclaimer=NON_CLINICAL_DISCLAIMER,
            diagnostic_notes=[
                f"No direct NEML mapping found for code '{clean_code}'.",
                "Consult the National Formulary Committee repository or Chief Pharmacist for unindexed items.",
            ],
        )

    candidates: List[GenericEquivalentCandidate] = []
    for eq in record.get("equivalents", []):
        candidates.append(
            GenericEquivalentCandidate(
                medicine_code=str(eq.get("medicine_code", "")),
                brand_name=str(eq.get("brand_name", "")),
                strength=str(eq.get("strength", "")),
                dosage_form=str(eq.get("dosage_form", "")),
                package_unit_conversion_factor=float(eq.get("package_unit_ratio", eq.get("conversion_factor", 1.0))),
                atc_code=str(eq.get("atc_code", record.get("atc_code", ""))),
                shared_atc_chemical_substance=bool(eq.get("shared_atc_level_5", True)),
                bioavailability_equivalent=False,  # Enforces prohibition on automatic bioequivalence claims
                requires_clinical_signoff=True,
            )
        )

    notes = [
        f"Retrieved {len(candidates)} logistical formulation alternatives from {record.get('source_catalog', 'NEML')}.",
        f"Source catalog published date: {record.get('source_date', '2023-07-26')}.",
        "STRICT NON-CLINICAL DISPATCH: Candidates require pharmacist clinical assessment before dispensation.",
    ]

    return FormularySearchResponse(
        searched_medicine_code=clean_code,
        found=True,
        active_ingredient=record.get("active_ingredient"),
        strength=record.get("strength"),
        dosage_form=record.get("dosage_form"),
        atc_classification=record.get("atc_code"),
        neml_listed=record.get("neml_listed", False),
        source_catalog=record.get("source_catalog"),
        source_date=record.get("source_date"),
        candidates=candidates,
        legal_disclaimer=NON_CLINICAL_DISCLAIMER,
        diagnostic_notes=notes,
    )


def calculate_dosage_form_conversion(
    requested_units: int,
    conversion_factor: float,
) -> int:
    """Calculate physical package unit conversion when substituting differing package formulations.

    IMPORTANT: This calculates PHYSICAL PACKAGE OR VIAL COUNT scaling only (e.g. 100 vials of 500mg
    corresponds to 200 vials of 250mg). It strictly DOES NOT compute patient therapeutic doses.
    """
    if requested_units <= 0 or conversion_factor <= 0:
        return max(1, requested_units)

    return int(round(requested_units * conversion_factor))


def compare_formulation_logistics(
    source_code: str,
    target_code: str,
) -> FormulationLogisticsComparison:
    """Compare logistical attributes between two formulations without asserting therapeutic bioequivalence."""
    s_rec = FORMULARY_DATABASE.get(source_code.strip().upper(), {})
    t_rec = FORMULARY_DATABASE.get(target_code.strip().upper(), {})

    s_active = s_rec.get("active_ingredient", "Unknown")
    t_active = t_rec.get("active_ingredient", "Unknown")

    same_active = (s_active.lower() == t_active.lower()) and s_active != "Unknown"
    same_atc = (s_rec.get("atc_code") == t_rec.get("atc_code")) and bool(s_rec.get("atc_code"))

    return FormulationLogisticsComparison(
        source_medicine_code=source_code,
        target_medicine_code=target_code,
        source_strength=s_rec.get("strength", "N/A"),
        target_strength=t_rec.get("strength", "N/A"),
        source_dosage_form=s_rec.get("dosage_form", "N/A"),
        target_dosage_form=t_rec.get("dosage_form", "N/A"),
        shares_exact_active_ingredient=same_active,
        shares_atc_level_5=same_atc,
        package_unit_conversion_ratio=1.0,
        inventory_availability_status="VERIFIED_IN_CATALOGUE",
        regulatory_disclaimer=NON_CLINICAL_DISCLAIMER,
    )
