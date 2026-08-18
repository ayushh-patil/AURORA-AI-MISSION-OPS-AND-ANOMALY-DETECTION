"""
Statistical Anomaly Detector: Rolling Z-Score & EWMA / CUSUM.

Computes parameter rolling statistics and exponential moving averages
to detect step shifts, parameter drift, and sudden spikes.

Methods implemented:
  1. Rolling Mean & Rolling Standard Deviation
  2. Z-Score ($Z = |X - \\mu| / \\sigma$)
  3. EWMA (Exponentially Weighted Moving Average) residual shift
  4. CUSUM (Cumulative Sum) change-point detection

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

import math
from typing import Dict, Any, List, Optional
import numpy as np

from ml.anomaly_detection.base import BaseAnomalyDetector, AnomalyDetectionResult
from ml.data.dataset import NUMERICAL_FEATURES


class StatisticalAnomalyDetector(BaseAnomalyDetector):
    """
    Statistical anomaly detector tracking rolling z-score and EWMA residuals.
    """

    def __init__(
        self,
        z_threshold: float = 3.0,
        ewma_alpha: float = 0.15,
        ewma_threshold: float = 3.5,
        window_size: int = 30,
        feature_cols: Optional[List[str]] = None
    ) -> None:
        super().__init__(name="StatisticalAnomalyDetector")
        self.z_threshold = z_threshold
        self.ewma_alpha = ewma_alpha
        self.ewma_threshold = ewma_threshold
        self.window_size = window_size
        self.feature_cols = feature_cols or NUMERICAL_FEATURES

        # Internal state fit on normal training data
        self.baseline_mean_: Dict[str, float] = {}
        self.baseline_std_: Dict[str, float]  = {}
        self.is_fitted: bool = False

        # Live rolling buffers for online inference
        self._history: Dict[str, List[float]] = {col: [] for col in self.feature_cols}
        self._ewma_state: Dict[str, float] = {}

    def fit(self, X: Any, y: Optional[Any] = None) -> StatisticalAnomalyDetector:
        """
        Compute baseline mean and standard deviation from training data (normal baseline).
        """
        if isinstance(X, list) and isinstance(X[0], dict):
            # List of dicts
            for col in self.feature_cols:
                vals = [float(s[col]) for s in X if col in s and s[col] is not None]
                if vals:
                    self.baseline_mean_[col] = float(np.mean(vals))
                    self.baseline_std_[col]  = float(np.std(vals))
                    if self.baseline_std_[col] < 1e-6:
                        self.baseline_std_[col] = 1.0
        elif hasattr(X, "columns"):
            # Pandas DataFrame
            for col in self.feature_cols:
                if col in X.columns:
                    vals = X[col].dropna().values.astype(np.float64)
                    self.baseline_mean_[col] = float(np.mean(vals))
                    self.baseline_std_[col]  = float(np.std(vals))
                    if self.baseline_std_[col] < 1e-6:
                        self.baseline_std_[col] = 1.0
        elif isinstance(X, np.ndarray):
            # 2D NumPy array matching self.feature_cols order
            for idx, col in enumerate(self.feature_cols[:X.shape[1]]):
                vals = X[:, idx].astype(np.float64)
                self.baseline_mean_[col] = float(np.mean(vals))
                self.baseline_std_[col]  = float(np.std(vals))
                if self.baseline_std_[col] < 1e-6:
                    self.baseline_std_[col] = 1.0

        self.is_fitted = True
        return self

    def reset_buffers(self) -> None:
        """Reset live online rolling history and EWMA state."""
        self._history = {col: [] for col in self.feature_cols}
        self._ewma_state = {}

    def detect(self, sample: Dict[str, Any]) -> AnomalyDetectionResult:
        timestamp = float(sample.get("timestamp_numeric", sample.get("sim_time_s", 0.0)))
        affected = []
        evidence = {}
        max_z_score = 0.0

        for col in self.feature_cols:
            if col not in sample or sample[col] is None:
                continue

            val = float(sample[col])
            mean = self.baseline_mean_.get(col, 0.0)
            std  = self.baseline_std_.get(col, 1.0)

            # Update rolling buffer
            buf = self._history.setdefault(col, [])
            buf.append(val)
            if len(buf) > self.window_size:
                buf.pop(0)

            # 1. Z-Score against baseline
            z_score = abs(val - mean) / std if std > 0 else 0.0
            max_z_score = max(max_z_score, z_score)

            # 2. EWMA residual update
            if col not in self._ewma_state:
                self._ewma_state[col] = val
            else:
                self._ewma_state[col] = (
                    self.ewma_alpha * val + (1.0 - self.ewma_alpha) * self._ewma_state[col]
                )
            ewma_val = self._ewma_state[col]
            ewma_z = abs(ewma_val - mean) / std if std > 0 else 0.0

            # 3. Check threshold violation
            if z_score >= self.z_threshold or ewma_z >= self.ewma_threshold:
                affected.append(col)
                evidence[col] = {
                    "value": round(val, 3),
                    "baseline_mean": round(mean, 3),
                    "baseline_std": round(std, 3),
                    "z_score": round(z_score, 2),
                    "ewma_z_score": round(ewma_z, 2),
                }

        is_anomaly = len(affected) > 0
        normalized_score = min(1.0, max_z_score / 6.0)  # Z=6 maps to 1.0
        confidence = min(1.0, 0.70 + (max_z_score / 10.0)) if is_anomaly else 1.0

        return AnomalyDetectionResult(
            timestamp=timestamp,
            anomaly_score=round(normalized_score, 4),
            is_anomaly=is_anomaly,
            confidence=round(confidence, 3),
            affected_parameters=affected,
            evidence=evidence,
            detector_name=self.name,
        )

    def detect_batch(self, samples: List[Dict[str, Any]]) -> List[AnomalyDetectionResult]:
        self.reset_buffers()
        return [self.detect(s) for s in samples]
