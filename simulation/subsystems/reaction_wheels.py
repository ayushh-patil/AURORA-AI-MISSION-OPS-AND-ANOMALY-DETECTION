"""
Reaction Wheel Assembly for ASTRA-01 AOCS.

4-wheel pyramid configuration with individual wheel health tracking.

Physics:
  - Torque command → angular acceleration → speed change:
      dω_wheel/dt = τ_cmd / I_wheel
  - Reaction on body:
      body angular momentum changes by -τ_cmd * dt (angular momentum conservation)
  - Friction model:
      τ_friction = k_friction * ω_wheel  (viscous friction, deterministic)
  - Saturation: speed clamped at ±MAX_RPM

Wheel health state machine:
  HEALTHY → DEGRADED → FAILED → ISOLATED
"""
from __future__ import annotations

import math
from enum import Enum
from typing import List

from simulation.events.event_bus import EventBus, EventType

# ASTRA-01 reaction wheel specifications
MAX_RPM           = 6000.0    # Maximum wheel speed [RPM]
NOMINAL_RPM       = 1500.0    # Nominal operating speed [RPM]
WHEEL_INERTIA     = 0.001     # Wheel moment of inertia [kg·m²]
FRICTION_COEFF    = 1e-5      # Viscous friction coefficient [N·m·s/rad]
RPM_TO_RADS       = 2.0 * math.pi / 60.0  # Conversion factor

# Number of wheels
N_WHEELS = 4

# Wheel health degradation: when bearing friction multiplies beyond this threshold
DEGRADED_FRICTION_MULT = 3.0   # 3× nominal friction → DEGRADED
FAILED_FRICTION_MULT   = 10.0  # 10× nominal friction → FAILED


class WheelHealth(str, Enum):
    HEALTHY  = "HEALTHY"
    DEGRADED = "DEGRADED"
    FAILED   = "FAILED"
    ISOLATED = "ISOLATED"


