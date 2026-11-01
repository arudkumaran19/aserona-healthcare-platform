## Description
<!-- Provide a clear, concise summary of the changes introduced by this pull request. -->

### Subsystems Affected
- [ ] Backend (`backend/`)
- [ ] AI Agent Service (`agent-service/`)
- [ ] Web Operational Portal (`web/`)
- [ ] Mobile Field Client (`mobile/`)
- [ ] Documentation & Infrastructure (`docs/`, `compose/`)

---

## Type of Change
- [ ] Bug fix (non-breaking change fixing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Breaking change (fix or feature causing existing behavior to change)
- [ ] Performance optimization or refactor
- [ ] Documentation update

---

## Verification & Testing
<!-- Describe the automated and manual verification conducted. -->

- [ ] Automated tests added or updated:
  ```bash
  python tests.py
  ```
- [ ] Web production build passes (`cd web && npm run build`)
- [ ] Zero em-dash (`\u2014`) and en-dash (`\u2013`) violations verified

---

## Regulatory & Security Checklist
- [ ] Non-clinical boundary strictly preserved (zero diagnostic or prescription logic introduced)
- [ ] 21 CFR Part 11 electronic records and signature integrity maintained
- [ ] No hardcoded credentials, secret keys, or API tokens committed
- [ ] Database invariants and check constraints preserved

