"""Orbit-Raising Failure Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class OrbitRaisingFailureScenario(BaseScenario):
    """
    Main propulsion thruster valve stuck CLOSED during ΔV orbit raise burn at t=30s.
    """

    def __init__(self, injection_time_s: float = 30.0) -> None:
        self.injection_time_s = injection_time_s
        self._injected = False

    @property
    def name(self) -> str:
        return "Orbit-Raising Failure"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if not self._injected and sim_time_s >= self.injection_time_s:
            twin.propulsion._thruster_states[0] = "FAULT"
            self._injected = True
