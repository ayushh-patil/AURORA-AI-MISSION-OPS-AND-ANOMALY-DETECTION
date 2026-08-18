from typing import Dict, Any, Optional
from pydantic import BaseModel, Field


class Command(BaseModel):
    command_id: str = Field(..., description="Unique command string identifier e.g. CMD_AOCS_SLEW")
    target_subsystem: str = Field(..., description="Target subsystem code e.g. AOCS, EPS, PAYLOAD")
    parameters: Dict[str, Any] = Field(default_factory=dict, description="Command execution arguments")
    priority: int = Field(1, ge=1, le=5, description="Command execution priority (1=Lowest, 5=Emergency)")


class CommandResult(BaseModel):
    command_id: str = Field(..., description="Command string identifier")
    success: bool = Field(..., description="Execution success flag")
    message: str = Field(..., description="Execution status or error message")
    execution_timestamp: float = Field(..., description="Timestamp when command executed")
    state_change_summary: Optional[Dict[str, Any]] = Field(None, description="Summary of digital twin state mutations")
