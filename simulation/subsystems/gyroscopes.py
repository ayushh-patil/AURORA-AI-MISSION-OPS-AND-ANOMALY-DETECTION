"""
Gyroscope model for ASTRA-01 AOCS.

3-axis rate gyroscope that reads body angular velocity with a deterministic bias.

Physics:
  gyro_reading = true_angular_velocity + bias_drift(t)

Bias model: deterministic linear drift (not random noise).
  bias[i](t) = bias0[i] + drift_rate[i] * t

This ensures tests are deterministic: same inputs → same outputs.
"""
from __future__ import annotations

from typing import List


# ASTRA-01 gyroscope bias parameters (typical MEMS gyro values)
INITIAL_BIAS_RAD_S   = [2e-5, -1.5e-5, 3e-5]    # Initial bias per axis [rad/s]
BIAS_DRIFT_RATE      = [5e-8, -3e-8, 4e-8]        # Drift rate [rad/s per second]


class GyroscopeModel:
    """
    3-axis rate gyroscope with deterministic bias drift.

    The bias evolves linearly with simulation time (not randomly).
    """

    def __init__(self) -> None:
        self._bias: List[float] = list(INITIAL_BIAS_RAD_S)
        self._drift_rate: List[float] = list(BIAS_DRIFT_RATE)
        self._elapsed_s: float = 0.0

    def reset(self) -> None:
        self._bias = list(INITIAL_BIAS_RAD_S)
        self._elapsed_s = 0.0

    def update(self, true_omega_rads: List[float], dt_s: float) -> List[float]:
        """
        Advance gyroscope state and return gyro measurement.

        Args:
            true_omega_rads: True body angular velocity [rad/s] from AOCS.
            dt_s:            Time step [s].

        Returns:
            Gyro reading [rad/s] with bias applied.
        """
        self._elapsed_s += dt_s

        # Update bias (deterministic linear drift)
        self._bias = [
            INITIAL_BIAS_RAD_S[i] + BIAS_DRIFT_RATE[i] * self._elapsed_s
            for i in range(3)
        ]

        # Apply bias to true angular velocity
        readings = [
            true_omega_rads[i] + self._bias[i]
            for i in range(3)
        ]
        return readings

    @property
    def bias(self) -> List[float]:
        return list(self._bias)

    def inject_bias(self, axis: int, bias_rad_s: float) -> None:
        """Inject constant sensor bias on specified axis (0=X, 1=Y, 2=Z)."""
        if 0 <= axis < 3:
            self._bias[axis] += bias_rad_s

    def inject_drift(self, axis: int, drift_rate: float) -> None:
        """Inject linear drift rate on specified axis."""
        if 0 <= axis < 3:
            self._drift_rate[axis] = drift_rate
