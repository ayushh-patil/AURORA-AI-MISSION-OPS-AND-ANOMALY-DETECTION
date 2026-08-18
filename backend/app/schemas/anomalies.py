from enum import Enum
from typing import Dict, Any, Optional, List
from pydantic import BaseModel, Field


class AnomalySeverity(str, Enum):
    INFO = "INFO"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"


class Anomaly(BaseModel):
    id: str = Field(..., description="Unique anomaly ID e.g. ALT-AOCS-402")
    code: str = Field(..., description="Anomaly classification code")
    subsystem: str = Field(..., description="Affected subsystem name")
    severity: AnomalySeverity = Field(AnomalySeverity.WARNING, description="Anomaly severity level")
    title: str = Field(..., description="Short title of anomaly")
    description: str = Field(..., description="Detailed narrative description")
    timestamp: float = Field(..., description="Timestamp anomaly was flagged")
    shap_top_feature: Optional[str] = Field(None, description="Primary SHAP root-cause feature attribution")
    resolved: bool = Field(False, description="Resolution status")


class FaultDiagnosis(BaseModel):
    diagnosis_id: str = Field(..., description="Unique diagnosis identifier")
    anomaly_id: str = Field(..., description="Associated anomaly ID")
    confidence_score: float = Field(..., ge=0.0, le=1.0, description="ML diagnosis confidence score 0.0-1.0")
    diagnosed_root_cause: str = Field(..., description="Diagnosed root cause explanation")
    autoencoder_mse: float = Field(..., description="Autoencoder reconstruction error MSE")
    shap_attributions: Dict[str, float] = Field(default_factory=dict, description="SHAP feature contribution scores")
    timestamp: float = Field(..., description="Diagnosis computation timestamp")
