"""Base scenario abstract class for ASTRA simulation scenarios."""
from __future__ import annotations

from abc import ABC, abstractmethod
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin


class BaseScenario(ABC):
    """
    Abstract base class for simulation scenarios.

    A scenario is a callable that injects state changes into the digital twin
    at specific simulation times. It is called once per tick by the twin.

    Scenarios must NOT use random values. All injections must be deterministic
    (triggered by sim_time thresholds or state conditions).
    """

    @abstractmethod
    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        """
        Apply scenario-specific state changes to the digital twin.

        Called once per tick. Implementations should check sim_time_s
        to gate their injections deterministically.

        Args:
            twin:       The live ASTRA-01 digital twin instance.
            sim_time_s: Current simulation time in seconds.
        """
        ...

    @property
    def name(self) -> str:
        """Human-readable scenario name."""
        return self.__class__.__name__

    def __repr__(self) -> str:
        return f"<Scenario: {self.name}>"
