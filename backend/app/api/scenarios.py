"""Scenario Management and Fault Injection API endpoints."""
from fastapi import APIRouter, Body, Query
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from backend.app.services import state_store
from simulation.scenarios.registry import get_scenario_metadata_list

router = APIRouter()

class FaultInjectionPayload(BaseModel):
    subsystem: str = Field(..., description="Target subsystem code (EPS, TCS, AOCS, COMM, PROPULSION, PAYLOAD, OBC)")
    component: str = Field(..., description="Target component ID")
    fault_type: str = Field(..., description="Fault type descriptor")
    severity: str = Field("HIGH", description="Fault severity (LOW, MEDIUM, HIGH, CRITICAL)")
    start_time_s: float = Field(0.0, description="Simulation time threshold for fault activation [s]")

@router.get("/scenarios", response_model=List[Dict[str, Any]])
async def list_scenarios():
    """Returns metadata specifications for all 8 predefined simulation lab scenarios."""
    return get_scenario_metadata_list()

@router.get("/scenarios/current")
async def get_current_scenario():
    """Returns currently active scenario in Digital Twin."""
    return state_store.get_current_scenario()

@router.post("/scenarios/select")
async def select_scenario(
    scenario_id: str = Query(..., description="Scenario ID to load (e.g. REACTION_WHEEL_FAILURE)")
):
    """Resets the Digital Twin and loads the specified scenario into the physics loop."""
    return state_store.select_scenario(scenario_id)

@router.post("/faults/inject")
async def inject_fault(payload: FaultInjectionPayload):
    """
    Injects an interactive operator fault into the Digital Twin physics engine.

    The fault alters physics simulation, generating real telemetry changes,
    triggering AI anomaly flags, and FDIR recovery actions.
    """
    return state_store.inject_fault(
        subsystem=payload.subsystem,
        component=payload.component,
        fault_type=payload.fault_type,
        severity=payload.severity,
        start_time_s=payload.start_time_s,
    )

@router.post("/faults/clear")
async def clear_faults():
    """Clears active fault injections and restores nominal operations."""
    return state_store.clear_faults()
