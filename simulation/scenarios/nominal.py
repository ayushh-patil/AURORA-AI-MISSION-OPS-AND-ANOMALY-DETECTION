"""
Nominal operation scenario for ASTRA-01.

No fault injections. The spacecraft operates normally in LEO,
cycling through daylight and eclipse, with standard nadir pointing.
This is the default scenario for all simulation runs.
"""
from __future__ import annotations

from typing import TYPE_CHECKING

from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin


class NominalScenario(BaseScenario):
    """
    Nominal LEO Sun-Synchronous operations.

    No fault injections. Spacecraft runs its standard operational loop:
      - Nadir pointing during NORMAL mode
      - Standard EPS cycling through eclipse/daylight
      - Payload operations when mission mode = PAYLOAD
      - Standard thermal cycling

    This scenario is used for:
      - Baseline behaviour validation
      - Unit test determinism checks
      - Default boot state after reset
    """

    @property
    def name(self) -> str:
        return "NominalScenario"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        """
        No fault injection in nominal scenario.

        The digital twin advances all physics naturally with no external perturbation.
        """
        pass  # Intentionally empty: nominal operations need no injection
