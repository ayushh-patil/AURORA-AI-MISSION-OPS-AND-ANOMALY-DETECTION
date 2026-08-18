"""
Mono-propellant propulsion subsystem for ASTRA-01.

Models 4 hydrazine thrusters (2 pairs for ΔV and attitude control torques).

Physics:
  - Tsiolkovsky rocket equation: ΔV = Isp * g0 * ln(m0/m1)
  - Thrust force → body torque component if off-axis
  - Fuel mass decrement per burn: Δm = F * Δt / (Isp * g0)
  - Thruster state machine: OFF → ARMED → FIRING → OFF
"""
from __future__ import annotations

import math
from typing import List

from simulation.state.digital_twin_state import PropulsionState
from simulation.events.event_bus import EventBus, EventType

# ASTRA-01 thruster specs (typical 1N monoprop hydrazine thruster)
THRUSTER_FORCE_N   = 1.0       # Thrust force per thruster [N]
THRUSTER_ISP_S     = 220.0     # Specific impulse [s]
G0_MS2             = 9.80665   # Standard gravity [m/s²]
TANK_CAPACITY_KG   = 12.0      # Total propellant capacity [kg]
FUEL_LOW_THRESHOLD = 0.20      # 20% remaining → FUEL_LOW event

# Spacecraft mass (dry) for ΔV calculation
SPACECRAFT_MASS_DRY_KG = 45.0


class PropulsionSubsystem:
    """
    4-thruster mono-propellant propulsion system.

    Thrusters 0,1: prograde/retrograde along body +Z
    Thrusters 2,3: crosstrack along body +X/-X
    """

    # Thruster body force directions
    THRUSTER_DIRS = [
        [0.0, 0.0,  1.0],   # Thruster 0: +Z (prograde)
        [0.0, 0.0, -1.0],   # Thruster 1: -Z (retrograde)
        [1.0, 0.0,  0.0],   # Thruster 2: +X (crosstrack)
        [-1.0, 0.0, 0.0],   # Thruster 3: -X (crosstrack)
    ]

    def __init__(self) -> None:
        self._fuel_kg:        float      = TANK_CAPACITY_KG
        self._thruster_states: List[str] = ["OFF"] * 4
        self._total_dv_ms:    float      = 0.0
        self._total_burns:    int        = 0
        self._prev_fuel_pct:  float      = 100.0

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._fuel_kg         = TANK_CAPACITY_KG
        self._thruster_states = ["OFF"] * 4
        self._total_dv_ms     = 0.0
        self._total_burns     = 0
        self._prev_fuel_pct   = 100.0

    def update(self, dt_s: float, event_bus: EventBus, sim_time_s: float) -> PropulsionState:
        """
        Advance propulsion state by dt_s.

        Computes fuel consumed by any FIRING thrusters.

        Returns:
            Current PropulsionState snapshot.
        """
        # Fuel check
        current_pct = self.fuel_pct
        if current_pct < FUEL_LOW_THRESHOLD * 100.0 and self._prev_fuel_pct >= FUEL_LOW_THRESHOLD * 100.0:
            event_bus.post(EventType.FUEL_LOW, "PROP", sim_time_s,
                           f"Fuel low: {current_pct:.1f}% remaining")
        self._prev_fuel_pct = current_pct

        return self.snapshot()

    def fire_thruster(
        self,
        thruster_idx: int,
        duration_s: float,
        event_bus: EventBus,
        sim_time_s: float,
    ) -> dict:
        """
        Fire a specific thruster for a given duration.

        Computes ΔV applied to orbit, fuel consumed, and body torque.

        Args:
            thruster_idx: 0-3 thruster index.
            duration_s:   Burn duration [s].
            event_bus:    For THRUSTER_FIRED event.
            sim_time_s:   Current simulation time.

        Returns:
            Dict with 'dv_ms' (scalar ΔV), 'fuel_consumed_kg', 'body_torque_nm' [3].
        """
        if not (0 <= thruster_idx < 4):
            return {"dv_ms": 0.0, "fuel_consumed_kg": 0.0, "body_torque_nm": [0.0]*3}

        if self._fuel_kg <= 0.0:
            return {"dv_ms": 0.0, "fuel_consumed_kg": 0.0, "body_torque_nm": [0.0]*3}

        total_mass = SPACECRAFT_MASS_DRY_KG + self._fuel_kg

        # Fuel consumed in this burn
        mass_flow_kg_s = THRUSTER_FORCE_N / (THRUSTER_ISP_S * G0_MS2)
        fuel_consumed  = min(mass_flow_kg_s * duration_s, self._fuel_kg)
        self._fuel_kg  = max(0.0, self._fuel_kg - fuel_consumed)

        # ΔV from Tsiolkovsky (simplified: constant mass approximation for small burns)
        dv_ms = THRUSTER_FORCE_N * duration_s / total_mass  # [m/s]
        self._total_dv_ms  += dv_ms
        self._total_burns  += 1

        # Body torque: thruster offset from CoM (simplified: centroidal thrusters, no torque arm)
        body_torque = [0.0, 0.0, 0.0]  # Pure axial thrust, no moment

        # Mark thruster state
        self._thruster_states[thruster_idx] = "OFF"  # Burn completed

        event_bus.post(
            EventType.THRUSTER_FIRED, f"PROP_T{thruster_idx}", sim_time_s,
            f"Thruster {thruster_idx} fired {duration_s:.2f}s, ΔV={dv_ms:.4f} m/s",
            {"thruster": thruster_idx, "duration_s": duration_s, "dv_ms": dv_ms,
             "fuel_consumed_kg": fuel_consumed}
        )

        return {
            "dv_ms": dv_ms,
            "fuel_consumed_kg": fuel_consumed,
            "body_torque_nm": body_torque,
        }

    def snapshot(self) -> PropulsionState:
        """Return current PropulsionState without advancing time."""
        return PropulsionState(
            fuel_mass_kg=round(self._fuel_kg, 4),
            fuel_capacity_kg=TANK_CAPACITY_KG,
            fuel_pct=round(self.fuel_pct, 2),
            thruster_states=list(self._thruster_states),
            total_dv_applied_ms=round(self._total_dv_ms, 4),
            total_burns=self._total_burns,
        )

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def fuel_pct(self) -> float:
        return (self._fuel_kg / TANK_CAPACITY_KG) * 100.0
