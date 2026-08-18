from typing import Optional
from fastapi import APIRouter
from backend.app.schemas import TelemetryPacket
from backend.app.services import state_store

router = APIRouter()


@router.get("/telemetry/latest", response_model=Optional[TelemetryPacket])
async def get_latest_telemetry():
    """Returns the latest downlinked telemetry packet from the Digital Twin simulation.
    
    Returns None/null if simulation has not been started yet.
    """
    return state_store.get_latest_telemetry()
