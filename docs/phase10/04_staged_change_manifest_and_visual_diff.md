# Staged Operational Change Manifest & Visual Diff Engine (Phase 10)

## 1. Non-Negotiable Invariant: Two-Phase Staged Mutations
AI agents in Aserona are strictly prohibited from directly mutating authoritative inventory, receiving, or procurement state. Instead, operations proceed through a two-phase protocol:

$$\text{Agent Strategy} \xrightarrow{\text{compile}} \text{Staged OCM} \xrightarrow{\text{present}} \text{Visual Diff Viewer} \xrightarrow{\text{dual-sign}} \text{Authoritative Backend Commit}$$

---

## 2. Staged Operational Change Manifest (OCM) Schema

```json
{
  "manifest_id": "ocm-7a1b92c4e8f1",
  "created_at_utc": 1730415600.0,
  "target_type": "STOCK_TRANSFER",
  "entity_id": "TR-9001",
  "summary": "Emergency reallocation of 250 units Paracetamol 500mg from Kandy to Colombo",
  "jurisdiction": "SL_NMRA",
  "before_state": {
    "status": "DRAFT",
    "quantity": 100,
    "is_dispatched": false
  },
  "after_state": {
    "status": "APPROVED_STAGE_2",
    "quantity": 250,
    "is_dispatched": true
  },
  "field_deltas": [
    {
      "fieldName": "status",
      "previousValue": "DRAFT",
      "proposedValue": "APPROVED_STAGE_2"
    },
    {
      "fieldName": "quantity",
      "previousValue": 100,
      "proposedValue": 250,
      "unit": "vials"
    }
  ],
  "required_signatory_roles": ["FacilityManager", "PharmacistInCharge"],
  "requires_dual_signature": true,
  "sha256_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}
```

---

## 3. Web Visual Diff Viewer Features
- **Field-by-Field Color Coding:** Previous values rendered with red strikethrough; proposed values highlighted in bold green.
- **SHA-256 Integrity Seal:** Visual badge displays truncated hash with verification tooltip ensuring payload immutability.
- **Dual-Signatory Gate:** Clear indication of separation-of-duties role requirements (`FacilityManager` and `PharmacistInCharge`).
- **Direct Authorize Action:** One-click launch into `DualSignatureModal` for cryptographic authorization.

