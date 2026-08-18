"""
LSTM Autoencoder Anomaly Detector in PyTorch.

Sequence-to-sequence Autoencoder trained on normal sliding window sequences [W, D].
Reconstruction Mean Squared Error (MSE) acts as the physical anomaly score.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

import math
from typing import Dict, Any, List, Optional, Tuple
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

from ml.anomaly_detection.base import BaseAnomalyDetector, AnomalyDetectionResult
from ml.data.dataset import NUMERICAL_FEATURES
from ml.preprocessing.scaler import TelemetryScaler, SlidingWindowGenerator


# ---------------------------------------------------------------------------
# PyTorch LSTM Autoencoder Architecture
# ---------------------------------------------------------------------------

class PyTorchLSTMAutoencoder(nn.Module):
    """
    Encoder-Decoder LSTM Autoencoder for time-series reconstruction.

    Encoder: Input [B, W, D] → Hidden State [B, H]
    Decoder: Hidden State [B, H] → Reconstructed [B, W, D]
    """

    def __init__(
        self, input_dim: int, hidden_dim: int = 32, num_layers: int = 1
    ) -> None:
        super().__init__()
        self.input_dim  = input_dim
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers

        # Encoder LSTM
        self.encoder_lstm = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
        )

        # Decoder LSTM
        self.decoder_lstm = nn.LSTM(
            input_size=hidden_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
        )

        # Output projection layer
        self.output_layer = nn.Linear(hidden_dim, input_dim)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.

        Args:
            x: Input tensor of shape [batch_size, window_size, input_dim]

        Returns:
            Reconstructed tensor of shape [batch_size, window_size, input_dim]
        """
        batch_size, seq_len, _ = x.size()

        # Encode
        _, (h_n, _) = self.encoder_lstm(x)  # h_n shape: [num_layers, batch_size, hidden_dim]

        # Context vector from last hidden layer
        context = h_n[-1].unsqueeze(1).repeat(1, seq_len, 1)  # [batch_size, seq_len, hidden_dim]

        # Decode
        dec_out, _ = self.decoder_lstm(context)  # [batch_size, seq_len, hidden_dim]

        # Project back to input_dim
        reconstructed = self.output_layer(dec_out)  # [batch_size, seq_len, input_dim]
        return reconstructed


# ---------------------------------------------------------------------------
# Detector Wrapper
# ---------------------------------------------------------------------------

