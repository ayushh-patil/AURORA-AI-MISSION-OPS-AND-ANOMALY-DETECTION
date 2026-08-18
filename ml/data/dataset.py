"""
Time-ordered Dataset Splitter & DataLoader.

Enforces strict temporal ordering for Train / Validation / Test splits:
  - Train: First 60% of time sequence
  - Validation: Next 20% of time sequence
  - Test: Final 20% of time sequence

Prevents data leakage: future telemetry is NEVER present in the training set.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Tuple, List, Dict, Any
import numpy as np
import pandas as pd


# Feature columns used for anomaly detection and machine learning model input
NUMERICAL_FEATURES = [
    "battery_voltage",
    "battery_current",
    "battery_soc",
    "solar_power_w",
    "total_load_w",
    "bus_voltage",
    "bus_current",
    "electronics_temperature",
    "battery_temperature",
    "payload_temperature",
    "rw_deck_temperature",
    "radiator_temperature",
    "obc_temperature",
    "gyro_x",
    "gyro_y",
    "gyro_z",
    "attitude_error",
    "angular_velocity",
    "rw1_speed",
    "rw2_speed",
    "rw3_speed",
    "rw4_speed",
    "rw1_current",
    "rw2_current",
    "rw3_current",
    "rw4_current",
    "signal_strength",
    "snr",
    "packet_loss",
    "fuel_remaining",
    "fuel_pressure",
    "altitude",
    "velocity",
    "cpu_load_pct",
    "memory_used_pct",
    "overall_health_pct",
]


class TimeOrderedDatasetSplitter:
    """
    Splits sequential time-series DataFrames into Train, Validation, and Test sets
    strictly by time index to eliminate data leakage.
    """

    def __init__(
        self,
        train_ratio: float = 0.60,
        val_ratio: float = 0.20,
        test_ratio: float = 0.20
    ) -> None:
        assert abs((train_ratio + val_ratio + test_ratio) - 1.0) < 1e-4, "Ratios must sum to 1.0"
        self.train_ratio = train_ratio
        self.val_ratio   = val_ratio
        self.test_ratio  = test_ratio

    def split(
        self, df: pd.DataFrame
    ) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
        """
        Perform strict time-based sequential split.

        Args:
            df: Time-ordered Pandas DataFrame with 'step' or sequential index.

        Returns:
            (df_train, df_val, df_test)
        """
        # Ensure data is sorted by time step
        if "step" in df.columns:
            df_sorted = df.sort_values("step").reset_index(drop=True)
        else:
            df_sorted = df.copy()

        n = len(df_sorted)
        n_train = int(n * self.train_ratio)
        n_val   = int(n * self.val_ratio)

        df_train = df_sorted.iloc[:n_train].copy()
        df_val   = df_sorted.iloc[n_train:n_train + n_val].copy()
        df_test  = df_sorted.iloc[n_train + n_val:].copy()

        # Sanity check temporal ordering
        if "step" in df.columns:
            assert df_train["step"].max() < df_val["step"].min(), "Train/Val overlap!"
            assert df_val["step"].max() < df_test["step"].min(), "Val/Test overlap!"

        return df_train, df_val, df_test

    @staticmethod
    def extract_features_and_labels(
        df: pd.DataFrame, feature_cols: List[str] = NUMERICAL_FEATURES
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Extract numerical feature array X, ground-truth anomaly binary label y,
        and multi-class fault category string array.
        """
        available_features = [c for c in feature_cols if c in df.columns]
        X = df[available_features].values.astype(np.float32)

        if "is_anomaly_ground_truth" in df.columns:
            y_binary = df["is_anomaly_ground_truth"].values.astype(int)
        else:
            y_binary = np.zeros(len(df), dtype=int)

        if "ground_truth_label" in df.columns:
            y_class = df["ground_truth_label"].values
        else:
            y_class = np.array(["NORMAL"] * len(df))

        return X, y_binary, y_class
