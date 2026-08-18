"""
Simulation control API endpoints.

These endpoints control the Digital Twin simulation lifecycle:
  - GET  /simulation/status  → SimulationState (clock, running flag)
  - POST /simulation/start   → Start/unpause simulation
  - POST /simulation/reset   → Reset Digital Twin to initial conditions
  - POST /simulation/advance → Fast-forward by N seconds
  - GET  /simulation/state   → Full DigitalTwinState snapshot
"""
from fastapi import APIRouter, Query, Body
from backend.app.schemas import SimulationState, DigitalTwinStateSchema
from backend.app.services import state_store

router = APIRouter()


@router.get("/simulation/status", response_model=SimulationState)
async def get_simulation_status():
    """Returns current status of the physics simulation engine."""
    return state_store.get_simulation_status()


@router.post("/simulation/start", response_model=SimulationState)
async def start_simulation(
    speed_multiplier: float = Query(1.0, ge=0.0, le=100.0,
                                    description="Real-time speed multiplier (0 = pause)")
):
    """Starts, unpauses, or pauses the physics-informed Digital Twin simulation tick loop."""
    return state_store.start_simulation(speed_multiplier=speed_multiplier)


@router.post("/simulation/reset", response_model=SimulationState)
async def reset_simulation():
    """
    Reset the Digital Twin to initial conditions.

    All subsystem states return to nominal initial values.
    Simulation time resets to t=0.
    """
    return state_store.reset_simulation()


@router.post("/simulation/advance", response_model=DigitalTwinStateSchema)
async def advance_simulation(
    seconds: float = Query(
        60.0, ge=0.1, le=86400.0,
        description="Number of simulation seconds to fast-forward"
    )
):
    """
    Advance simulation time by the given number of seconds (synchronous fast-forward).

    All physics runs deterministically — same inputs produce same outputs.
    Returns the final DigitalTwinState after the advance.
    """
    return state_store.advance_simulation(seconds=seconds)


@router.get("/simulation/state", response_model=DigitalTwinStateSchema)
async def get_simulation_state():
    """
    Get the current full DigitalTwinState snapshot.

    This is the single source of truth for all spacecraft physical state.
    """
    return state_store.get_digital_twin_state_schema()


@router.post("/simulation/tick", response_model=DigitalTwinStateSchema)
async def tick_simulation():
    """
    Advance simulation by exactly one physics tick.

    Useful for step-debugging the simulation from an API client.
    """
    return state_store.tick_simulation()
