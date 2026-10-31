# Phase 09 Deployment & Enterprise Migration Guide

**Status:** ACTIVE  
**Version:** 1.0.0 (Phase 09)  

---

## 1. Prerequisites

Before deploying Phase 09 interoperability and compliance features, verify:

1. **Database:** PostgreSQL 15+ with EF Core migrations applied.
2. **Runtime Dependencies:**
   - ASP.NET Core 8.0 (.NET 8.0 CLR)
   - Node.js 20+ (for React Web application)
   - Python 3.12+ (with FastAPI and LangGraph)
   - Flutter 3.24+ / Dart 3.5+ (for Mobile APK/IPA)
3. **Network Endpoints:**
   - Inbound EDI Gateway: `/api/edi/inbound` (HTTPS / AS2 / SFTP integration)
   - EPCIS 2.0 REST Endpoints: `/api/epcis/v2/*`
   - FHIR R4 Base URL: `/api/fhir/r4/*`

---

## 2. Database Migration Steps

Apply EF Core migrations to create the new Phase 09 schema tables:

```bash
cd backend/src/Aserona.Api
dotnet ef migrations add Phase09_TraceabilityAndInteroperability
dotnet ef database update
```

The migration provisions:
- `TradeItems`
- `SerializedProducts`
- `LogisticsUnits`
- `EpcisEvents`
- `AuditHashEntries`
- `DualApprovalPolicies`
- `DualApprovalRequests`
- `EdiPartners`
- `EdiTransactions`
- `CompliancePolicies`
- Adds `Gln` columns to `Facilities` and `Suppliers`.

---

## 3. Configuration & Environment Variables

Update `appsettings.json` or container environment variables:

```json
{
  "Compliance": {
    "DefaultJurisdiction": "WHO_GLOBAL",
    "AuditRetentionYears": 7,
    "RequireHashChaining": true
  },
  "EdiGateway": {
    "LocalIsaId": "ASERONA",
    "LocalQualifier": "ZZ",
    "MaxPayloadSizeBytes": 10485760
  },
  "Fhir": {
    "Publisher": "Aserona Healthcare Supply Platform",
    "BaseUrl": "https://api.aserona.org/api/fhir/r4"
  }
}
```

---

## 4. Verification & Health Checks

1. Verify backend health endpoint: `GET /health`
2. Verify EPCIS capture endpoint: `GET /api/epcis/v2/events` (returns HTTP 200 with empty list on fresh deployment)
3. Verify cryptographic audit chain: `GET /api/compliance/audit/integrity/verify`
4. Verify active compliance profile: `GET /api/compliance/policies/effective`
5. Verify web console: Navigate to `/admin/interoperability` in the React dashboard.

