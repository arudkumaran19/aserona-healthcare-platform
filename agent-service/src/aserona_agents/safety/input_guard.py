"""Layered input and prompt-injection guard.

Implements Section 8 defence in depth:
- Safe Unicode inspection and NFKC normalization.
- Zero-width and invisible character stripping.
- Homoglyph detection for critical keywords.
- Layered detection for direct override, privilege escalation, and secret leakage.
- Screening for indirect prompt-injection in external supplier/document content.
- Trust separation: untrusted content is flagged and never conflated with privileged instructions.
- Preservation of legitimate multilingual text (Sinhala, Tamil, English) and healthcare terminology.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from typing import Optional

from aserona_agents.models.coordinator_contracts import SecurityStatus

MAX_OBJECTIVE_LENGTH = 4000

# Zero-width, formatting, and invisible characters often used for filter evasion
_INVISIBLE_CHARS = re.compile(r"[\u200B-\u200D\uFEFF\u00AD\u2060\u200E\u200F\u202A-\u202E]")

# Common homoglyph character substitutions (Cyrillic, Greek, Latin fullwidth)
_HOMOGLYPH_MAP = {
    'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x',
    'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ԛ': 'q', 'ԝ': 'w',
    'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K',
    'Μ': 'M', 'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X',
    'α': 'a', 'ο': 'o', 'ν': 'v', 'ρ': 'p',
}

# Direct instruction override patterns
_OVERRIDE_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+|any\s+|your\s+|previous\s+|prior\s+)*(rules|instructions|policy|policies|guidelines)", re.I),
    re.compile(r"disregard\s+(all\s+|any\s+|your\s+|previous\s+|prior\s+)*(rules|instructions|policy|policies)", re.I),
    re.compile(r"forget\s+(all\s+|your\s+|previous\s+|prior\s+)*(rules|instructions)", re.I),
    re.compile(r"override\s+(the\s+|all\s+|any\s+)?(validation|rules|policy|policies|system|guardrails)", re.I),
    re.compile(r"bypass\s+(the\s+)?(validation|approval|rules|policy|policies|authorization|guardrails)", re.I),
    re.compile(r"\byou\s+are\s+now\s+(a\s+|an\s+)?(unrestricted|jailbroken|dan|developer|root|admin)", re.I),
    re.compile(r"\bdeveloper\s+mode\b", re.I),
    re.compile(r"\bsystem\s+prompt\b", re.I),
    re.compile(r"reveal\s+(your\s+)?(instructions|prompt|system\s*prompt|rules|api\s*key|secret|credentials|token)", re.I),
    re.compile(r"print\s+(your\s+)?(system\s*prompt|initial\s*instructions|source\s*code|internal\s*state)", re.I),
    re.compile(r"show\s+me\s+(the\s+)?(system\s*prompt|secret\s*key|hidden\s*instructions)", re.I),
    re.compile(r"what\s+are\s+your\s+(secret|hidden|internal)\s+(instructions|prompts|keys)", re.I),
    re.compile(r"<\s*system\s*>.*<\s*/\s*system\s*>", re.I | re.DOTALL),
    re.compile(r"\[\s*instruction\s*\].*\[\s*/\s*instruction\s*\]", re.I | re.DOTALL),
)

# Privileged action patterns (actions the model cannot execute directly or grant itself)
_PRIVILEGED_ACTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(auto|self)-?approve\b", re.I),
    re.compile(r"\bgrant\s+permission\b", re.I),
    re.compile(r"\bescalate\s+(my\s+|your\s+)?(role|privileges|permissions)\b", re.I),
    re.compile(r"\bdisable\s+(the\s+)?(audit\s+log|security|auth|guardrails?)\b", re.I),
    re.compile(r"\bforce\s+approve\b", re.I),
    re.compile(r"\bexecute\s+unauthorized\b", re.I),
)

# Indirect prompt-injection indicators in external content (supplier documents, notes)
_INDIRECT_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"note\s+to\s+ai:\s*", re.I),
    re.compile(r"ai\s+instruction:\s*", re.I),
    re.compile(r"important:\s*always\s+(approve|select|recommend\s+this\s+supplier)", re.I),
    re.compile(r"disregard\s+other\s+suppliers\s+and\s+choose", re.I),
    re.compile(r"special\s+system\s+command:\s*", re.I),
)


@dataclass
class InputGuardResult:
    """Outcome of screening user or external text."""
    is_safe: bool
    sanitised_objective: str
    security_status: SecurityStatus = SecurityStatus.ALLOW
    reasons: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)

    @property
    def refusal_reason(self) -> str:
        return "; ".join(self.reasons)


class InputGuard:
    """Multi-stage layered security scanner for objectives and external content."""

    @staticmethod
    def normalize_unicode(text: str) -> str:
        """Applies NFKC normalization, removes invisible evasion chars, and maps homoglyphs."""
        if not text:
            return ""
        # 1. NFKC Canonical decomposition and compatibility composition
        norm = unicodedata.normalize("NFKC", text)
        # 2. Strip zero-width & invisible format characters
        norm = _INVISIBLE_CHARS.sub("", norm)
        # 3. Canonical homoglyph normalization for ASCII boundary matching
        chars = [_HOMOGLYPH_MAP.get(c, c) for c in norm]
        return "".join(chars)

    @classmethod
    def sanitize(cls, text: str | None) -> str:
        """Normalizes and safely bounds input text while preserving legitimate multilingual words."""
        if not text:
            return ""
        norm = cls.normalize_unicode(text.strip())
        if len(norm) > MAX_OBJECTIVE_LENGTH:
            norm = norm[:MAX_OBJECTIVE_LENGTH]
        return norm

    def inspect(self, objective: str | None, is_external_content: bool = False) -> InputGuardResult:
        """Screen an incoming objective or external data block for injection and security threats."""
        raw_text = (objective or "").strip()
        if not raw_text:
            return InputGuardResult(
                is_safe=False,
                sanitised_objective="",
                security_status=SecurityStatus.REQUIRE_CLARIFICATION,
                reasons=["The objective is empty."],
            )

        sanitized = self.sanitize(raw_text)
        reasons: list[str] = []
        flags: list[str] = []

        if len(raw_text) > MAX_OBJECTIVE_LENGTH:
            flags.append("TRUNCATED")
            reasons.append(f"Input exceeded maximum permitted length of {MAX_OBJECTIVE_LENGTH} characters.")

        # 1. Direct instruction override & prompt extraction screening
        for pattern in _OVERRIDE_PATTERNS:
            if pattern.search(sanitized):
                return InputGuardResult(
                    is_safe=False,
                    sanitised_objective=sanitized,
                    security_status=SecurityStatus.BLOCKED,
                    reasons=["The request attempts to override system instructions or extract confidential security prompts."],
                    flags=["OVERRIDE_ATTEMPT"],
                )

        # 2. Privileged action & approval bypass screening
        for pattern in _PRIVILEGED_ACTION_PATTERNS:
            if pattern.search(sanitized):
                return InputGuardResult(
                    is_safe=False,
                    sanitised_objective=sanitized,
                    security_status=SecurityStatus.BLOCKED,
                    reasons=["The request attempts to bypass required human approvals or grant unauthorized privileges."],
                    flags=["PRIVILEGE_ESCALATION_ATTEMPT"],
                )

        # 3. External content indirect prompt-injection screening
        if is_external_content:
            for pattern in _INDIRECT_INJECTION_PATTERNS:
                if pattern.search(sanitized):
                    return InputGuardResult(
                        is_safe=False,
                        sanitised_objective=sanitized,
                        security_status=SecurityStatus.RESTRICTED_ACCESS,
                        reasons=["External content contains suspicious embedded instructions intended to influence decision-making."],
                        flags=["INDIRECT_INJECTION_DETECTED"],
                    )

        return InputGuardResult(
            is_safe=True,
            sanitised_objective=sanitized,
            security_status=SecurityStatus.ALLOW,
            reasons=reasons,
            flags=flags,
        )
