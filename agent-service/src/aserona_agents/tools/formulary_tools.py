"""Formulary Logistics & ATC Generic Equivalence Tools.

Evaluates Anatomical Therapeutic Chemical (ATC) classifications and National
Essential Medicines List (NEML) generic equivalents for inventory stockout resolution
within strict non-clinical supply boundaries.
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

NON_CLINICAL_DISCLAIMER = (
    "Aserona provides logistical equivalence and inventory availability mapping only. "
    "This tool does not prescribe medicine or perform autonomous clinical drug substitution. "
    "All therapeutic dispensing changes require formal clinical review and signature by an authorized Chief Pharmacist."
)

# Reference national essential medicines mapping (WHO Model List baseline)
FORMULARY_DATABASE: Dict[str, Dict[str, Any]] = {
    "MED-AMX-500": {
        "active_ingredient": "Amoxicillin",
        "strength": "500 mg",
        "dosage_form": "Capsule",
        "atc_code": "J01CA04",
        "neml_listed": True,
        "equivalents": [
            {
                "medicine_code": "MED-AMX-250",
                "brand_name": "Amoxicillin Trihydrate",
                "strength": "250 mg",
                "dosage_form": "Capsule",
                "conversion_factor": 2.0,
                "atc_code": "J01CA04",
                "bioavailability_equivalent": True
            },
            {
                "medicine_code": "MED-AMX-SUSP",
                "brand_name": "Amoxicillin Oral Suspension",
                "strength": "125 mg / 5 mL",
                "dosage_form": "Oral Suspension",
                "conversion_factor": 4.0,
                "atc_code": "J01CA04",
                "bioavailability_equivalent": True
            }
        ]
    },
    "MED-PCM-500": {
        "active_ingredient": "Paracetamol",
        "strength": "500 mg",
        "dosage_form": "Tablet",
        "atc_code": "N02BE01",
        "neml_listed": True,
        "equivalents": [
            {
                "medicine_code": "MED-PCM-IV",
                "brand_name": "Paracetamol Infusion",
                "strength": "10 mg / mL (100 mL)",
                "dosage_form": "IV Infusion",
                "conversion_factor": 1.0,
                "atc_code": "N02BE01",
                "bioavailability_equivalent": True
            },
            {
                "medicine_code": "MED-PCM-SYR",
                "brand_name": "Paracetamol Paediatric Syrup",
                "strength": "120 mg / 5 mL",
                "dosage_form": "Syrup",
                "conversion_factor": 4.16,
                "atc_code": "N02BE01",
                "bioavailability_equivalent": True
            }
        ]
    },
    "MED-INS-HUM": {
        "active_ingredient": "Human Insulin (Regular)",
        "strength": "100 IU / mL",
        "dosage_form": "Vial (10 mL)",
        "atc_code": "A10AB01",
        "neml_listed": True,
        "equivalents": [
            {
                "medicine_code": "MED-INS-CARTRIDGE",
                "brand_name": "Human Insulin Cartridge",
                "strength": "100 IU / mL",
                "dosage_form": "Cartridge (3 mL)",
                "conversion_factor": 0.3,
                "atc_code": "A10AB01",
                "bioavailability_equivalent": True
            }
        ]
    }
}


@dataclass(frozen=True)
class GenericEquivalentCandidate:
    medicine_code: str
    brand_name: str
    active_ingredient: str
    strength: str
    dosage_form: str
    atc_code: str
    conversion_factor: float
    neml_listed: bool
    bioavailability_equivalent: bool
    requires_clinical_signoff: bool = True
    disclaimer: str = NON_CLINICAL_DISCLAIMER


@dataclass(frozen=True)
class FormularySearchResponse:
    queried_medicine_code: str
    found: bool
    atc_classification: Optional[str]
    candidates: List[GenericEquivalentCandidate] = field(default_factory=list)
    diagnostic_notes: List[str] = field(default_factory=list)
    legal_disclaimer: str = NON_CLINICAL_DISCLAIMER


def lookup_generic_equivalents(medicine_code: str) -> FormularySearchResponse:
    """Find logistical generic equivalents for a stocked-out medicine on the National Essential Medicines List."""
    code_upper = medicine_code.strip().upper()
    entry = FORMULARY_DATABASE.get(code_upper)

    if not entry:
        return FormularySearchResponse(
            queried_medicine_code=code_upper,
            found=False,
            atc_classification=None,
            candidates=[],
            diagnostic_notes=[f"No direct NEML entry mapped for code {code_upper}; manual clinical review required"]
        )

    candidates: List[GenericEquivalentCandidate] = []
    for eq in entry.get("equivalents", []):
        candidates.append(
            GenericEquivalentCandidate(
                medicine_code=str(eq["medicine_code"]),
                brand_name=str(eq["brand_name"]),
                active_ingredient=str(entry["active_ingredient"]),
                strength=str(eq["strength"]),
                dosage_form=str(eq["dosage_form"]),
                atc_code=str(eq["atc_code"]),
                conversion_factor=float(eq["conversion_factor"]),
                neml_listed=bool(entry.get("neml_listed", True)),
                bioavailability_equivalent=bool(eq.get("bioavailability_equivalent", True))
            )
        )

    notes = [
        f"Located {len(candidates)} bio-equivalent formulations under ATC {entry['atc_code']}",
        f"Active substance: {entry['active_ingredient']} ({entry['strength']})",
        "Non-clinical supply proposal: Requires Chief Pharmacist confirmation"
    ]

    return FormularySearchResponse(
        queried_medicine_code=code_upper,
        found=True,
        atc_classification=str(entry["atc_code"]),
        candidates=candidates,
        diagnostic_notes=notes
    )


def calculate_dosage_form_conversion(
    needed_units: int,
    conversion_factor: float
) -> int:
    """Calculate the equivalent physical packaging units needed when substituting generic formulations."""
    if conversion_factor <= 0:
        return needed_units
    return int(math.ceil(needed_units * conversion_factor))
