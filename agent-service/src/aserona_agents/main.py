"""Internal Aserona agent service entrypoint."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

_current_dir = Path(__file__).resolve().parent
load_dotenv(_current_dir.parent.parent / ".env")
load_dotenv(_current_dir.parent.parent.parent / ".env")
load_dotenv()

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from aserona_agents.api.routes import router, procurement_router, inventory_router
from aserona_agents.api.demand_routes import demand_router
from aserona_agents.api.redistribution_routes import redistribution_router
from aserona_agents.api.coordinator_routes import coordinator_router
from aserona_agents.api.specialized_agent_routes import specialized_router
from aserona_agents.api.rag_routes import rag_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("aserona_agents")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing Aserona Agentic AI Service (LangGraph)...")
    logger.info("Service bound internally for ASP.NET Core AgentGateway.")
    yield
    logger.info("Shutting down Aserona Agentic AI Service...")


app = FastAPI(
    title="Aserona Agentic AI Service",
    description="Internal LangGraph service for redistribution, inventory, procurement, and demand planning.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

LOCAL_WEB_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# Deployed web origins, e.g. "https://aserona-web.onrender.com". Comma-separated.
# The local origins above stay allowed exactly as before.
DEPLOYED_WEB_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=LOCAL_WEB_ORIGINS + DEPLOYED_WEB_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import time
import uuid
from fastapi import Request

@app.middleware("http")
async def correlation_id_middleware(request: Request, call_next):
    correlation_id = request.headers.get("X-Correlation-ID") or str(uuid.uuid4())
    request.state.correlation_id = correlation_id

    start_time = time.perf_counter()
    response = await call_next(request)
    duration_ms = round((time.perf_counter() - start_time) * 1000, 2)

    response.headers["X-Correlation-ID"] = correlation_id
    response.headers["X-Response-Time-Ms"] = str(duration_ms)
    return response

@app.get("/health/ready", tags=["Health"])
def readiness():
    return {
        "status": "ready",
        "service": "aserona-agent-service",
        "langgraph": "operational",
        "llm_provider": os.getenv("LLM_PROVIDER", "mock"),
    }

@app.get("/", include_in_schema=False)
def root():
    return {
        "service": "aserona-agent-service",
        "status": "running",
        "docs": "/docs",
        "health": "/health",
    }

app.include_router(router)
app.include_router(inventory_router)
app.include_router(procurement_router)
app.include_router(demand_router)
app.include_router(redistribution_router)
app.include_router(coordinator_router)
app.include_router(specialized_router)
app.include_router(rag_router)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("aserona_agents.main:app", host="127.0.0.1", port=8000, reload=False)
