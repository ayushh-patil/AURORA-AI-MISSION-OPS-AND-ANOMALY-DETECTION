"""
ASTRA Simulation Engine — Physics-informed spacecraft digital twin.

The simulation package is the single source of truth for all ASTRA-01
spacecraft state. It exposes a clean DigitalTwinState snapshot that the
FastAPI backend serialises for REST and WebSocket consumers.
"""
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.state.digital_twin_state import DigitalTwinState

__all__ = ["ASTRA01DigitalTwin", "DigitalTwinState"]
