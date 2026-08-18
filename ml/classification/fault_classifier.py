"""
Multi-Class Fault Classifier.

Classifies detected telemetry anomalies into one of 11 ground-truth categories:
  - NORMAL
  - POWER_FAULT
  - THERMAL_FAULT
  - REACTION_WHEEL_FAULT
  - GYRO_FAULT
  - COMMUNICATION_FAULT
  - PROPULSION_FAULT
  - PAYLOAD_FAULT
  - SENSOR_BIAS
  - SENSOR_DRIFT
  - GRADUAL_DEGRADATION

Uses a Scikit-Learn RandomForestClassifier trained on scaled telemetry feature vectors.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Dict, Any, List, Optional
import numpy as np
from sklearn.ensemble import RandomForestClassifier

from ml.data.dataset import NUMERICAL_FEATURES
from ml.preprocessing.scaler import TelemetryScaler
from ml.anomaly_detection.base import PROTOTYPE_LABEL


class FaultClassifier:
    """Multi-class telemetry fault classifier."""

    def __init__(
        self,
        n_estimators: int = 100,
        random_state: int = 42,
        feature_cols: Optional[List[str]] = None
    ) -> None:
        self.n_estimators = n_estimators
        self.random_state  = random_state
        self.feature_cols  = feature_cols or NUMERICAL_FEATURES

        self.scaler = TelemetryScaler()
        self.model  = RandomForestClassifier(
            n_estimators=self.n_estimators,
            random_state=self.random_state
        )
        self.classes_: Optional[np.ndarray] = None
        self.is_fitted: bool = False

    def fit(self, df_train: Any) -> FaultClassifier:
        """
        Fit classifier on training DataFrame containing ground_truth_label.
        """
        if hasattr(df_train, "columns"):
            X_mat = df_train[self.feature_cols].fillna(0.0).values.astype(np.float32)
            y = df_train["ground_truth_label"].values
        elif isinstance(df_train, tuple):
            X_mat, _, y = df_train
        else:
            raise TypeError("Unsupported data format for FaultClassifier fit")

        # Scale features
        X_scaled = self.scaler.fit_transform(X_mat)

        # Train Random Forest
        self.model.fit(X_scaled, y)
        self.classes_ = self.model.classes_
        self.is_fitted = True
        return self

    def classify(self, sample: Dict[str, Any]) -> Dict[str, Any]:
        """
        Classify a single telemetry sample.

        Returns:
            Dict with 'predicted_category', 'confidence', 'class_probabilities', 'disclaimer'
        """
        if not self.is_fitted or self.model is None:
            raise RuntimeError("FaultClassifier must be fit before classify()")

        vec = np.array([[float(sample.get(col, 0.0)) for col in self.feature_cols]], dtype=np.float32)
        vec_scaled = self.scaler.transform(vec)

        pred_class = self.model.predict(vec_scaled)[0]
        probs = self.model.predict_proba(vec_scaled)[0]

        prob_dict = {
            str(cls): round(float(p), 4)
            for cls, p in zip(self.classes_, probs)
        }
        confidence = float(np.max(probs))

        return {
            "predicted_category": str(pred_class),
            "confidence": round(confidence, 4),
            "class_probabilities": prob_dict,
            "disclaimer": PROTOTYPE_LABEL,
        }

    def classify_batch(self, df_test: Any) -> List[Dict[str, Any]]:
        """Classify batch of samples."""
        if hasattr(df_test, "to_dict"):
            records = df_test.to_dict("records")
        else:
            records = df_test
        return [self.classify(r) for r in records]
