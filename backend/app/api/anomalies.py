from typing import List
from fastapi import APIRouter, Query
from backend.app.schemas import Anomaly
from backend.app.services import state_store

router = APIRouter()


@router.get("/anomalies", response_model=List[Anomaly])
async def get_anomalies(include_resolved: bool = Query(True, description="Include resolved anomalies in list")):
    """Returns active and historical ML and threshold anomaly flags."""
    return state_store.get_anomalies(include_resolved=include_resolved)
