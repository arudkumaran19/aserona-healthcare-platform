# Phase 09 Known Limitations & Regulatory Boundaries

**Status:** DOCUMENTED  
**Version:** 1.0.0 (Phase 09)  

---

## 1. Regulatory Non-Certification Disclaimer

Aserona provides technical capabilities and verifiable records for supply chain interoperability and regulatory readiness. This implementation does **not** constitute an autonomous legal declaration of regulatory compliance or formal agency certification (such as FDA DSCSA certification or FDA 21 CFR Part 11 certification).

Achieving full regulatory compliance requires:
1. Formal validation of the deployed installation against the licensee's Standard Operating Procedures (SOPs).
2. Certified business agreements with trading partners and verified GS1 company prefixes.
3. Qualified personnel training and audited physical warehouse operating environments.
4. Jurisdiction-specific legal review.

---

## 2. Technical Limitations & Non-Goals

1. **Non-Clinical Boundary:** Aserona strictly governs logistics units, pharmaceutical batches, serialized packages, supply requests, and thermal telemetry. The platform does not perform clinical diagnosis, dosage calculations, patient-specific medicine substitution, or clinical decision support.
2. **AS2 Direct Transport:** While ANSI X12 payload parsing and 997 generation are fully implemented, AS2 direct file transport or SFTP polling requires an external EDI MFT gateway (e.g. Mendelson AS2, AWS Transfer Family, or Sterling B2B) to drop payloads onto the REST `/api/edi/inbound` endpoint.
3. **Hardware Barcode Scanners in Web Browser:** High-speed hardware wedge scanners are fully supported on Flutter mobile via broadcast intents. Web browsers depend on HID keyboard emulation or standard camera scanning libraries.
4. **Offline EPCIS Event Ingestion:** EPCIS event capture requires eventual connectivity to the ASP.NET Core backend to compute monotonic sequence numbers and hash chains; offline mobile clients queue scans locally until synchronization.