class ReactionWheelAssembly:
    """
    4-wheel pyramid reaction wheel assembly.

    Torque commands are applied to individual wheels. The assembly
    provides the net torque vector on the spacecraft body (reaction).
    """

    # Wheel axis unit vectors in body frame (pyramid config, simplified)
    # Wheels 0-2: aligned with body axes X,Y,Z; Wheel 3: skewed pyramid wheel
    WHEEL_AXES = [
        [1.0, 0.0, 0.0],
        [0.0, 1.0, 0.0],
        [0.0, 0.0, 1.0],
        [1.0/math.sqrt(3), 1.0/math.sqrt(3), 1.0/math.sqrt(3)],
    ]

    def __init__(self) -> None:
        self._speeds_rpm: List[float] = [NOMINAL_RPM] * N_WHEELS
        self._health:     List[WheelHealth] = [WheelHealth.HEALTHY] * N_WHEELS
        self._friction_multiplier: List[float] = [1.0] * N_WHEELS  # 1.0 = nominal

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._speeds_rpm = [NOMINAL_RPM] * N_WHEELS
        self._health     = [WheelHealth.HEALTHY] * N_WHEELS
        self._friction_multiplier = [1.0] * N_WHEELS

    def update(
        self,
        dt_s: float,
        torque_commands_nm: List[float],  # Torque to apply to each wheel [N·m]
        event_bus: EventBus,
        sim_time_s: float,
    ) -> tuple:
        """
        Advance reaction wheel state by dt_s.

        Args:
            dt_s:                 Time step [s].
            torque_commands_nm:   List of 4 torque commands (one per wheel) [N·m].
            event_bus:            Event bus for wheel health events.
            sim_time_s:           Simulation time for event timestamps.

        Returns:
            (reaction_torque_body [3], speeds_rpm [4])
            reaction_torque_body: Net torque exerted on spacecraft body [N·m] in body frame
        """
        reaction_torque = [0.0, 0.0, 0.0]  # Net body torque from all wheels

        for i in range(N_WHEELS):
            if self._health[i] == WheelHealth.ISOLATED:
                # Isolated wheels: motor off, speed decelerates to 0 via friction without body torque
                self._apply_friction_deceleration(i, dt_s)
                continue

            # Commanded torque (zeroed if wheel is FAILED)
            tau_cmd = torque_commands_nm[i] if self._health[i] != WheelHealth.FAILED else 0.0

            # Friction torque (opposes motion)
            omega_rad_s = self._speeds_rpm[i] * RPM_TO_RADS
            tau_friction = -FRICTION_COEFF * self._friction_multiplier[i] * omega_rad_s

            # Net torque on wheel
            tau_net = tau_cmd + tau_friction

            # Angular acceleration of wheel
            alpha = tau_net / WHEEL_INERTIA

            # Update wheel speed
            new_omega = omega_rad_s + alpha * dt_s
            new_rpm   = new_omega / RPM_TO_RADS

            # Saturation
            self._speeds_rpm[i] = max(-MAX_RPM, min(MAX_RPM, new_rpm))

            # Reaction torque on body (Newton's 3rd law)
            # Body experiences reaction to commanded torque and bearing friction drag
            axis = self.WHEEL_AXES[i]
            body_torque = -tau_cmd - tau_friction
            reaction_torque[0] += body_torque * axis[0]
            reaction_torque[1] += body_torque * axis[1]
            reaction_torque[2] += body_torque * axis[2]

        # Update health states
        self._update_health(event_bus, sim_time_s)

        return reaction_torque, list(self._speeds_rpm)

    def apply_torque_for_control(
        self, body_torque_desired: List[float]
    ) -> List[float]:
        """
        Given desired body torque, compute per-wheel torque commands.

        Simplified pseudo-inverse mapping for 3-wheel control
        (4th wheel provides momentum storage).

        Returns:
            List of 4 torque commands [N·m].
        """
        cmds = [0.0] * N_WHEELS
        active_wheels = [i for i in range(N_WHEELS)
                         if self._health[i] not in (WheelHealth.FAILED, WheelHealth.ISOLATED)]

        if len(active_wheels) < 3:
            return cmds  # Insufficient control authority

        # Primary X, Y, Z wheel commands
        cmds[0] = -body_torque_desired[0]
        cmds[1] = -body_torque_desired[1]
        cmds[2] = -body_torque_desired[2]

        # Handle isolated primary wheels using redundant skewed Wheel 3 with cross-axis decoupling
        if 1 not in active_wheels and 3 in active_wheels:
            tau_3 = -body_torque_desired[1] * math.sqrt(3)
            cmds[3] = tau_3
            cmds[1] = 0.0
            # Cancel cross-axis torque of Wheel 3 on X and Z body axes
            cross_torque = tau_3 / math.sqrt(3)
            if 0 in active_wheels:
                cmds[0] -= cross_torque
            if 2 in active_wheels:
                cmds[2] -= cross_torque

        return cmds

    # -----------------------------------------------------------------------
    # Fault injection (for scenarios)
    # -----------------------------------------------------------------------

    def inject_bearing_friction(self, wheel_idx: int, multiplier: float) -> None:
        """Inject elevated bearing friction on a wheel (for scenario fault injection)."""
        if 0 <= wheel_idx < N_WHEELS:
            self._friction_multiplier[wheel_idx] = max(1.0, multiplier)

    def set_friction_multiplier(self, wheel_idx: int, multiplier: float) -> None:
        """Alias for inject_bearing_friction."""
        self.inject_bearing_friction(wheel_idx, multiplier)

    def isolate_wheel(self, wheel_idx: int, event_bus: EventBus, sim_time_s: float) -> None:
        """Isolate (power off) a wheel."""
        if 0 <= wheel_idx < N_WHEELS and self._health[wheel_idx] != WheelHealth.ISOLATED:
            self._health[wheel_idx] = WheelHealth.ISOLATED
            self._friction_multiplier[wheel_idx] = 1.0
            event_bus.post(EventType.RW_ISOLATED, f"RW{wheel_idx+1}", sim_time_s,
                           f"Reaction Wheel {wheel_idx+1} isolated")

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def speeds_rpm(self) -> List[float]:
        return list(self._speeds_rpm)

    @property
    def health(self) -> List[str]:
        return [h.value for h in self._health]

    @property
    def active_wheel_count(self) -> int:
        return sum(1 for h in self._health
                   if h not in (WheelHealth.FAILED, WheelHealth.ISOLATED))

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    def _apply_friction_deceleration(self, wheel_idx: int, dt_s: float) -> None:
        """Decelerate isolated wheel via friction only (no torque command)."""
        omega = self._speeds_rpm[wheel_idx] * RPM_TO_RADS
        tau_friction = -FRICTION_COEFF * omega  # Nominal friction for isolated wheel
        alpha = tau_friction / WHEEL_INERTIA
        new_omega = omega + alpha * dt_s
        new_rpm = new_omega / RPM_TO_RADS
        self._speeds_rpm[wheel_idx] = max(0.0, new_rpm) if omega > 0 else min(0.0, new_rpm)

    def _update_health(self, event_bus: EventBus, sim_time_s: float) -> None:
        """Update wheel health based on friction multiplier."""
        for i in range(N_WHEELS):
            if self._health[i] == WheelHealth.ISOLATED:
                continue

            mult = self._friction_multiplier[i]
            prev_health = self._health[i]

            if mult >= FAILED_FRICTION_MULT:
                self._health[i] = WheelHealth.FAILED
            elif mult >= DEGRADED_FRICTION_MULT:
                self._health[i] = WheelHealth.DEGRADED
            else:
                self._health[i] = WheelHealth.HEALTHY

            if self._health[i] != prev_health:
                if self._health[i] == WheelHealth.FAILED:
                    event_bus.post(EventType.RW_FAILED, f"RW{i+1}", sim_time_s,
                                   f"Reaction Wheel {i+1} FAILED (friction mult: {mult:.1f}×)")
                elif self._health[i] == WheelHealth.DEGRADED:
                    event_bus.post(EventType.RW_DEGRADED, f"RW{i+1}", sim_time_s,
                                   f"Reaction Wheel {i+1} DEGRADED (friction mult: {mult:.1f}×)")
