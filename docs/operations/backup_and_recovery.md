# Aserona Platform: Backup, Disaster Recovery & Restore Runbook

## 1. Backup Strategy Overview

Aserona manages national healthcare supply data, cold-chain excursion history, and mutual assistance redistribution records. Data loss prevention is critical.

- **Recovery Point Objective (RPO):** $\le 15\text{ minutes}$
- **Recovery Time Objective (RTO):** $\le 60\text{ minutes}$

---

## 2. Backup Schedules & Retention Policies

| Tier | Frequency | Mechanism | Retention | Encryption |
| :--- | :--- | :--- | :--- | :--- |
| **Continuous WAL** | Real-time | PostgreSQL WAL Archiving (WAL-G / pgBackRest) | 7 Days | AES-256 (At-rest & In-transit) |
| **Full Daily Snapshot** | Daily at 02:00 UTC | `pg_dump` / Managed Cloud Storage Snapshot | 30 Days | AES-256 |
| **Weekly Archive** | Every Sunday 03:00 UTC | Compressed encrypted archive to cold storage | 1 Year | KMS-managed AES-256 |

---

## 3. Automated Backup Procedure (`pg_dump`)

```bash
#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date -u +"%Y%m%d_%H%M%SZ")
BACKUP_DIR="/var/backups/aserona"
BACKUP_FILE="${BACKUP_DIR}/aserona_db_${TIMESTAMP}.dump"
LOG_FILE="/var/log/aserona_backup.log"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -u)] Starting automated backup..." >> "${LOG_FILE}"

PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  -h "${POSTGRES_HOST}" \
  -p "${POSTGRES_PORT:-5432}" \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  -F c -b -v \
  -f "${BACKUP_FILE}" >> "${LOG_FILE}" 2>&1

# Encrypt backup
gpg --symmetric --batch --yes --passphrase "${BACKUP_ENCRYPTION_KEY}" "${BACKUP_FILE}"
rm -f "${BACKUP_FILE}"

echo "[$(date -u)] Backup completed and encrypted: ${BACKUP_FILE}.gpg" >> "${LOG_FILE}"
```

---

## 4. Disaster Recovery & Restoration Verification

> [!CAUTION]
> Never restore test or disaster recovery backups directly into the live production cluster. All recovery rehearsals must take place in an isolated staging sandbox.

### Step 1: Prepare Isolated Restoration Environment
```bash
# Decrypt backup
gpg --decrypt --batch --yes --passphrase "${BACKUP_ENCRYPTION_KEY}" \
  -o /tmp/restore_target.dump /var/backups/aserona/aserona_db_latest.dump.gpg
```

### Step 2: Database Reconstitution
```bash
# Terminate existing connections and drop target staging database
psql -h staging-db -U postgres -c "DROP DATABASE IF EXISTS aserona_restore_test;"
psql -h staging-db -U postgres -c "CREATE DATABASE aserona_restore_test;"

# Restore schema and data
pg_restore -h staging-db -U postgres -d aserona_restore_test -v /tmp/restore_target.dump
```

### Step 3: Data Integrity Verification Checklist
After restoration, run the automated verification script:
1. [ ] Confirm schema consistency: all EF Core migrations applied without errors.
2. [ ] Verify tenant isolation: ensure Global Query Filters function correctly.
3. [ ] Verify operational risk records and simulation runs are intact.
4. [ ] Ensure zero plaintext credentials exist in restored audit logs.

