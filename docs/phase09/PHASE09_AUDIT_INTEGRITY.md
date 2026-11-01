# Aserona Platform  -  Phase 09 Cryptographically Verifiable Audit Trails
## Hash Chaining, Tamper-Evident Verification, Merkle Trees & Dual Authorization

**Phase:** 09  
**Classification:** Enterprise Security & Compliance Architecture  
**Regulatory Alignment:** US FDA 21 CFR Part 11 (Electronic Records), EU Annex 11, GAMP 5  

---

## 1. Architectural Scope & Threat Model

Healthcare audit logs provide evidentiary proof of custody, regulatory compliance, cold-chain temperature oversight, and authorized stock dispositions.

### Threat Model
1. **Retroactive Modification:** A malicious actor or compromised database administrator attempts to alter historical audit records (e.g. changing an excursion temperature or authorization reason).
2. **Record Deletion & Sequence Gaps:** An actor attempts to delete an unauthorized operation from the audit trail.
3. **Self-Authorization Collusion:** A single operator attempts to approve their own high-value transfer or release a quarantined batch without secondary oversight.

---

## 2. Cryptographic Hash-Chain Architecture

Every audit log entry is linked to its preceding entry via an immutable SHA-256 cryptographic hash chain:

$$H(n) = \text{SHA-256}\Big(H(n-1) \parallel \text{CanonicalAuditRecord}(n)\Big)$$

```mermaid
flowchart LR
    Genesis["Genesis Hash\n(GENESIS-0000...00)"]
    Record1["Audit Record #1\n(BATCH_COMMISSIONED)"]
    Hash1["Record Hash #1\nH(1) = SHA-256(Genesis || Canon1)"]
    Record2["Audit Record #2\n(INVENTORY_RECEIPT)"]
    Hash2["Record Hash #2\nH(2) = SHA-256(Hash1 || Canon2)"]
    Record3["Audit Record #3\n(QUARANTINE_RELEASE)"]
    Hash3["Record Hash #3\nH(3) = SHA-256(Hash2 || Canon3)"]

    Genesis --> Hash1
    Record1 --> Hash1
    Hash1 --> Hash2
    Record2 --> Hash2
    Hash2 --> Hash3
    Record3 --> Hash3
```

### Deterministic Canonical Serialization
To guarantee platform-independent hash calculation, the canonical string is constructed using stable field ordering and UTF-8 encoding:
$$\text{CanonicalRecord}(n) = \text{Sequence} \mid \text{TimestampUtc} \mid \text{ActorId} \mid \text{Action} \mid \text{ResourceType} \mid \text{ResourceId} \mid \text{Outcome} \mid \text{CorrelationId} \mid \text{Reason}$$

### Verification & Tamper Detection
Calling `GET /api/compliance/audit/integrity/verify` triggers `AuditIntegrityService.VerifyChainIntegrityAsync()`, which:
1. Re-computes each canonical payload and validates it against the stored log.
2. Re-computes $H(n) = \text{SHA-256}(H(n-1) \parallel \text{Canonical}(n))$.
3. Detects any modified payload, sequence gap, or retrofitted hash.

---

## 3. Merkle Trees & External Anchoring

For bulk audit log exports and external verification, `AuditIntegrityService.ComputeMerkleRoot()` aggregates audit batches into binary Merkle Trees:
- **Pairwise SHA-256:** Successive hash pairs are concatenated and hashed until a single 32-byte (64-hex) Merkle Root is derived. Odd leaves are duplicated in accordance with RFC 6962.
- **Logarithmic Proofs:** Inclusion of an individual audit entry can be verified in $\mathcal{O}(\log_2 N)$ time via `VerifyMerkleProof()`.
- **Anchoring (WORM Storage):** Merkle roots can be exported and anchored to immutable WORM (Write Once, Read Many) cloud object storage with Object Lock enabled, providing independent tamper evidence without relying on synthetic blockchain hype.

---

## 4. Dual-Authorization & Separation of Duties

Critical pharmaceutical operations (such as releasing a quarantined batch or executing high-value emergency transfers) enforce dual approval:

```mermaid
sequenceDiagram
    autonumber
    actor Initiator as Initiator (e.g. Medical Officer)
    participant Platform as Aserona Compliance Engine
    actor Approver1 as Approver 1 (Quality Manager)
    actor Approver2 as Approver 2 (Chief Pharmacist)

    Initiator->>Platform: POST /api/compliance/dual-approval/requests
    Platform-->>Initiator: Status: PendingFirstApproval

    Initiator->>Platform: Attempts self-approval
    Platform-->>Initiator: HTTP 409 Conflict (Self-approval strictly prohibited)

    Approver1->>Platform: POST .../approve (Stage 1)
    Platform-->>Approver1: Status: PendingSecondApproval

    Approver1->>Platform: Attempts second-stage approval
    Platform-->>Approver1: HTTP 409 Conflict (Separation of duties: must be distinct approver)

    Approver2->>Platform: POST .../approve (Stage 2)
    Platform-->>Approver2: Status: Approved (CompletedAtUtc timestamped)
```

### Invariant Rules Enforced
1. **No Self-Approval:** The operator who initiated the request is barred from approving stage 1 or stage 2.
2. **Distinct Authorized Individuals:** Approver 2 cannot be Approver 1.
3. **Role Validation:** Both approvers must possess the required administrative or clinical roles defined by policy.

