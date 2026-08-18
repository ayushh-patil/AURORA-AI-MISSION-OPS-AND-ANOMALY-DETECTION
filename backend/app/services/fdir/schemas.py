"""
FDIR Pydantic Schemas & Data Contracts.

Defines the structure for:
  - Autonomy levels: ADVISORY, CONDITIONAL, EMERGENCY
  - Fault diagnosis results: FDIRDiagnosis
  - Recovery action definitions: FDIRActionDef
  - Recovery verification results: RecoveryVerificationResult
"""
from __future__ import annotations

from enum import Enum
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


class AutonomyLevel(str, Enum):
    ADVISORY    = "ADVISORY"     # Recommends action; requires explicit human operator approval
    CONDITIONAL = "CONDITIONAL"  # Executes predefined safe actions automatically
    EMERGENCY   = "EMERGENCY"    # Executes protective actions immediately to save spacecraft


class FaultSeverity(str, Enum):
    LOW      = "LOW"
    MEDIUM   = "MEDIUM"
    HIGH     = "HIGH"
    CRITICAL = "CRITICAL"


class RiskLevel(str, Enum):
    LOW      = "LOW"
    MEDIUM   = "MEDIUM"
    HIGH     = "HIGH"
    CRITICAL = "CRITICAL"


class FDIRDiagnosis(BaseModel):
    """
    Complete output of the Fault Detection, Isolation, and Diagnosis pipeline.
    """
    fault_detected: bool = Field(..., description="True if an active fault is detected")
    affected_subsystem: str = Field("NOMINAL", description="Target subsystem e.g. AOCS, EPS, TCS")
    affected_component: str = Field("NONE", description="Target hardware component e.g. RW_3, BATTERY, GYRO_1")
    probable_cause: str = Field("Nominal operation", description="Root cause diagnosis explanation")
    severity: FaultSeverity = Field(FaultSeverity.LOW, description="Severity grade")
    confidence: float = Field(1.0, ge=0.0, le=1.0, description="Diagnostic confidence score [0-1]")
    isolatable: bool = Field(True, description="True if component can be isolated from bus/system")
    recoverable: bool = Field(True, description="True if spacecraft can recover to nominal or safe mode")
    evidence: Dict[str, Any] = Field(default_factory=dict, description="Numerical evidence metrics")
    timestamp: float = Field(..., description="Simulation timestamp when diagnosis occurred")


class FDIRActionDef(BaseModel):
    """
    Definition and safety metadata for an FDIR recovery action.
    """
    action_id: str = Field(..., description="Unique action string ID e.g. ISOLATE_RW_02")
    reason: str = Field(..., description="Justification for this recovery action")
    required_conditions: List[str] = Field(default_factory=list, description="Preconditions required before execution")
    risk_level: RiskLevel = Field(..., description="Action execution risk score")
    expected_result: Dict[str, Any] = Field(..., description="Expected physical telemetry changes after execution")
    approval_required: bool = Field(..., description="If True, requires human approval unless in EMERGENCY mode")
    command_payload: Dict[str, Any] = Field(..., description="Underlying Digital Twin command dict")


class RecoveryVerificationResult(BaseModel):
    """
    Result of empirical recovery verification against Digital Twin state.
    """
    action_id: str = Field(..., description="Executed action ID")
    verified: bool = Field(..., description="True if telemetry verified successful recovery")
    target_met: bool = Field(..., description="True if physical criteria were satisfied")
    message: str = Field(..., description="Verification result summary")
    delta_evidence: Dict[str, Any] = Field(default_factory=dict, description="Empirical before/after telemetry delta")
    timestamp: float = Field(..., description="Verification completion timestamp")
