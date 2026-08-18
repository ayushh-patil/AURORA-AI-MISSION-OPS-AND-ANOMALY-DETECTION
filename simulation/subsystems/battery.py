"""
Li-Ion battery model for ASTRA-01 EPS.

Models:
  - SOC integration from current
  - OCV → terminal voltage under load
  - I²R thermal heating
  - Peukert-like capacity derating at high discharge rates
"""
from __future__ import annotations

from simulation.physics.power_budget import (
    PowerBudgetPhysics,
    BATTERY_CAPACITY_AH,
    BATTERY_R_INTERNAL_OHM,
    BUS_VOLTAGE_NOMINAL_V,
)


class BatteryModel:
    """
    Li-Ion battery pack model.

    State:
      soc_pct         [0-100] State-of-charge
      voltage_v       Terminal voltage
      current_a       Charge (+) / discharge (−) current
      temperature_c   Cell temperature (coupled to thermal subsystem)
    """

    def __init__(self, initial_soc_pct: float = 85.0, initial_temp_c: float = 20.0) -> None:
        self._soc_pct     = initial_soc_pct
        self._voltage_v   = PowerBudgetPhysics.battery_ocv(initial_soc_pct)
        self._current_a   = 0.0
        self._temperature_c = initial_temp_c

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self, soc_pct: float = 85.0, temp_c: float = 20.0) -> None:
        self._soc_pct     = soc_pct
        self._voltage_v   = PowerBudgetPhysics.battery_ocv(soc_pct)
        self._current_a   = 0.0
        self._temperature_c = temp_c

    def update(self, net_power_w: float, dt_s: float, battery_temp_c: float) -> None:
        """
        Advance battery state by dt_s seconds given net power balance.

        Args:
            net_power_w:    P_solar - P_load. Positive = surplus (charges battery).
            dt_s:           Time step in seconds.
            battery_temp_c: Battery temperature from thermal subsystem.
        """
        self._temperature_c = battery_temp_c

        # Temperature derating: capacity reduces at cold temperatures
        temp_factor = self._temperature_derating(battery_temp_c)

        # Compute current
        bus_v = max(BUS_VOLTAGE_NOMINAL_V - 2.0, self._voltage_v)
        self._current_a = PowerBudgetPhysics.battery_current_a(net_power_w, bus_v)

        # Apply capacity derating for discharge
        effective_current = self._current_a * temp_factor if self._current_a < 0 else self._current_a

        # Integrate SOC
        self._soc_pct = PowerBudgetPhysics.integrate_soc(
            self._soc_pct, effective_current, dt_s
        )

        # Update terminal voltage
        self._voltage_v = PowerBudgetPhysics.battery_terminal_voltage(
            self._soc_pct, self._current_a
        )

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def soc_pct(self) -> float:
        return self._soc_pct

    @property
    def voltage_v(self) -> float:
        return self._voltage_v

    @property
    def current_a(self) -> float:
        return self._current_a

    @property
    def temperature_c(self) -> float:
        return self._temperature_c

    @property
    def charging(self) -> bool:
        return self._current_a > 0.0

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    @staticmethod
    def _temperature_derating(temp_c: float) -> float:
        """
        Capacity derating factor based on battery temperature.

        Li-Ion cells perform worse at cold temperatures.
        Above 10°C: full capacity (factor=1.0).
        At -20°C: ~70% capacity.
        """
        if temp_c >= 10.0:
            return 1.0
        elif temp_c >= -20.0:
            # Linear interpolation: 1.0 at 10°C, 0.70 at -20°C
            return 1.0 - (10.0 - temp_c) / (30.0) * 0.30
        else:
            return 0.60  # Floor
