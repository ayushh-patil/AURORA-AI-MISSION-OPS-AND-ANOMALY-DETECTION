"""Battery Thermal Escalation Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class BatteryThermalEscalationScenario(BaseScenario):
    """
    Thermal runaway heating injected on battery pack at t=30s.
    Battery temperature exceeds 45°C triggering THERMAL_FAULT and Safe Mode entry.
    """

    def __init__(self, injection_time_s: float = 30.0) -> None:
        self.injection_time_s = injection_time_s

    @property
    def name(self) -> str:
        return "Battery Thermal Escalation"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if sim_time_s >= self.injection_time_s:
            # Inject continuous heat on battery node (index 1)
            twin.thermal.inject_heat(1, 1.5)
