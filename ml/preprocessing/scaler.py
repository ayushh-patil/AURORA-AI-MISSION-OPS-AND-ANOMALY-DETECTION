"""
Telemetry Preprocessing & Feature Scaler.

Scales features using Z-score standardization (mean=0, std=1) fit strictly
on the training dataset to prevent data leakage. Creates rolling sliding windows
for time-series sequence models (LSTM Autoencoders).

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Tuple, List, Optional
import numpy as np


class TelemetryScaler:
    """
    StandardScaler for telemetry feature vectors.

    Stores mean and standard deviation learned from training data.
    """

    def __init__(self, eps: float = 1e-8) -> None:
        self.eps = eps
        self.mean_: Optional[np.ndarray] = None
        self.std_: Optional[np.ndarray]  = None
        self.is_fitted: bool = False

    def fit(self, X: np.ndarray) -> TelemetryScaler:
        """Compute mean and std on training array X."""
        X = np.asarray(X, dtype=np.float32)
        self.mean_ = np.mean(X, axis=0)
        self.std_  = np.std(X, axis=0)
        # Avoid division by zero for constant features
        self.std_[self.std_ < self.eps] = 1.0
        self.is_fitted = True
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        """Standardize X using fitted mean and std."""
        if not self.is_fitted or self.mean_ is None or self.std_ is None:
            raise RuntimeError("TelemetryScaler must be fit before transform()")
        X = np.asarray(X, dtype=np.float32)
        return (X - self.mean_) / self.std_

    def fit_transform(self, X: np.ndarray) -> np.ndarray:
        """Fit scaler on X and return scaled array."""
        return self.fit(X).transform(X)

    def inverse_transform(self, X_scaled: np.ndarray) -> np.ndarray:
        """Scale back standardized data to original space."""
        if not self.is_fitted or self.mean_ is None or self.std_ is None:
            raise RuntimeError("TelemetryScaler must be fit before inverse_transform()")
        return X_scaled * self.std_ + self.mean_


class SlidingWindowGenerator:
    """
    Transforms 2D telemetry sequences [N, D] into 3D sliding window tensors [N - W + 1, W, D]
    for sequence models (LSTM Autoencoders).
    """

    def __init__(self, window_size: int = 30, step_size: int = 1) -> None:
        self.window_size = window_size
        self.step_size   = step_size

    def create_windows(
        self, X: np.ndarray, y: Optional[np.ndarray] = None
    ) -> Tuple[np.ndarray, Optional[np.ndarray]]:
        """
        Extract sliding windows of size window_size.

        Args:
            X: Array of shape [N, D]
            y: Optional binary ground truth array [N]

        Returns:
            X_win of shape [M, window_size, D]
            y_win of shape [M] (1 if ANY step in window is an anomaly)
        """
        X = np.asarray(X, dtype=np.float32)
        n_samples, n_features = X.shape

        if n_samples < self.window_size:
            raise ValueError(f"Sequence length ({n_samples}) < window_size ({self.window_size})")

        windows = []
        labels  = []

        for start_idx in range(0, n_samples - self.window_size + 1, self.step_size):
            end_idx = start_idx + self.window_size
            windows.append(X[start_idx:end_idx])

            if y is not None:
                # Window labeled as anomaly if ANY step in window is an anomaly
                labels.append(1 if np.any(y[start_idx:end_idx] > 0) else 0)

        X_win = np.array(windows, dtype=np.float32)
        y_win = np.array(labels, dtype=np.int32) if y is not None else None

        return X_win, y_win
