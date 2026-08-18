from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.api import api_router
from backend.app.websocket import ws_router
from backend.app.services.telemetry_broadcaster import broadcaster


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize twin and start simulation + telemetry broadcaster
    from backend.app.services import state_store
    if not state_store.twin.initialized:
        state_store.twin.initialize()
    state_store.start_simulation(speed_multiplier=1.0)
    broadcaster.start()
    yield
    # Shutdown: stop broadcaster
    broadcaster.stop()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include REST API endpoints (mounted under /api)
app.include_router(api_router, prefix="/api")

# Include WebSocket endpoints (/ws/mission and /api/ws/telemetry)
app.include_router(ws_router)


@app.get("/health")
async def health_alias():
    return {"status": "healthy", "system": settings.PROJECT_NAME, "version": settings.VERSION}


@app.get(f"{settings.API_V1_STR}/status")
async def api_v1_status():
    return {"status": "online", "phase": "Phase 2 - Backend Foundation", "digital_twin_connected": True}


@app.get("/")
async def root():
    return {
        "system": settings.PROJECT_NAME,
        "status": "online",
        "docs": "/docs",
        "health": "/api/health"
    }
