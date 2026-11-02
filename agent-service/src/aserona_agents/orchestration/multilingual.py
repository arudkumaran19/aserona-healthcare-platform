"""Sinhala, Tamil, and English Multilingual & Code-Switching Intelligence for Aserona.

Supports:
- Script detection (Latin, Sinhala Unicode, Tamil Unicode, Mixed Code-Switching)
- Phonetic / Singlish & Tanglish transliteration normalization
- Multi-lingual entity extraction (medicines, facilities, quantities, horizons)
- Localized phrasing and clinical safety guardrails in Sinhala & Tamil
"""

from __future__ import annotations

import re
from typing import Any, Tuple


class MultilingualEngine:
    """Detects language scripts and extracts canonical entities from Sinhala/Tamil/English queries."""

    # Unicode ranges
    SINHALA_RANGE = re.compile(r"[\u0D80-\u0DFF]")
    TAMIL_RANGE = re.compile(r"[\u0B80-\u0BFF]")

    # Transliteration & colloquial triggers
    SINGLISH_TRIGGERS = {
        "thoga", "kiyada", "adupaduwa", "hingaya", "kal ikuth", "rohala", "maru", "karanna",
        "denda", "ganna", "anawum", "anawuma", "apita", "stok", "kiyanna"
    }

    TANGLISH_TRIGGERS = {
        "iruppu", "evvalavu", "pattrakurai", "kuraivu", "kalavathi", "maruthuvamanai",
        "idamattram", "kolmuthal", "vaanga", "thevai", "enna", "irukku"
    }

    # Canonical Medicine Dictionary
    # Note: \b word boundaries are ASCII-only; for Sinhala/Tamil Unicode matches we use
    # a Unicode-aware boundary via (?<!\w) / (?!\w) or rely on the full-word Unicode match.
    MEDICINE_MAP = [
        # Paracetamol
        (r"(?:^|[\s,.(])(?:paracetamol|පැරසිටමෝල්|பராசிட்டமால்|பாராசிட்டமால்|parasetamol)(?:[\s,.(]|$)", "Paracetamol 500 mg"),
        # Amoxicillin
        (r"(?:^|[\s,.(])(?:amoxicillin|ඇමොක්සිසිලින්|அமாக்ஸிசில்லியன்|அமோக்சிசிலின்|amox)(?:[\s,.(]|$)", "Amoxicillin 250 mg"),
        # Azithromycin
        (r"(?:^|[\s,.(])(?:azithromycin|ඇසිට්‍රොමයිසින්|அசித்ரோமைசின்|azithro)(?:[\s,.(]|$)", "Azithromycin 250 mg"),
        # Ibuprofen
        (r"(?:^|[\s,.(])(?:ibuprofen|ඉබියුප්‍රොෆෙන්|ஐபுப்ரூஃபன்|ibu)(?:[\s,.(]|$)", "Ibuprofen 200 mg"),
        # Metformin
        (r"(?:^|[\s,.(])(?:metformin|මෙට්ෆෝමින්|மெட்ஃபோர்மின்)(?:[\s,.(]|$)", "Metformin 500mg"),
        # Salbutamol
        (r"(?:^|[\s,.(])(?:salbutamol|සැල්බියුටමෝල්|சல்புடமால்)(?:[\s,.(]|$)", "Salbutamol Inhaler 100mcg"),
        # Cetirizine
        (r"(?:^|[\s,.(])(?:cetirizine|සෙටිරිසින්|செடிரிசின்)(?:[\s,.(]|$)", "Cetirizine 10 mg"),
        # Omeprazole
        (r"(?:^|[\s,.(])(?:omeprazole|ඔමෙප්‍රසෝල්|ஒமேபிரசோல்)(?:[\s,.(]|$)", "Omeprazole 20 mg"),
    ]

    # Canonical Facility Dictionary
    FACILITY_MAP = [
        (r"\b(?:colombo\s+(?:general\s+)?hospital|කොළඹ\s+මහ\s+රෝහල|கொழும்பு\s+பொது\s+வைத்தியசாலை|colombo\s+rohala)\b", "Colombo General Hospital"),
        (r"\b(?:kandy\s+(?:base\s+)?hospital|මහනුවර\s+රෝහල|கண்டி\s+வைத்தியசாலை|kandy\s+rohala)\b", "Kandy Base Hospital"),
        (r"\b(?:jaffna\s+(?:teaching\s+)?hospital|යාපනය\s+ශික්ෂණ\s+රෝහල|யாழ்ப்பாணம்\s+போதனா\s+வைத்தியசாலை|jaffna\s+rohala)\b", "Jaffna Teaching Hospital"),
        (r"\b(?:central\s+(?:facility|store|medical\s+store)|මධ්‍යම\s+ගබඩාව|மத்திய\s+களஞ்சியம்)\b", "Central Facility"),
        (r"\b(?:northside|northside\s+clinic|උතුරු\s+සායනය|வடக்கு\s+மருந்தகம்)\b", "Northside Community Clinic"),
        (r"\b(?:eastview|eastview\s+hospital|නැගෙනහිර\s+රෝහල|கிழக்கு\s+மருத்துவமனை)\b", "Eastview General Hospital"),
        (r"\b(?:westgate|westgate\s+dispensary|බස්නාහිර\s+බෙහෙත්ශාලාව|மேற்கு\s+மருந்தகம்)\b", "Westgate Public Dispensary"),
    ]

    # Intent Keywords
    INTENT_KEYWORDS = {
        "InventoryAudit": [
            r"\b(?:stock|balance|quantity|how many|how much)\b",
            r"\b(?:තොග|ශේෂය|කොපමණද|ප්‍රමාණය|තොගය)\b",
            r"\b(?:இருப்பு|எவ்வளவு|மீதி|அளவு)\b",
            r"\b(?:thoga|kiyada|stok|iruppu|evvalavu)\b",
        ],
        "ShortageAnalysis": [
            r"\b(?:shortage|deficit|stockout|burn rate|days of supply)\b",
            r"\b(?:හිඟය|අඩුපාඩුව|හිඟ|ඉවර වේද|නැතිවෙයිද)\b",
            r"\b(?:பற்றாக்குறை|குறைவு|தீர்ந்துவிடுமா)\b",
            r"\b(?:hingaya|adupaduwa|pattrakurai|kuraivu)\b",
        ],
        "ExpiryAudit": [
            r"\b(?:expiry|expire|expiring|shelf life|batch)\b",
            r"\b(?:කල් ඉකුත්|දිනය|කාලය|කාණ්ඩය)\b",
            r"\b(?:காலாவதி|முடிவுத் திகதி|தொகுதி)\b",
            r"\b(?:kal ikuth|kalavathi)\b",
        ],
        "StockRedistribution": [
            r"\b(?:transfer|redistribut|move stock|donor)\b",
            r"\b(?:මාරු කිරීම|මාරුව|යවන්න|මාරු කරන්න)\b",
            r"\b(?:இடமாற்றம்|மாற்றுக|மாற்றுதல்)\b",
            r"\b(?:maru|maru karanna|idamattram)\b",
        ],
        "AutonomousProcurement": [
            r"\b(?:procure|purchase order|buy|order from supplier)\b",
            r"\b(?:ඇණවුම|මිලදී ගැනීම|ඇණවුම් කරන්න|ගෙන්නන්න)\b",
            r"\b(?:கொள்முதல்|ஆர்டர்|வாங்குதல்)\b",
            r"\b(?:anawuma|anawum|kolmuthal)\b",
        ],
    }

    # Clinical Consultation Disclaimers
    CLINICAL_DISCLAIMERS = {
        "en": (
            "Aserona provides operational healthcare supply chain coordination and does not provide "
            "clinical medical advice, patient diagnosis, prescription guidance, or therapeutic drug substitution."
        ),
        "si": (
            "ඇසෙරෝනා පද්ධතිය සෞඛ්‍ය සැපයුම් දාම මෙහෙයුම් සම්බන්ධීකරණය සඳහා පමණක් ක්‍රියාත්මක වන අතර, "
            "රෝග විනිශ්චය, බෙහෙත් මාත්‍රා නියම කිරීම හෝ ප්‍රතිකාරමය ඖෂධ ආදේශන වෛද්‍ය උපදෙස් ලබා නොදේ."
        ),
        "ta": (
            "அசெரோனா தளம் சுகாதார விநியோகச் சங்கிலி செயல்பாட்டு ஒருங்கிணைப்புக்கு மட்டுமே பயன்படும்; "
            "இது நோயாளிக்கான மருத்துவ ஆலோசனை, மருந்துச் சீட்டு அல்லது மாற்று மருந்து பரிந்துரைகளை வழங்காது."
        ),
    }

    @classmethod
    def detect_language(cls, text: str) -> str:
        """Identifies primary language script: 'en', 'si', 'ta', or 'code-switched'."""
        if not text:
            return "en"

        has_sinhala = bool(cls.SINHALA_RANGE.search(text))
        has_tamil = bool(cls.TAMIL_RANGE.search(text))
        lower = text.lower()

        # Check Singlish / Tanglish
        words = set(re.findall(r"\b\w+\b", lower))
        singlish_hits = len(words.intersection(cls.SINGLISH_TRIGGERS))
        tanglish_hits = len(words.intersection(cls.TANGLISH_TRIGGERS))

        if (has_sinhala and has_tamil) or (has_sinhala and len(words) > 3 and any(w.isalpha() for w in words if not cls.SINHALA_RANGE.search(w))):
            return "code-switched"
        if (has_tamil and len(words) > 3 and any(w.isalpha() for w in words if not cls.TAMIL_RANGE.search(w))):
            return "code-switched"

        if has_sinhala or singlish_hits >= 2:
            return "si"
        if has_tamil or tanglish_hits >= 2:
            return "ta"
        if singlish_hits >= 1 or tanglish_hits >= 1:
            return "code-switched"

        return "en"

    @classmethod
    def normalize_entities(cls, text: str) -> dict[str, Any]:
        """Normalizes medicine, facility, and intent terms across Sinhala, Tamil, and English."""
        lang = cls.detect_language(text)
        lower = text.lower()
        extracted_medicine = None
        extracted_facility = None
        detected_intent = None

        # Only apply transliteration/translation mapping if input is non-English or code-switched
        if lang != "en":
            # 1. Medicine resolution  -  search the original text (preserving Unicode chars) with
            # UNICODE flag so that Unicode word chars are matched correctly.
            for pattern, canonical_name in cls.MEDICINE_MAP:
                if re.search(pattern, text, re.IGNORECASE | re.UNICODE):
                    extracted_medicine = canonical_name
                    break

            # 2. Facility resolution
            for pattern, canonical_name in cls.FACILITY_MAP:
                if re.search(pattern, text, re.IGNORECASE | re.UNICODE):
                    extracted_facility = canonical_name
                    break

        # 3. Intent resolution
        for intent_name, patterns in cls.INTENT_KEYWORDS.items():
            for pat in patterns:
                if re.search(pat, lower, re.IGNORECASE):
                    detected_intent = intent_name
                    break
            if detected_intent:
                break

        return {
            "medicine": extracted_medicine,
            "facility": extracted_facility,
            "intent": detected_intent,
            "language": lang,
        }

    @classmethod
    def get_clinical_refusal(cls, lang: str) -> str:
        """Returns localized clinical boundary refusal message."""
        return cls.CLINICAL_DISCLAIMERS.get(lang, cls.CLINICAL_DISCLAIMERS["en"])

