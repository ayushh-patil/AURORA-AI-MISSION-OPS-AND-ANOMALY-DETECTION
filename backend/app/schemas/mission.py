from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class Event(BaseModel):
    event_id: str = Field(..., description="Unique event identifier")
    timestamp: float = Field(..., description="Epoch timestamp of event occurrence")
    event_type: str = Field(..., description="Type of event e.g. TELEMETRY, FDIR_ACTION, SAFETY_CHECK")
    actor: str = Field(..., description="Source entity e.g. DIGITAL_TWIN, AUTONOMOUS_FDIR, HUMAN_OPERATOR")
    description: str = Field(..., description="Human readable description")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Structured event payload")


class MissionState(BaseModel):
    spacecraft_name: str = Field("ASTRA-SAT-1", description="Satellite mission name")
    met_seconds: float = Field(0.0, description="Mission Elapsed Time in seconds")
    met_formatted: str = Field("T+ 00d 00h 00m 00s", description="Formatted MET string")
    orbit_phase: str = Field("LEO Sun-Synchronous", description="Current orbital regime")
    ground_station_link: str = Field("DISCONNECTED", description="Ground station connectivity status")
    eclipse_state: str = Field("DAYLIGHT", description="Solar illumination phase")
    mode: str = Field("UNINITIALIZED", description="Spacecraft mode")
    active_anomalies_count: int = Field(0, description="Number of currently unresolved anomalies")
