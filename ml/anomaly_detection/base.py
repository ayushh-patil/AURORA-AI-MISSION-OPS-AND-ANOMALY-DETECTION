"""
Base class and standard output models for all ASTRA anomaly detectors.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field


PROTOTYPE_LABEL = "SIMULATION / RESEARCH PROTOTYPE — NOT FLIGHT CERTIFIED"


class AnomalyDetectionResult(BaseModel):
    """
    Standard output structure for all ASTRA anomaly detectors.

    Required fields:
      - anomaly_score: float [0.0 - 1.0] (or raw reconstruction error)
      - is_anomaly: bool
      - confidence: float [0.0 - 1.0]
      - affected_parameters: list of metric names contributing to anomaly
      - evidence: dict of evidence metrics (z-scores, MSE, thresholds)
      - timestamp: ISO-8601 or float sim timestamp
    """
    timestamp: float = Field(..., description="Simulation or wall-clock timestamp [s]")
    anomaly_score: float = Field(..., ge=0.0, description="Normalized anomaly score or raw metric")
    is_anomaly: bool = Field(..., description="True if score exceeds detection threshold")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Detector confidence score")
    affected_parameters: List[str] = Field(default_factory=list, description="Features triggering anomaly")
    evidence: Dict[str, Any] = Field(default_factory=dict, description="Numerical diagnostic evidence")
    detector_name: str = Field("BaseDetector", description="Name of detector generating this result")
    disclaimer: str = Field(PROTOTYPE_LABEL, description="Research prototype disclaimer")


class BaseAnomalyDetector(ABC):
    """Abstract base class for all anomaly detection algorithms."""

    def __init__(self, name: str = "BaseAnomalyDetector") -> None:
        self.name = name

    @abstractmethod
    def fit(self, X: Any, y: Optional[Any] = None) -> BaseAnomalyDetector:
        """Fit detector parameters using training data (normal data)."""
        pass

    @abstractmethod
    def detect(self, sample: Dict[str, Any]) -> AnomalyDetectionResult:
        """Evaluate a single sample or feature vector and return AnomalyDetectionResult."""
        pass

    @abstractmethod
    def detect_batch(self, samples: List[Dict[str, Any]]) -> List[AnomalyDetectionResult]:
        """Evaluate a sequence/batch of samples."""
        pass
