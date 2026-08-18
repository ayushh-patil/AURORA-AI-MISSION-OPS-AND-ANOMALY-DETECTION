"""Payload Power Crisis Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class PayloadPowerCrisisScenario(BaseScenario):
    """
    Payload power draw surge (120W overloading power bus) injected at t=30s.
    """

    def __init__(self, injection_time_s: float = 30.0) -> None:
        self.injection_time_s = injection_time_s
        self._injected = False

    @property
    def name(self) -> str:
        return "Payload Power Crisis"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if not self._injected and sim_time_s >= self.injection_time_s:
            twin.payload._power_draw_w = 120.0
            twin.payload._power_state = "DEGRADED"
            self._injected = True
