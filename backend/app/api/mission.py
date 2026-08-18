from fastapi import APIRouter
from backend.app.schemas import MissionState
from backend.app.services import state_store

router = APIRouter()


@router.get("/mission", response_model=MissionState)
async def get_mission_state():
    """Returns mission elapsed time, orbital regime, and ground station link status."""
    return state_store.get_mission_state()
