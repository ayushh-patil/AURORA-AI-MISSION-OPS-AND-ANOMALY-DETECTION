"""
DEMO 04 Scenario: Redundant Sensor Disagreement & Fault Isolation (FDI).

Educational Simulation Disclaimer:
This is an educational simulation inspired by publicly documented spacecraft
FDI (Fault Detection and Isolation) concepts. It does NOT reproduce any real
spacecraft or its exact engineering implementation.
"""
from __future__ import annotations
from typing import TYPE_CHECKING, Dict
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class Demo04Scenario(BaseScenario):
    """
    DEMO 04 — Redundant Sensor Disagreement & FDI Voting Isolation.

    Timeline:
      0s - 5s  : Nominal triple-redundant sensing (Sensors A, B, C agree within 0.02 m/s²)
      5s       : Sensor C bias anomaly injected (+4.85 m/s²)
      5s - 10s : Residual calculation engine flags r_BC = 4.86, r_CA = 4.85 (> threshold 0.50 m/s²)
                 Majority voting isolates Sensor C as faulty outlier
                 Attitude controller experiences minor jitter from corrupted raw estimation
      10s+     : SWITCH_TO_REDUNDANT_SENSOR executed; control loop switches to healthy pair (A, B)
                 Attitude jitter resolves; 100% estimation accuracy recovered
    """

    def __init__(self, fault_delay_s: float = 5.0, bias_magnitude_ms2: float = 4.85) -> None:
        self.fault_delay_s = fault_delay_s
        self.bias_magnitude_ms2 = bias_magnitude_ms2
        self.fault_injected = False
        self.reconfigured = False

        # Simulated 3-channel redundant accelerometer outputs [m/s²]
        self.sensor_a_ms2 = 0.02
        self.sensor_b_ms2 = 0.01
        self.sensor_c_ms2 = 0.02

        # Status strings
        self.status_a = "HEALTHY"
        self.status_b = "HEALTHY"
        self.status_c = "HEALTHY"

    @property
    def name(self) -> str:
        return "DEMO 04 — Redundant Sensor Disagreement (Educational Simulation)"

    def get_residuals(self) -> Dict[str, float]:
        """Calculate pairwise residual metrics between redundant sensors."""
        r_ab = abs(self.sensor_a_ms2 - self.sensor_b_ms2)
        r_bc = abs(self.sensor_b_ms2 - self.sensor_c_ms2)
        r_ca = abs(self.sensor_c_ms2 - self.sensor_a_ms2)
        return {
            "r_ab": round(r_ab, 4),
            "r_bc": round(r_bc, 4),
            "r_ca": round(r_ca, 4),
        }

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        # Step 1: Nominal baseline noise
        import math
        noise = 0.01 * math.sin(sim_time_s * 2.0)
        self.sensor_a_ms2 = round(0.02 + noise, 4)
        self.sensor_b_ms2 = round(0.01 + noise * 0.9, 4)

        # Step 2: Inject bias fault into Sensor C at fault_delay_s
        if sim_time_s >= self.fault_delay_s and not self.reconfigured:
            self.fault_injected = True
            self.status_c = "SUSPECT"
            self.sensor_c_ms2 = round(0.02 + noise + self.bias_magnitude_ms2, 4)

            # Induce minor attitude jitter on spacecraft during disagreement
            twin.aocs._attitude_error_deg = min(2.5, 0.2 + 0.4 * abs(math.sin(sim_time_s * 5.0)))
        elif not self.fault_injected:
            self.sensor_c_ms2 = round(0.02 + noise, 4)

        # Step 3: Post reconfiguration state
        if self.reconfigured:
            self.status_c = "ISOLATED"
            # Control estimation uses healthy pair (A, B)
            twin.aocs._attitude_error_deg = max(0.05, twin.aocs._attitude_error_deg * 0.9)
