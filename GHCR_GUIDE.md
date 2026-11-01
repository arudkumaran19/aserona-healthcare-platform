# ASERONA GitHub Container Registry (GHCR) Guide

This guide details how to authenticate, manage, pull, and deploy container images from the GitHub Container Registry (`ghcr.io`) for the **Aserona Healthcare Platform**.

---

## 1. Registry Architecture & Image Naming Taxonomy

All Aserona production containers are published to GitHub Container Registry under the authoritative organization or user namespace:

```
Registry: ghcr.io
Namespace: arudkumaran19 (or repository owner)
```

### Container Images Breakdown
| Service | GHCR Image Reference | Base Image / Runtime | Exposed Port |
|:---|:---|:---|:---:|
| **Authoritative Backend** | `ghcr.io/arudkumaran19/aserona-backend` | `mcr.microsoft.com/dotnet/aspnet:8.0` | `5050` |
| **Agentic AI Service** | `ghcr.io/arudkumaran19/aserona-agent-service` | `python:3.11-slim` | `8000` |
| **Web Operational Portal** | `ghcr.io/arudkumaran19/aserona-web` | `nginx:alpine` (multi-stage Vite build) | `80`, `443` |
| **Database Engine** | Upstream: `postgres:17-alpine` | Official PostgreSQL Image | `5432` |

> [!NOTE]
> Database containers utilize the official `postgres:17-alpine` upstream image and are not republished to GHCR, preserving upstream CVE patch streams and security compliance.

---

## 2. GitHub Authentication & Token Configuration

### 2.1 Authenticating from the Docker Command Line

To pull private packages or publish manually from developer machines:

1. Create a GitHub Personal Access Token (classic) at:  
   `https://github.com/settings/tokens/new`
2. Select scopes:
   - `read:packages` (to download container images)
   - `write:packages` (to upload container images, if manual push required)
   - `repo` (for private repository access)
3. Export the token in your local terminal:
   ```bash
   export CR_PAT="ghp_YourGeneratedTokenHere"
   ```
4. Authenticate Docker with GHCR:
   ```bash
   echo $CR_PAT | docker login ghcr.io -u arudkumaran19 --password-stdin
   ```

### 2.2 GitHub Actions Permissions (Automated CI/CD)

The GitHub Actions workflow uses the built-in `${{ secrets.GITHUB_TOKEN }}`. For the workflow to publish images without error, ensure your repository settings allow package writes:

1. Navigate to: **Settings** -> **Actions** -> **General** -> **Workflow permissions**.
2. Select **Read and write permissions**.
3. Check the box **Allow GitHub Actions to create and approve pull requests** (if enabled).
4. Click **Save**.

### 2.3 Package Visibility Settings (Public vs Private)

When images are first pushed, they may default to private:
1. Navigate to: `https://github.com/arudkumaran19?tab=packages`.
2. Click on each package (`aserona-backend`, `aserona-agent-service`, `aserona-web`).
3. Click **Package settings** -> **Change package visibility**.
4. Set to **Public** for frictionless deployment without server authentication, or leave **Private** and configure server credentials.

---

## 3. Pulling and Running Individual Images

### Pull Latest or Tagged Images
```bash
# Pull by release tag
docker pull ghcr.io/arudkumaran19/aserona-backend:v1.0.0
docker pull ghcr.io/arudkumaran19/aserona-agent-service:v1.0.0
docker pull ghcr.io/arudkumaran19/aserona-web:v1.0.0

# Pull latest build
docker pull ghcr.io/arudkumaran19/aserona-backend:latest
docker pull ghcr.io/arudkumaran19/aserona-agent-service:latest
docker pull ghcr.io/arudkumaran19/aserona-web:latest
```

---

## 4. Production Deployment with `compose.ghcr.yaml`

Aserona provides a dedicated distribution Compose manifest ([compose.ghcr.yaml](compose.ghcr.yaml)) configured for zero-compiler target server deployment.

### Step 4.1: Prepare Production Environment File
Create a production `.env` file on your target server:
```ini
# Container Registry & Release Tag
IMAGE_OWNER=arudkumaran19
IMAGE_TAG=v1.0.0

# Database Configuration
POSTGRES_DB=aserona_prod
POSTGRES_USER=aserona_admin
POSTGRES_PASSWORD=YourStrongRandomProductionPassword123!

# Security & Tokens
AGENT_SERVICE_TOKEN=YourProductionSharedMutualAgentServiceToken2026
JWT_SIGNING_KEY=YourProductionCryptographicallySecureKeyMinimum32BytesBase64==
JWT_ISSUER=Aserona.Api
JWT_AUDIENCE=Aserona.Client

# LLM Providers
GEMINI_API_KEY=YourGoogleGeminiApiKeyHere
GEMINI_MODEL=gemini-2.5-flash

# GIS Telemetry
OPENROUTESERVICE_API_KEY=YourOpenRouteServiceApiKeyHere
```

### Step 4.2: Pull and Start Services
```bash
# 1. Pull the published images
docker compose -f compose.ghcr.yaml pull

# 2. Start all services in the background
docker compose -f compose.ghcr.yaml up -d

# 3. Verify healthcheck status
docker compose -f compose.ghcr.yaml ps
```

---

## 5. Troubleshooting Common GHCR Issues

| Error Message | Root Cause | Resolution |
|:---|:---|:---|
| `Error response from daemon: unauthorized` | Missing or expired GHCR credentials | Run `echo $CR_PAT \| docker login ghcr.io -u <USER> --password-stdin` with a token having `read:packages`. |
| `denied: installation not allowed to Create organization package` | Workflow lacking package write permissions | Go to Repository Settings -> Actions -> General -> Workflow Permissions -> Set to "Read and write permissions". |
| `manifest unknown: manifest unknown` | Requested tag does not exist | Verify available tags at `https://github.com/arudkumaran19?tab=packages` or pull `:latest`. |
| `connection refused on port 5050` | Backend healthcheck still initializing | Wait 10 to 15 seconds for EF Core migrations to apply; check logs via `docker compose -f compose.ghcr.yaml logs -f backend`. |

