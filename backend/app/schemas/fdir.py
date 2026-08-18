from enum import Enum
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class FDIRStatusEnum(str, Enum):
    IDLE = "IDLE"
    ANALYZING = "ANALYZING"
    RECOVERY_PROPOSED = "RECOVERY_PROPOSED"
    PENDING_HUMAN_APPROVAL = "PENDING_HUMAN_APPROVAL"
    EXECUTING = "EXECUTING"
    RECOVERY_VERIFIED = "RECOVERY_VERIFIED"
    FAILED = "FAILED"


class FDIRAction(BaseModel):
    action_id: str = Field(..., description="Unique FDIR recovery action ID")
    anomaly_id: str = Field(..., description="Associated anomaly ID")
    proposed_sequence: List[str] = Field(default_factory=list, description="Sequence of recovery command strings")
    safety_score: float = Field(..., ge=0.0, le=1.0, description="Shadow simulation safety score")
    requires_human_approval: bool = Field(True, description="Whether operator approval is required before execution")
    status: FDIRStatusEnum = Field(FDIRStatusEnum.IDLE, description="Current FDIR lifecycle status")
    timestamp: float = Field(..., description="Action generation timestamp")


class AutonomyDecision(BaseModel):
    decision_id: str = Field(..., description="Unique decision ID")
    trigger_event_id: str = Field(..., description="Triggering anomaly or telemetry event ID")
    fdir_level: str = Field("LEVEL_1", description="FDIR execution tier (LEVEL_0 to LEVEL_3)")
    safety_validation_score: float = Field(..., ge=0.0, le=1.0, description="Safety validation score")
    explanation: str = Field(..., description="XAI human readable explanation text")
    approved: bool = Field(False, description="Whether the decision was executed or approved")
    timestamp: float = Field(..., description="Decision timestamp")
