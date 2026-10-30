# Aserona Platform: Staging Configuration Guide

## 1. Environment Variable Reference

The staging environment configuration requires explicit environment variables supplied via secure CI/CD secrets or a `.env.staging` file (never committed to Git).

| Variable | Required | Description | Sample Staging Value |
| :--- | :---: | :--- | :--- |
| `STAGING_POSTGRES_DB` | Yes | Database name | `aserona_staging` |
| `STAGING_POSTGRES_USER` | Yes | Database user | `aserona_staging_user` |
| `STAGING_POSTGRES_PASSWORD` | Yes | High-entropy password | `[Managed Secret - 32+ chars]` |
| `STAGING_AGENT_SERVICE_TOKEN` | Yes | Internal service-to-service token | `[Managed Secret - 32+ chars]` |
| `STAGING_JWT_SIGNING_KEY` | Yes | 64-byte symmetric HMAC key | `[Managed Secret - 64+ bytes]` |
| `JWT_ISSUER` | No | JWT Issuer claim | `Aserona.Api` |
| `JWT_AUDIENCE` | No | JWT Audience claim | `Aserona.Client` |
| `GEMINI_API_KEY` | Optional | Gemini model provider key | `[Cloud Secret]` |
| `GEMINI_MODEL` | No | Model version | `gemini-2.5-flash` |
| `OPENROUTESERVICE_API_KEY` | Optional | OpenRouteService API key | `[Cloud Secret]` |

---

## 2. Launching Staging via Docker Compose

```bash
# 1. Validate configuration without starting
docker compose -f compose.staging.yaml config

# 2. Build and launch services in detached mode
docker compose -f compose.staging.yaml up -d --build

# 3. Verify health probes
curl -f http://localhost:5055/health
curl -f http://localhost:5055/health/ready
curl -f http://localhost:5174/

# 4. Inspect container logs with correlation ID filtering
docker compose -f compose.staging.yaml logs -f backend
```

---

## 3. Teardown & Reset Procedure

```bash
# Graceful stop
docker compose -f compose.staging.yaml down

# Complete teardown including volume reset (staging sandbox only)
docker compose -f compose.staging.yaml down -v
```

