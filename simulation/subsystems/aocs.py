"""
Attitude & Orbit Control Subsystem (AOCS) for ASTRA-01.

Integrates:
  - Quaternion attitude propagation via ReactionWheelAssembly torques
  - PD attitude control law (nadir-pointing target in NORMAL mode)
  - Sun-pointing target in SAFE mode
  - GyroscopeModel for rate sensing

Physics:
  Euler's rotational equation: I_body * α = τ_wheels + τ_external
  For a simplified symmetric body: ω_dot = τ_net / I_body
"""
from __future__ import annotations

import math
from typing import List

from simulation.physics.attitude import QuaternionMath
from simulation.subsystems.reaction_wheels import ReactionWheelAssembly
from simulation.subsystems.gyroscopes import GyroscopeModel
from simulation.state.digital_twin_state import AOCSState
from simulation.events.event_bus import EventBus, EventType

# ASTRA-01 simplified body inertia [kg·m²] (diagonal, spherical approx)
BODY_INERTIA = [5.0, 6.0, 4.0]  # [Ixx, Iyy, Izz]

# PD controller gains (tuned for fast critically damped quaternion attitude control)
KP = 0.4  # Proportional gain
KD = 0.1  # Derivative gain

# Attitude error threshold for event posting [degrees]
ATTITUDE_ERROR_WARNING_DEG = 5.0

# Sun-pointing target quaternion (simplified: +Y axis points to Sun = [1,0,0] ECI)
# In body frame, +Y face is the solar panel face. Quaternion: 90° rotation about Z
Q_SUN_POINTING = [0.7071, 0.0, 0.0, 0.7071]  # 90° about Z: +Y body → +X ECI

# Nadir-pointing target quaternion (identity: +Z body = nadir when in orbital frame)
Q_NADIR = [1.0, 0.0, 0.0, 0.0]


class AOCSSubsystem:
    """
    Attitude & Orbit Control Subsystem.

    Manages quaternion attitude, angular velocity, and control loop.
    """

    def __init__(self) -> None:
        self._quaternion: List[float] = [1.0, 0.0, 0.0, 0.0]
        self._omega_rads: List[float] = [0.0, 0.0, 0.0]
        self._target_q: List[float]   = Q_NADIR
        self.reaction_wheels = ReactionWheelAssembly()
        self.gyroscopes      = GyroscopeModel()

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._quaternion = [1.0, 0.0, 0.0, 0.0]
        self._omega_rads = [0.0, 0.0, 0.0]
        self._target_q   = Q_NADIR
        self.reaction_wheels.reset()
        self.gyroscopes.reset()

    def update(
        self,
        dt_s: float,
        mission_mode: str,
        event_bus: EventBus,
        sim_time_s: float,
        external_torque: List[float] | None = None,
    ) -> AOCSState:
        """
        Advance AOCS state by dt_s seconds.

        Args:
            dt_s:            Time step [s].
            mission_mode:    Current spacecraft mode (drives target attitude).
            event_bus:       For posting attitude events.
            sim_time_s:      Simulation time.
            external_torque: Optional external body torque [N·m] (e.g., thruster plume).

        Returns:
            Current AOCSState snapshot.
        """
        # 1. Set target attitude based on mode
        self._set_target_attitude(mission_mode)

        # 2. Compute attitude error
        error_deg = QuaternionMath.attitude_error_deg(self._quaternion, self._target_q)

        # 3. PD control law → desired body torque
        desired_torque = self._pd_control(error_deg)

        # 4. Map desired torque to wheel commands
        wheel_cmds = self.reaction_wheels.apply_torque_for_control(desired_torque)

        # 5. Update reaction wheels → get body reaction torque
        body_reaction_torque, _ = self.reaction_wheels.update(
            dt_s, wheel_cmds, event_bus, sim_time_s
        )

        # 6. Add external torques (e.g., thruster impulse)
        ext = external_torque or [0.0, 0.0, 0.0]
        net_torque = [body_reaction_torque[i] + ext[i] for i in range(3)]

        # 7. Integrate body angular velocity (Euler's equation, simplified diagonal inertia)
        self._omega_rads = [
            self._omega_rads[i] + (net_torque[i] / BODY_INERTIA[i]) * dt_s
            for i in range(3)
        ]

        # 8. Integrate attitude quaternion
        self._quaternion = QuaternionMath.integrate(self._quaternion, self._omega_rads, dt_s)

        # 9. Gyro reading
        gyro_readings = self.gyroscopes.update(self._omega_rads, dt_s)

        # 10. Control authority (based on active wheel count)
        active = self.reaction_wheels.active_wheel_count
        control_authority_pct = (active / 4.0) * 100.0

        # 11. Post attitude error event if significant
        if error_deg > ATTITUDE_ERROR_WARNING_DEG:
            event_bus.post(EventType.ATTITUDE_ERROR, "AOCS", sim_time_s,
                           f"Attitude error: {error_deg:.2f}°",
                           {"error_deg": error_deg})

        return AOCSState(
            quaternion=[round(q, 6) for q in self._quaternion],
            angular_velocity_rads=[round(w, 6) for w in self._omega_rads],
            reaction_wheel_speeds_rpm=[round(s, 2) for s in self.reaction_wheels.speeds_rpm],
            reaction_wheel_health=self.reaction_wheels.health,
            gyro_readings_rads=[round(g, 8) for g in gyro_readings],
            attitude_error_deg=round(error_deg, 4),
            control_authority_pct=round(control_authority_pct, 1),
        )

    def set_target_quaternion(self, q: List[float]) -> None:
        """Manually set the attitude target (for maneuver commands)."""
        self._target_q = QuaternionMath.normalize(q)

    def apply_torque_impulse(self, torque_nm: List[float], dt_s: float) -> None:
        """Apply a one-shot torque impulse to body angular velocity."""
        for i in range(3):
            self._omega_rads[i] += (torque_nm[i] / BODY_INERTIA[i]) * dt_s

    @property
    def quaternion(self) -> List[float]:
        return list(self._quaternion)

    @property
    def angular_velocity_rads(self) -> List[float]:
        return list(self._omega_rads)

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    def _set_target_attitude(self, mission_mode: str) -> None:
        """Set target attitude quaternion based on mission mode."""
        if mission_mode in ("SAFE", "CONTINGENCY"):
            self._target_q = list(Q_SUN_POINTING)
        elif mission_mode == "MANEUVER":
            pass  # Target set externally via set_target_quaternion
        else:
            self._target_q = list(Q_NADIR)

    def _pd_control(self, attitude_error_deg: float) -> List[float]:
        """
        PD control law to compute desired body torque.
        Uses vector quaternion error components for true 3-axis attitude control.
        """
        q_target_conj = QuaternionMath.conjugate(self._target_q)
        q_err = QuaternionMath.multiply(q_target_conj, self._quaternion)
        q_err = QuaternionMath.normalize(q_err)

        # Vector error components
        q_vec = [q_err[1], q_err[2], q_err[3]]

        # Control torques (proportional to vector error component, derivative to angular rate)
        torque = [
            -KP * q_vec[0] - KD * self._omega_rads[0],
            -KP * q_vec[1] - KD * self._omega_rads[1],
            -KP * q_vec[2] - KD * self._omega_rads[2],
        ]

        # Clamp to realistic torque limits [N·m]
        MAX_TORQUE = 0.5
        return [max(-MAX_TORQUE, min(MAX_TORQUE, t)) for t in torque]