class LSTMAutoencoderDetector(BaseAnomalyDetector):
    """
    LSTM Autoencoder detector wrapper providing standardized API.
    """

    def __init__(
        self,
        window_size: int = 20,
        hidden_dim: int = 32,
        epochs: int = 10,
        batch_size: int = 32,
        learning_rate: float = 0.005,
        threshold_quantile: float = 0.95,
        feature_cols: Optional[List[str]] = None,
    ) -> None:
        super().__init__(name="LSTMAutoencoderDetector")
        self.window_size = window_size
        self.hidden_dim  = hidden_dim
        self.epochs      = epochs
        self.batch_size  = batch_size
        self.lr          = learning_rate
        self.quantile    = threshold_quantile
        self.feature_cols = feature_cols or NUMERICAL_FEATURES

        self.scaler = TelemetryScaler()
        self.window_gen = SlidingWindowGenerator(window_size=window_size)

        self.model: Optional[PyTorchLSTMAutoencoder] = None
        self.reconstruction_threshold: float = 0.5
        self.is_fitted: bool = False

        # Live online sliding window buffer for single detect() calls
        self._live_buffer: List[Dict[str, Any]] = []

    def fit(self, X: Any, y: Optional[Any] = None) -> LSTMAutoencoderDetector:
        """
        Train LSTM Autoencoder on normal telemetry training dataset X.
        """
        # Convert X to 2D numpy array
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
            raise TypeError("Unsupported data format for LSTMAutoencoder fit")

        # Scale features
        X_scaled = self.scaler.fit_transform(X_mat)

        # Create sliding windows [M, W, D]
        X_win, _ = self.window_gen.create_windows(X_scaled)

        # Build model
        n_features = len(self.feature_cols)
        self.model = PyTorchLSTMAutoencoder(
            input_dim=n_features,
            hidden_dim=self.hidden_dim
        )
        optimizer = torch.optim.Adam(self.model.parameters(), lr=self.lr)
        criterion = nn.MSELoss()

        # Prepare PyTorch DataLoader
        dataset = TensorDataset(torch.from_numpy(X_win))
        loader  = DataLoader(dataset, batch_size=self.batch_size, shuffle=True)

        # Training loop
        self.model.train()
        for epoch in range(self.epochs):
            for (batch_x,) in loader:
                optimizer.zero_grad()
                reconstructed = self.model(batch_x)
                loss = criterion(reconstructed, batch_x)
                loss.backward()
                optimizer.step()

        # Compute reconstruction threshold on training windows
        self.model.eval()
        with torch.no_grad():
            t_win = torch.from_numpy(X_win)
            t_rec = self.model(t_win)
            # Per-window MSE: mean over features and sequence length
            window_mses = torch.mean((t_win - t_rec) ** 2, dim=(1, 2)).numpy()

        # Set threshold at specified quantile of training reconstruction error
        self.reconstruction_threshold = float(np.quantile(window_mses, self.quantile))
        self.is_fitted = True
        return self

    def detect(self, sample: Dict[str, Any]) -> AnomalyDetectionResult:
        """
        Online inference for a single time step sample using rolling window buffer.
        """
        if not self.is_fitted or self.model is None:
            raise RuntimeError("LSTMAutoencoderDetector must be fit before detect()")

        timestamp = float(sample.get("timestamp_numeric", sample.get("sim_time_s", 0.0)))

        # Update live buffer
        self._live_buffer.append(sample)
        if len(self._live_buffer) > self.window_size:
            self._live_buffer.pop(0)

        if len(self._live_buffer) < self.window_size:
            # Buffer filling — not enough history yet
            return AnomalyDetectionResult(
                timestamp=timestamp,
                anomaly_score=0.0,
                is_anomaly=False,
                confidence=1.0,
                affected_parameters=[],
                evidence={"status": "BUFFER_FILLING", "samples_collected": len(self._live_buffer)},
                detector_name=self.name,
            )

        # Extract window matrix [W, D]
        X_mat = np.array([
            [float(s.get(col, 0.0)) for col in self.feature_cols]
            for s in self._live_buffer
        ], dtype=np.float32)

        X_scaled = self.scaler.transform(X_mat)
        X_tensor = torch.from_numpy(X_scaled).unsqueeze(0)  # [1, W, D]

        self.model.eval()
        with torch.no_grad():
            reconstructed = self.model(X_tensor)
            mse_per_feature = torch.mean((X_tensor - reconstructed) ** 2, dim=(0, 1)).numpy()
            total_mse = float(np.mean(mse_per_feature))

        is_anomaly = total_mse > self.reconstruction_threshold

        # Top error features
        top_idx = np.argsort(mse_per_feature)[::-1][:3]
        affected = [self.feature_cols[i] for i in top_idx if mse_per_feature[i] > self.reconstruction_threshold * 0.5]

        evidence = {
            "reconstruction_mse": round(total_mse, 6),
            "threshold": round(self.reconstruction_threshold, 6),
            "top_reconstruction_error_features": {
                self.feature_cols[i]: round(float(mse_per_feature[i]), 6) for i in top_idx
            }
        }

        # Normalized anomaly score (0.0 - 1.0) relative to 2x threshold
        normalized_score = min(1.0, total_mse / (self.reconstruction_threshold * 2.0 + 1e-8))

        return AnomalyDetectionResult(
            timestamp=timestamp,
            anomaly_score=round(normalized_score, 4),
            is_anomaly=is_anomaly,
            confidence=round(0.90 if is_anomaly else 0.98, 3),
            affected_parameters=affected,
            evidence=evidence,
            detector_name=self.name,
        )

    def detect_batch(self, samples: List[Dict[str, Any]]) -> List[AnomalyDetectionResult]:
        self._live_buffer = []
        return [self.detect(s) for s in samples]
