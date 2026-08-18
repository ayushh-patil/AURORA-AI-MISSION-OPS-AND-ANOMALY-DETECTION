"""
ASTRA Explainability REST API Router.

Provides human-readable explainability logs grounded in Digital Twin state,
ensuring alignment with active telemetry.
"""
from fastapi import APIRouter
from typing import Dict, Any, List

from backend.app.services import state_store
from backend.app.services.explainability_service import ExplainabilityService

router = APIRouter()

@router.get("/explainability/decisions")
async def get_decisions_timeline():
    """
    Returns complete chronological log of recorded autonomy decisions
    grounded in latest Digital Twin telemetry.
    """
    telem = state_store.get_latest_telemetry()
    metrics = telem.metrics if telem else None
    timeline = ExplainabilityService.get_timeline(metrics)
    return {
        "timeline": timeline,
        "count": len(timeline),
    }
