"""
Power budget physics for ASTRA-01 Electrical Power Subsystem.

Physical relationships modelled:
  - Solar array power: P_solar = P_max * cos(θ) * deploy_pct * (1 - eclipse)
  - Net power: P_net = P_solar - P_load
  - Battery charge rate: dSOC/dt = (P_net / P_battery_capacity) * efficiency
  - Battery voltage: V = OCV(SOC) - I * R_internal
  - Battery current: I = P_net / V_bus (positive = charging)
"""
from __future__ import annotations

import math
from typing import List

# ASTRA-01 EPS constants (derived from ISRO small satellite heritage values)
SOLAR_ARRAY_PEAK_POWER_W = 180.0     # Both panels fully deployed, normal incidence [W]
SOLAR_CELL_DEGRADATION = 0.005       # Annual degradation rate [fraction/year] – not time-tracked here
BATTERY_CAPACITY_WH = 40.0           # Li-Ion battery pack capacity [Wh]
BATTERY_CAPACITY_AH = 40.0 / 28.0   # Amp-hours at nominal 28V bus
BATTERY_R_INTERNAL_OHM = 0.15       # Internal resistance [Ω]
BATTERY_CHARGE_EFFICIENCY = 0.92     # Charge round-trip efficiency
BATTERY_DISCHARGE_EFFICIENCY = 0.97  # Discharge efficiency
BUS_VOLTAGE_NOMINAL_V = 28.0         # Regulated bus voltage [V]

# Open-Circuit Voltage (OCV) vs SOC lookup table for Li-Ion cell (0% → 100%)
# Values scaled to 28V nominal bus
OCV_TABLE = [
    (0.0,   22.5),
    (10.0,  24.0),
    (20.0,  25.2),
    (30.0,  26.0),
    (40.0,  26.8),
    (50.0,  27.3),
    (60.0,  27.8),
    (70.0,  28.1),
    (80.0,  28.4),
    (90.0,  28.7),
    (100.0, 29.2),
]


class PowerBudgetPhysics:
    """Static helpers for EPS power calculations."""

    @staticmethod
    def solar_power_w(
        sun_angle_deg: float,
        deploy_pct: float,
        eclipse: bool,
        degradation_factor: float = 1.0
    ) -> float:
        """
        Compute solar array generated power.

        P = P_max * cos(θ) * (deploy_pct/100) * (1-eclipse) * degradation

        Args:
            sun_angle_deg:     Angle between solar panel normal and Sun direction [°].
            deploy_pct:        Panel deployment percentage [0-100].
            eclipse:           True if in Earth's shadow (zero generation).
            degradation_factor: Cell health factor [0-1], 1=new.

        Returns:
            Generated power in watts.
        """
        if eclipse:
            return 0.0
        cos_theta = math.cos(math.radians(sun_angle_deg))
        cos_theta = max(0.0, cos_theta)  # No negative generation
        return SOLAR_ARRAY_PEAK_POWER_W * cos_theta * (deploy_pct / 100.0) * degradation_factor

    @staticmethod
    def battery_ocv(soc_pct: float) -> float:
        """
        Look up Open-Circuit Voltage from SOC using linear interpolation.

        Args:
            soc_pct: Battery state-of-charge [0-100 %].

        Returns:
            OCV in volts.
        """
        soc_clamped = max(0.0, min(100.0, soc_pct))
        # Linear interpolation through OCV table
        for i in range(len(OCV_TABLE) - 1):
            soc_lo, v_lo = OCV_TABLE[i]
            soc_hi, v_hi = OCV_TABLE[i + 1]
            if soc_lo <= soc_clamped <= soc_hi:
                t = (soc_clamped - soc_lo) / (soc_hi - soc_lo)
                return v_lo + t * (v_hi - v_lo)
        return OCV_TABLE[-1][1] if soc_clamped >= 100.0 else OCV_TABLE[0][1]

    @staticmethod
    def battery_terminal_voltage(soc_pct: float, current_a: float) -> float:
        """
        Compute battery terminal voltage under load.

        Convention: current_a positive = charging, negative = discharging.

        V_terminal = OCV + I * R_internal
          - Charging (I > 0): voltage rises above OCV (back-EMF from charger)
          - Discharging (I < 0): voltage sags below OCV

        Returns:
            Terminal voltage in volts.
        """
        ocv = PowerBudgetPhysics.battery_ocv(soc_pct)
        # current_a positive = charging → voltage above OCV
        # current_a negative = discharging → voltage below OCV
        v_terminal = ocv + current_a * BATTERY_R_INTERNAL_OHM
        return max(20.0, v_terminal)  # Hard floor: cell protection circuit

    @staticmethod
    def battery_current_a(net_power_w: float, bus_voltage_v: float) -> float:
        """
        Compute battery current from net power balance.

        I = P_net / V_bus
        Positive = charging, negative = discharging.
        """
        if bus_voltage_v < 1.0:
            return 0.0
        return net_power_w / bus_voltage_v

    @staticmethod
    def integrate_soc(
        soc_pct: float,
        current_a: float,
        dt_s: float
    ) -> float:
        """
        Advance battery state-of-charge by time step dt_s.

        dSOC/dt = (I / C_Ah) * η * 100 [%/s]

        Args:
            soc_pct:   Current SOC [0-100%].
            current_a: Battery current (+ charge, - discharge).
            dt_s:      Time step in seconds.

        Returns:
            New SOC clamped to [0, 100]%.
        """
        if current_a > 0:
            efficiency = BATTERY_CHARGE_EFFICIENCY
        else:
            efficiency = 1.0 / BATTERY_DISCHARGE_EFFICIENCY  # more energy extracted than ideal

        dsoc_dt = (current_a * efficiency / BATTERY_CAPACITY_AH) * (100.0 / 3600.0)
        new_soc = soc_pct + dsoc_dt * dt_s
        return max(0.0, min(100.0, new_soc))

    @staticmethod
    def subsystem_power_loads(
        mission_mode: str,
        payload_state: str,
        aocs_wheels_active: int,
        comm_active: bool
    ) -> dict:
        """
        Return per-subsystem power loads based on operational state.

        Uses deterministic models based on mode, not random draws.

        Returns:
            Dict of {subsystem: power_draw_watts}
        """
        loads = {
            "obc":         8.0,   # Always on
            "ttc":         5.0 if comm_active else 2.0,
            "aocs_base":   3.0,   # Controller electronics always on
        }

        # Reaction wheel power: ~2W per active wheel (speed-dependent, simplified as constant)
        loads["reaction_wheels"] = 2.0 * max(0, aocs_wheels_active)

        # Payload
        payload_draws = {
            "OFF":      0.0,
            "STANDBY":  8.0,
            "IMAGING":  45.0,
            "DEGRADED": 15.0,
        }
        loads["payload"] = payload_draws.get(payload_state, 0.0)

        # Mission mode adder (heaters, safe mode loads, etc.)
        mode_loads = {
            "INITIALIZING": 5.0,
            "NORMAL":        0.0,
            "PAYLOAD":       2.0,
            "MANEUVER":     12.0,   # Thruster electronics + heaters
            "CONTINGENCY":  -5.0,  # Shed non-essentials
            "SAFE":        -10.0,  # Minimal loads in safe mode
            "RECOVERY":      0.0,
            "DECOMMISSIONING": -15.0,
        }
        loads["mode_adder"] = mode_loads.get(mission_mode, 0.0)

        return loads

    @staticmethod
    def total_load_w(loads: dict) -> float:
        """Sum all load values from subsystem_power_loads dict."""
        return max(0.0, sum(loads.values()))
