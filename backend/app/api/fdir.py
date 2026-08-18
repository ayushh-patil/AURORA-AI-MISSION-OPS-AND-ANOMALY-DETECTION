from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Dict, Any, Optional

from backend.app.services import state_store
from backend.app.services.fdir.engine import fdir_engine
from backend.app.services.fdir.schemas import AutonomyLevel
from backend.app.services.fdir.actions import ActionRegistry

router = APIRouter()


def _serialize_autonomy(level) -> str:
    return level.value if hasattr(level, "value") else str(level)


class AutonomyLevelRequest(BaseModel):
    level: AutonomyLevel


class ApprovalRequest(BaseModel):
    action_id: str


@router.get("/fdir/status")
async def get_fdir_status():
    """Returns FDIR system status, active autonomy policy, and pending approval queue."""
    telemetry = state_store.get_digital_twin_state_schema().model_dump()
    diag = fdir_engine.evaluate_telemetry(telemetry)

    return {
        "status": "active",
        "autonomy_level": _serialize_autonomy(fdir_engine.autonomy_level),
        "guardrails_active": True,
        "tier": "TIER_1_DETERMINISTIC_RULES",
        "llm_direct_control_permitted": False,
        "pending_approvals": [
            a.model_dump(mode="json") if hasattr(a, "model_dump") else a
            for a in fdir_engine.pending_approval_actions.values()
        ],
        "last_diagnosis": diag["diagnosis"].model_dump(mode="json")
            if hasattr(diag.get("diagnosis"), "model_dump")
            else diag.get("diagnosis"),
    }


@router.get("/fdir/actions")
async def list_fdir_actions():
    """Returns catalog of all predefined safety-validated recovery actions."""
    return {
        "actions": [a.model_dump() for a in ActionRegistry.ACTION_REGISTRY.values()]
    }


@router.post("/fdir/evaluate")
async def evaluate_fdir():
    """Trigger real-time FDIR evaluation pipeline against Digital Twin telemetry."""
    telemetry = state_store.get_digital_twin_state_schema().model_dump()
    result = fdir_engine.evaluate_telemetry(telemetry, state_store=state_store)
    return result


@router.post("/fdir/autonomy")
async def set_autonomy_level(req: AutonomyLevelRequest):
    """Set active FDIR Autonomy Governance Policy (ADVISORY, CONDITIONAL, EMERGENCY)."""
    new_level = fdir_engine.set_autonomy_level(req.level)
    return {"status": "updated", "autonomy_level": new_level}


@router.post("/fdir/approve")
async def approve_recovery_action(req: ApprovalRequest):
    """Manually approve and execute a pending FDIR recovery action."""
    success, summary, verif_res = fdir_engine.approve_and_execute(req.action_id, state_store)
    if not success:
        raise HTTPException(status_code=400, detail=summary.get("message", "Execution or verification failed"))

    return {
        "status": "executed",
        "summary": summary,
        "verification": verif_res.model_dump() if verif_res else None,
    }
