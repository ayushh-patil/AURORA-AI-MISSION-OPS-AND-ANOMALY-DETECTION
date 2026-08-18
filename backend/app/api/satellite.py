from fastapi import APIRouter
from backend.app.schemas import SatelliteState
from backend.app.services import state_store

router = APIRouter()


@router.get("/satellite")
async def get_satellite_overview():
    """Returns high-level satellite metadata and subsystem counts."""
    return state_store.get_satellite()


@router.get("/satellite/state", response_model=SatelliteState)
async def get_satellite_state():
    """Returns complete spacecraft digital twin state including AOCS quaternions and subsystem states."""
    return state_store.get_satellite_state()
