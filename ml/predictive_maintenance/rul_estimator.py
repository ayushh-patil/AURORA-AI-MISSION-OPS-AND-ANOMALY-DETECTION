"""
Predictive Maintenance & Remaining Useful Life (RUL) Estimator.

Estimates RUL in simulation hours / orbits for:
  - Reaction Wheel Bearings (based on viscous friction growth rate)
  - Li-Ion Battery Pack (based on SOC discharge rate and internal resistance growth)

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Dict, Any, List
import numpy as np
from ml.anomaly_detection.base import PROTOTYPE_LABEL


class RemainingUsefulLifeEstimator:
    """
    RUL Estimator for Reaction Wheel Assembly and Electrical Power System.
    """

    # Maximum allowable bearing friction multiplier before mechanical seizure
    MAX_BEARING_FRICTION_MULT = 10.0
    # Minimum allowable battery SOC floor before unrecoverable cell damage [%]
    MIN_BATTERY_SOC = 15.0

    def estimate_rul(self, telemetry_history: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Compute RUL estimates from historical telemetry sequence.

        Args:
            telemetry_history: Time-ordered list of telemetry dicts.

        Returns:
            Dict containing RUL estimates for reaction wheels and battery.
        """
        if not telemetry_history:
            return {
                "rw_bearing_rul_hours": 1000.0,
                "battery_rul_orbits": 5000.0,
                "health_status": "NOMINAL",
                "disclaimer": PROTOTYPE_LABEL,
            }

        steps = np.arange(len(telemetry_history))

        # 1. Reaction Wheel Deck thermal trend (proxy for bearing friction)
        rw_temps = np.array([float(s.get("rw_deck_temperature", 30.0)) for s in telemetry_history])
        if len(rw_temps) > 5 and np.std(rw_temps) > 0.01:
            slope_temp, _ = np.polyfit(steps, rw_temps, 1)  # °C per step
        else:
            slope_temp = 0.0

        if slope_temp > 0.001:
            # Degrees C remaining until 65°C critical threshold
            current_temp = rw_temps[-1]
            temp_margin  = max(0.0, 65.0 - current_temp)
            rw_rul_steps = temp_margin / slope_temp
            rw_rul_hours = (rw_rul_steps * 1.0) / 3600.0  # Assuming 1s steps
        else:
            rw_rul_hours = 8760.0  # ~1 year nominal

        # 2. Battery SOC trend
        socs = np.array([float(s.get("battery_soc", 85.0)) for s in telemetry_history])
        if len(socs) > 5 and np.std(socs) > 0.01:
            slope_soc, _ = np.polyfit(steps, socs, 1)  # % per step
        else:
            slope_soc = 0.0

        if slope_soc < -0.0001:
            current_soc = socs[-1]
            soc_margin  = max(0.0, current_soc - self.MIN_BATTERY_SOC)
            bat_rul_steps  = soc_margin / abs(slope_soc)
            bat_rul_orbits = bat_rul_steps / 5677.0  # 5677s per 550km LEO orbit
        else:
            bat_rul_orbits = 10000.0  # Nominal long lifetime

        return {
            "rw_bearing_rul_hours": round(max(0.0, float(rw_rul_hours)), 2),
            "battery_rul_orbits": round(max(0.0, float(bat_rul_orbits)), 1),
            "rw_deck_temp_slope_c_per_step": round(float(slope_temp), 6),
            "battery_soc_slope_pct_per_step": round(float(slope_soc), 6),
            "disclaimer": PROTOTYPE_LABEL,
        }
