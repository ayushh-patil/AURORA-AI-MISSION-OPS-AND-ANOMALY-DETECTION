"""
Isolation Forest Anomaly Detector.

Scikit-Learn IsolationForest model trained on scaled telemetry feature vectors.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Dict, Any, List, Optional
import numpy as np
from sklearn.ensemble import IsolationForest

from ml.anomaly_detection.base import BaseAnomalyDetector, AnomalyDetectionResult
from ml.data.dataset import NUMERICAL_FEATURES
from ml.preprocessing.scaler import TelemetryScaler


class IsolationForestAnomalyDetector(BaseAnomalyDetector):
    """
    Unsupervised Isolation Forest anomaly detector.
    """

    def __init__(
        self,
        contamination: float = 0.05,
        n_estimators: int = 100,
        random_state: int = 42,
        feature_cols: Optional[List[str]] = None
    ) -> None:
        super().__init__(name="IsolationForestAnomalyDetector")
        self.contamination = contamination
        self.n_estimators  = n_estimators
        self.random_state  = random_state
        self.feature_cols  = feature_cols or NUMERICAL_FEATURES

        self.model = IsolationForest(
            contamination=self.contamination,
            n_estimators=self.n_estimators,
            random_state=self.random_state
        )
        self.scaler = TelemetryScaler()
        self.is_fitted: bool = False

    def fit(self, X: Any, y: Optional[Any] = None) -> IsolationForestAnomalyDetector:
        """
        Fit IsolationForest model on normal telemetry training dataset X.
        """
        if isinstance(X, list) and isinstance(X[0], dict):
            X_mat = np.array([
                [float(s.get(col, 0.0)) for col in self.feature_cols]
                for s in X
            ], dtype=np.float32)
        elif hasattr(X, "columns"):
            X_mat = X[self.feature_cols].fillna(0.0).values.astype(np.float32)
        elif isinstance(X, np.ndarray):
            X_mat = X.astype(np.float32)
        else:
            raise TypeError("Unsupported data type for IsolationForest fit")

        # Scale features
        X_scaled = self.scaler.fit_transform(X_mat)

        # Fit Isolation Forest
        self.model.fit(X_scaled)
        self.is_fitted = True
        return self

    def detect(self, sample: Dict[str, Any]) -> AnomalyDetectionResult:
        if not self.is_fitted:
            raise RuntimeError("IsolationForestAnomalyDetector must be fit before detect()")

        timestamp = float(sample.get("timestamp_numeric", sample.get("sim_time_s", 0.0)))

        # Build feature vector
        vec = np.array([[float(sample.get(col, 0.0)) for col in self.feature_cols]], dtype=np.float32)
        vec_scaled = self.scaler.transform(vec)

        # Predict anomaly (-1 = anomaly, 1 = normal)
        pred = self.model.predict(vec_scaled)[0]
        # Score: negative of decision_function (higher score = more anomalous)
        dec_score = self.model.decision_function(vec_scaled)[0]

        is_anomaly = (pred == -1)
        # Normalize score: decision_function is around 0.0 (-0.3 = anomalous, +0.3 = normal)
        anomaly_score = max(0.0, min(1.0, 0.5 - dec_score))

        # Determine affected parameters (largest feature deviation from mean)
        diff = np.abs(vec_scaled[0])
        top_indices = np.argsort(diff)[::-1][:3]
        affected = [self.feature_cols[i] for i in top_indices if diff[i] > 2.0]

        evidence = {
            "decision_function_score": round(float(dec_score), 4),
            "isolation_pred": int(pred),
            "top_deviating_features": {
                self.feature_cols[i]: round(float(diff[i]), 3) for i in top_indices
            }
        }

        return AnomalyDetectionResult(
            timestamp=timestamp,
            anomaly_score=round(float(anomaly_score), 4),
            is_anomaly=is_anomaly,
            confidence=round(0.85 if is_anomaly else 0.95, 3),
            affected_parameters=affected,
            evidence=evidence,
            detector_name=self.name,
        )

    def detect_batch(self, samples: List[Dict[str, Any]]) -> List[AnomalyDetectionResult]:
        return [self.detect(s) for s in samples]
