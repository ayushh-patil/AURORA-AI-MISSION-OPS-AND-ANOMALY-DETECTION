"""
ML Evaluation Metrics Module.

Calculates:
  - Precision: TP / (TP + FP)
  - Recall: TP / (TP + FN)
  - F1 Score: 2 * (Precision * Recall) / (Precision + Recall)
  - False Positive Rate (FPR): FP / (FP + TN)
  - Detection Latency: Simulation time elapsed between fault onset and first detection

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import List, Dict, Any
import numpy as np
from pydantic import BaseModel, Field

from ml.anomaly_detection.base import AnomalyDetectionResult, PROTOTYPE_LABEL


class ModelEvaluationMetrics(BaseModel):
    """Container for model evaluation metrics."""
    detector_name: str
    total_samples: int
    precision: float = Field(..., ge=0.0, le=1.0)
    recall: float = Field(..., ge=0.0, le=1.0)
    f1_score: float = Field(..., ge=0.0, le=1.0)
    false_positive_rate: float = Field(..., ge=0.0, le=1.0)
    detection_latency_steps: float = Field(..., ge=0.0)
    true_positives: int
    false_positives: int
    true_negatives: int
    false_negatives: int
    disclaimer: str = Field(PROTOTYPE_LABEL)


def compute_evaluation_metrics(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    timestamps: Optional[np.ndarray] = None,
    fault_onset_idx: Optional[int] = None,
    detector_name: str = "AnomalyDetector"
) -> ModelEvaluationMetrics:
    """
    Compute binary classification & anomaly detection metrics.

    Args:
        y_true: Binary ground-truth labels (1 = anomaly, 0 = normal).
        y_pred: Binary predicted labels (1 = anomaly, 0 = normal).
        timestamps: Optional array of timestamps [s].
        fault_onset_idx: Optional index where ground-truth fault starts.
        detector_name: Name of detector evaluated.

    Returns:
        ModelEvaluationMetrics instance.
    """
    y_true = np.asarray(y_true, dtype=int)
    y_pred = np.asarray(y_pred, dtype=int)
    n = len(y_true)

    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall    = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1        = (2.0 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    fpr       = fp / (fp + tn) if (fp + tn) > 0 else 0.0

    # Detection Latency Calculation
    latency_steps = 0.0
    if fault_onset_idx is not None and fault_onset_idx < n:
        # Find first positive detection at or after fault onset
        post_fault_preds = y_pred[fault_onset_idx:]
        first_det = np.argmax(post_fault_preds == 1)
        if post_fault_preds[first_det] == 1:
            latency_steps = float(first_det)
        else:
            latency_steps = float(len(post_fault_preds))  # Missed entirely

    return ModelEvaluationMetrics(
        detector_name=detector_name,
        total_samples=n,
        precision=round(float(precision), 4),
        recall=round(float(recall), 4),
        f1_score=round(float(f1), 4),
        false_positive_rate=round(float(fpr), 4),
        detection_latency_steps=round(latency_steps, 2),
        true_positives=tp,
        false_positives=fp,
        true_negatives=tn,
        false_negatives=fn,
    )
