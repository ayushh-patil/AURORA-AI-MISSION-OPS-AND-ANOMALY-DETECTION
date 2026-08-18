from enum import Enum
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class SubsystemStatus(str, Enum):
    NOMINAL = "NOMINAL"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"
    ISOLATED = "ISOLATED"
    INACTIVE = "INACTIVE"


class SpacecraftMode(str, Enum):
    UNINITIALIZED   = "UNINITIALIZED"
    INITIALIZING    = "INITIALIZING"
    NORMAL          = "NORMAL"
    PAYLOAD         = "PAYLOAD"
    MANEUVER        = "MANEUVER"
    CONTINGENCY     = "CONTINGENCY"
    SAFE            = "SAFE"
    RECOVERY        = "RECOVERY"
    DECOMMISSIONING = "DECOMMISSIONING"
    # Legacy aliases kept for backward compatibility
    SUN_POINTING    = "SUN_POINTING"
    SAFE_MODE       = "SAFE_MODE"


class SubsystemState(BaseModel):
    name: str = Field(..., description="Subsystem full name")
    code: str = Field(..., description="Short subsystem identifier code e.g. AOCS, EPS")
    health_pct: float = Field(100.0, ge=0.0, le=100.0, description="Subsystem health index 0-100%")
    status: SubsystemStatus = Field(SubsystemStatus.NOMINAL, description="Subsystem operational state")
    metrics: Dict[str, Any] = Field(default_factory=dict, description="Subsystem specific key telemetry parameters")


class SatelliteState(BaseModel):
    satellite_id: str = Field("ASTRA-SAT-1", description="Satellite identifier")
    initialized: bool = Field(False, description="Whether digital twin simulation state is initialized")
    mode: SpacecraftMode = Field(SpacecraftMode.UNINITIALIZED, description="Current spacecraft operating mode")
    overall_health_pct: float = Field(0.0, ge=0.0, le=100.0, description="Aggregated spacecraft health percentage")
    attitude_quaternion: List[float] = Field(default_factory=lambda: [1.0, 0.0, 0.0, 0.0], description="Attitude quaternion [q0, q1, q2, q3]")
    angular_velocity: List[float] = Field(default_factory=lambda: [0.0, 0.0, 0.0], description="Angular velocity vector rad/s")
    altitude_km: Optional[float] = Field(None, description="Current orbit altitude in km")
    battery_soc_pct: Optional[float] = Field(None, description="Battery State-of-Charge percentage")
    subsystems: Dict[str, SubsystemState] = Field(default_factory=dict, description="Map of subsystem states")
    last_updated: float = Field(0.0, description="Timestamp of last state update")
