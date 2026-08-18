from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field


class TelemetryMetric(BaseModel):
    name: str = Field(..., description="Telemetry metric key name")
    value: float = Field(..., description="Metric numeric value")
    unit: str = Field("", description="Engineering units")
    subsystem: str = Field(..., description="Source subsystem code")
    status: str = Field("NOMINAL", description="Single metric status")


class TelemetryPacket(BaseModel):
    timestamp: float = Field(..., description="Epoch timestamp of packet generation")
    sequence_id: int = Field(..., description="Monotonically increasing sequence ID")
    spacecraft_mode: str = Field("UNINITIALIZED", description="Spacecraft mode")
    metrics: Dict[str, Any] = Field(default_factory=dict, description="Telemetry metrics dictionary")
    active_alert_ids: List[str] = Field(default_factory=list, description="IDs of active alerts")
