"""
Thermal Control Subsystem (TCS) for ASTRA-01.

Wraps the 8-node lumped thermal physics model.
Posts thermal events when temperature thresholds are exceeded.
"""
from __future__ import annotations

from typing import List

from simulation.physics.thermal import ThermalPhysics, INITIAL_TEMPS_C
from simulation.state.digital_twin_state import ThermalState
from simulation.events.event_bus import EventBus, EventType

# Thermal alarm thresholds [°C]
WARN_HIGH_C     = 55.0
CRITICAL_HIGH_C = 65.0
WARN_LOW_C      = -20.0


class ThermalSubsystem:
    """
    Thermal Control System managing 8-node temperature evolution.
    """

    def __init__(self) -> None:
        self._temps_c: List[float] = list(INITIAL_TEMPS_C)
        self._prev_temps_c: List[float] = list(INITIAL_TEMPS_C)
        self._extra_heat_c: List[float] = [0.0] * 8

    def reset(self) -> None:
        self._temps_c = list(INITIAL_TEMPS_C)
        self._prev_temps_c = list(INITIAL_TEMPS_C)
        self._extra_heat_c = [0.0] * 8

    def update(
        self,
        dt_s: float,
        eclipse: bool,
        power_loads: dict,
        battery_current_a: float,
        event_bus: EventBus,
        sim_time_s: float,
    ) -> ThermalState:
        self._prev_temps_c = list(self._temps_c)

        self._temps_c = ThermalPhysics.integrate_temperatures(
            self._temps_c, dt_s, eclipse, power_loads, battery_current_a
        )

        # Apply continuous injected thermal load
        for i in range(len(self._temps_c)):
            self._temps_c[i] += self._extra_heat_c[i] * dt_s

        self._check_thermal_events(event_bus, sim_time_s)

        return self.snapshot()

    def inject_heat(self, node_index: int, heat_rate_deg_per_s: float) -> None:
        """Inject thermal heating rate delta (°C/s) onto specified thermal node index."""
        if 0 <= node_index < len(self._extra_heat_c):
            self._extra_heat_c[node_index] += heat_rate_deg_per_s

    def clear_extra_heat(self, node_index: int = 1) -> None:
        """Clear extra thermal load on specified node index."""
        if 0 <= node_index < len(self._extra_heat_c):
            self._extra_heat_c[node_index] = 0.0

    def snapshot(self) -> ThermalState:
        """Return current ThermalState without advancing time."""
        t = self._temps_c
        return ThermalState(
            avionics_c=round(t[0], 2),
            battery_c=round(t[1], 2),
            payload_c=round(t[2], 2),
            rw_deck_c=round(t[3], 2),
            solar_panel_px_c=round(t[4], 2),
            solar_panel_nx_c=round(t[5], 2),
            radiator_c=round(t[6], 2),
            obc_c=round(t[7], 2),
        )

    @property
    def battery_temp_c(self) -> float:
        return self._temps_c[1]

    @property
    def avionics_temp_c(self) -> float:
        return self._temps_c[0]

    @property
    def temps_c(self) -> List[float]:
        return list(self._temps_c)

    def _check_thermal_events(self, event_bus: EventBus, sim_time_s: float) -> None:
        node_names = ["avionics", "battery", "payload", "rw_deck",
                      "solar_px", "solar_nx", "radiator", "obc"]

        for i, (t, t_prev) in enumerate(zip(self._temps_c, self._prev_temps_c)):
            name = node_names[i]
            if t >= CRITICAL_HIGH_C and t_prev < CRITICAL_HIGH_C:
                event_bus.post(
                    EventType.THERMAL_CRITICAL, "TCS", sim_time_s,
                    f"Node {name} critically hot: {t:.1f}°C",
                    {"node": name, "temp_c": t}
                )
            elif t >= WARN_HIGH_C and t_prev < WARN_HIGH_C:
                event_bus.post(
                    EventType.THERMAL_WARNING, "TCS", sim_time_s,
                    f"Node {name} above warning threshold: {t:.1f}°C",
                    {"node": name, "temp_c": t}
                )
            elif t <= WARN_LOW_C and t_prev > WARN_LOW_C:
                event_bus.post(
                    EventType.THERMAL_COLD, "TCS", sim_time_s,
                    f"Node {name} below cold threshold: {t:.1f}°C",
                    {"node": name, "temp_c": t}
                )
