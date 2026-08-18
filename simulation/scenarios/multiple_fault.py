"""Multiple Fault Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class MultipleFaultScenario(BaseScenario):
    """
    Cascading multiple fault: RW-02 bearing friction at t=30s + Battery overheating at t=60s.
    """

    def __init__(self, rw_time_s: float = 30.0, thermal_time_s: float = 60.0) -> None:
        self.rw_time_s = rw_time_s
        self.thermal_time_s = thermal_time_s
        self._rw_injected = False

    @property
    def name(self) -> str:
        return "Multiple Fault"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if not self._rw_injected and sim_time_s >= self.rw_time_s:
            twin.aocs.reaction_wheels.set_friction_multiplier(1, 8.0)
            self._rw_injected = True

        if sim_time_s >= self.thermal_time_s:
            twin.thermal.inject_heat(1, 1.5)
