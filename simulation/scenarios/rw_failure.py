"""Reaction Wheel Failure Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class ReactionWheelFailureScenario(BaseScenario):
    """
    Reaction Wheel 2 bearing friction surge at t=30s.
    Friction multiplier surges from 1.0x to 8.0x causing DEGRADED status and pointing error.
    FDIR isolator should execute ISOLATE_RW_02.
    """

    def __init__(self, injection_time_s: float = 30.0) -> None:
        self.injection_time_s = injection_time_s
        self._injected = False

    @property
    def name(self) -> str:
        return "Reaction Wheel Failure"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        if not self._injected and sim_time_s >= self.injection_time_s:
            twin.aocs.reaction_wheels.set_friction_multiplier(1, 8.0)
            self._injected = True
