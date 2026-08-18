"""
Solar array model for ASTRA-01 EPS.

Two deployable panels (+X/-X body faces).
Power generation follows: P = P_max * cos(θ_sun) * deploy_pct * (1-eclipse)
"""
from __future__ import annotations

import math
from simulation.physics.power_budget import PowerBudgetPhysics
from simulation.physics.orbit import OrbitalMechanics


class SolarArrayModel:
    """
    Dual solar panel power generation model.

    Tracks deployment state and computes generated power from sun angle.
    """

    def __init__(self) -> None:
        self._deploy_pct: float = 100.0   # Fully deployed by default
        self._degradation: float = 1.0    # Cell health factor (1.0 = new)

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._deploy_pct = 100.0
        self._degradation = 1.0

    def update(
        self,
        true_anomaly_deg: float,
        attitude_quaternion: list,
        eclipse: bool
    ) -> float:
        """
        Compute and return total solar power generated this tick [W].

        The solar panel normal in body frame is +Y. After rotating by the
        spacecraft attitude quaternion, we get the inertial frame normal.
        Sun direction is fixed at [1, 0, 0] in ECI (simplified).

        Args:
            true_anomaly_deg:   Current orbital true anomaly [°].
            attitude_quaternion: [q0,q1,q2,q3] spacecraft attitude.
            eclipse:             True if in shadow.

        Returns:
            Total generated power in watts.
        """
        if eclipse:
            return 0.0

        # Solar panel normals in body frame (+X panel: +Y body, -X panel: -Y body)
        panel_normal_body = [0.0, 1.0, 0.0]  # +X panel normal

        # Rotate panel normal to inertial frame using attitude quaternion
        from simulation.physics.attitude import QuaternionMath
        panel_normal_eci = QuaternionMath.rotate_vector(attitude_quaternion, panel_normal_body)

        # Sun angle
        sun_angle = OrbitalMechanics.sun_angle_deg(true_anomaly_deg, panel_normal_eci)

        # Power from +X panel
        power_px = PowerBudgetPhysics.solar_power_w(
            sun_angle_deg=sun_angle,
            deploy_pct=self._deploy_pct,
            eclipse=eclipse,
            degradation_factor=self._degradation
        )

        # -X panel has opposite normal
        panel_normal_nx_body = [0.0, -1.0, 0.0]
        panel_normal_nx_eci = QuaternionMath.rotate_vector(attitude_quaternion, panel_normal_nx_body)
        sun_angle_nx = OrbitalMechanics.sun_angle_deg(true_anomaly_deg, panel_normal_nx_eci)

        power_nx = PowerBudgetPhysics.solar_power_w(
            sun_angle_deg=sun_angle_nx,
            deploy_pct=self._deploy_pct,
            eclipse=eclipse,
            degradation_factor=self._degradation
        )

        return power_px + power_nx

    # -----------------------------------------------------------------------
    # State manipulation (for fault injection / scenarios)
    # -----------------------------------------------------------------------

    def set_deployment(self, pct: float) -> None:
        """Set panel deployment percentage [0-100]."""
        self._deploy_pct = max(0.0, min(100.0, pct))

    def set_degradation(self, factor: float) -> None:
        """Set cell degradation factor [0-1]."""
        self._degradation = max(0.0, min(1.0, factor))

    @property
    def deploy_pct(self) -> float:
        return self._deploy_pct

    @property
    def degradation(self) -> float:
        return self._degradation
