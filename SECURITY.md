# Security Policy for Aserona

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

---

## Reporting a Vulnerability

The Aserona platform maintains rigorous security standards for healthcare supply data, clinical logistics coordination, and operational platforms.

If you believe you have discovered a vulnerability, security flaw, or exposed credential:

1. **Do not disclose the vulnerability publicly** via GitHub Issues, public pull requests, or social channels.
2. Email the maintainer directly at `arudkumaran19@gmail.com` with:
   - Description of the vulnerability and its potential impact
   - Step-by-step reproduction instructions or proof-of-concept
   - Affected components (`backend`, `web`, `agent-service`, `mobile`, `infra`)
3. You will receive an initial response acknowledging the report within 48 hours.
4. Once verified, a security patch will be prepared and deployed before public disclosure.

---

## Secrets Management & Hygiene

- **API Keys & Model Credentials**: Never check cloud LLM API keys (e.g., Google Gemini, OpenAI) into source repositories.
- **JWT Signing Keys**: Use cryptographically random 256-bit keys stored in environment variables or cloud secret managers.
- **Dependency Auditing**: Transitive dependencies must be routinely audited for known CVEs.
