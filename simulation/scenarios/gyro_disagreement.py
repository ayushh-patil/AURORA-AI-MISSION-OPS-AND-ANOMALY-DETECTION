"""Gyro/Sensor Disagreement Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class GyroSensorDisagreementScenario(BaseScenario):
    """
    Gyro Z-axis rate bias offset (+0.08 rad/s) injected at t=30s causing attitude pointing error.
    """

    def __init__(self, injection_time_s: float = 30.0) -> None:
        self.injection_time_s = injection_time_s
        self._injected = False

    @property
    def name(self) -> str:
        return "Gyro/Sensor Disagreement"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if not self._injected and sim_time_s >= self.injection_time_s:
            twin.aocs.gyroscopes.inject_bias(2, 0.08)
            self._injected = True
