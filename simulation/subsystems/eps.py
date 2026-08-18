"""
Electrical Power Subsystem (EPS) for ASTRA-01.

Integrates solar array generation, battery model, and power distribution.
Computes net power balance and updates battery SOC/voltage/current each tick.
"""
from __future__ import annotations

from simulation.subsystems.battery import BatteryModel
from simulation.subsystems.solar import SolarArrayModel
from simulation.physics.power_budget import PowerBudgetPhysics
from simulation.state.digital_twin_state import EPSState
from simulation.events.event_bus import EventBus, EventType


# Power consumption thresholds for event posting
BATTERY_LOW_THRESHOLD      = 30.0  # % SOC
BATTERY_CRITICAL_THRESHOLD = 15.0  # % SOC
BATTERY_FULL_THRESHOLD     = 98.0  # % SOC


class EPSSubsystem:
    """
    Electrical Power Subsystem.

    Composes BatteryModel + SolarArrayModel and manages power distribution.
    """

    def __init__(self) -> None:
        self.battery = BatteryModel(initial_soc_pct=85.0, initial_temp_c=20.0)
        self.solar   = SolarArrayModel()
        self._solar_power_w   = 0.0
        self._total_load_w    = 0.0
        self._net_power_w     = 0.0
        self._prev_soc        = 85.0

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self.battery.reset(soc_pct=85.0, temp_c=20.0)
        self.solar.reset()
        self._solar_power_w = 0.0
        self._total_load_w  = 0.0
        self._net_power_w   = 0.0
        self._prev_soc      = 85.0

    def update(
        self,
        dt_s: float,
        true_anomaly_deg: float,
        attitude_quaternion: list,
        eclipse: bool,
        mission_mode: str,
        payload_state: str,
        aocs_wheels_active: int,
        comm_active: bool,
        battery_temp_c: float,
        event_bus: EventBus,
        sim_time_s: float,
    ) -> EPSState:
        """
        Advance EPS state by dt_s seconds.

        Returns:
            Current EPSState snapshot.
        """
        self._prev_soc = self.battery.soc_pct

        # 1. Solar generation
        self._solar_power_w = self.solar.update(
            true_anomaly_deg, attitude_quaternion, eclipse
        )

        # 2. Load calculation
        loads = PowerBudgetPhysics.subsystem_power_loads(
            mission_mode, payload_state, aocs_wheels_active, comm_active
        )
        self._total_load_w = PowerBudgetPhysics.total_load_w(loads)
        self._net_power_w  = self._solar_power_w - self._total_load_w

        # 3. Battery update
        self.battery.update(self._net_power_w, dt_s, battery_temp_c)

        # 4. Post events
        self._check_battery_events(event_bus, sim_time_s)

        return self.snapshot()

    def snapshot(self) -> EPSState:
        """Return current EPSState without advancing time."""
        return EPSState(
            battery_soc_pct=round(self.battery.soc_pct, 3),
            battery_voltage_v=round(self.battery.voltage_v, 3),
            battery_current_a=round(self.battery.current_a, 3),
            battery_temperature_c=round(self.battery.temperature_c, 2),
            solar_power_w=round(self._solar_power_w, 2),
            total_load_w=round(self._total_load_w, 2),
            net_power_w=round(self._net_power_w, 2),
            bus_voltage_v=round(self.battery.voltage_v, 3),
            solar_panel_deploy_pct=self.solar.deploy_pct,
            charging=self.battery.charging,
        )

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    def _check_battery_events(self, event_bus: EventBus, sim_time_s: float) -> None:
        soc = self.battery.soc_pct
        prev = self._prev_soc

        if soc < BATTERY_CRITICAL_THRESHOLD and prev >= BATTERY_CRITICAL_THRESHOLD:
            event_bus.post(EventType.BATTERY_CRITICAL, "EPS", sim_time_s,
                           f"Battery SOC critically low: {soc:.1f}%")
        elif soc < BATTERY_LOW_THRESHOLD and prev >= BATTERY_LOW_THRESHOLD:
            event_bus.post(EventType.BATTERY_LOW, "EPS", sim_time_s,
                           f"Battery SOC low: {soc:.1f}%")
        elif soc >= BATTERY_FULL_THRESHOLD and prev < BATTERY_FULL_THRESHOLD:
            event_bus.post(EventType.BATTERY_FULL, "EPS", sim_time_s,
                           f"Battery fully charged: {soc:.1f}%")
