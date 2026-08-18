"""
DEMO 03 Scenario: Orbit-Raising Command Failure & Decision Explainability.

Educational Simulation Disclaimer:
This is an educational simulation inspired by publicly documented spacecraft
anomaly-investigation concepts. It does NOT reproduce any real spacecraft or
its exact engineering implementation.
"""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario
from simulation.state.digital_twin_state import MissionMode

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class Demo03Scenario(BaseScenario):
    """
    DEMO 03 — Orbit-Raising Command Failure & Command-Response Mismatch.

    Timeline:
      0s - 5s  : Orbit-raising preparation pass (Mode = MANEUVER)
      5s       : Orbit-raising burn command sent (CMD_THRUSTER_FIRE)
      5s - 12s : Expected valve response missing (valve remains CLOSED, pressure = 0 bar)
                 Anomaly engine flags COMMAND-RESPONSE MISMATCH (Score = 0.98)
                 Diagnosis: Propulsion latching valve response failure
                 Recommendation: ABORT_MANEUVER
      12s+     : ABORT_MANEUVER executed; spacecraft transitions to SAFE / RECOVERY mode
    """

    def __init__(self, command_delay_s: float = 5.0) -> None:
        self.command_delay_s = command_delay_s
        self.command_sent = False
        self.mismatch_detected = False
        self.abort_executed = False

    @property
    def name(self) -> str:
        return "DEMO 03 — Orbit-Raising Command Failure (Educational Simulation)"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        # Step 1: Set spacecraft mode to MANEUVER for orbit-raising preparation
        if sim_time_s >= 0.0 and twin._mode.value == "NORMAL" and not self.abort_executed:
            twin._mode = MissionMode.MANEUVER

        # Step 2: Simulate command sent at command_delay_s
        if not self.command_sent and sim_time_s >= self.command_delay_s:
            self.command_sent = True

        # Step 3: Propulsion valve remains stuck CLOSED during maneuver burn command
        if self.command_sent and not self.abort_executed:
            self.mismatch_detected = True
            twin.propulsion._thruster_states[0] = "FAULT"
            twin.propulsion._fuel_kg = twin.propulsion._fuel_kg

        # Step 4: Check if ABORT_MANEUVER command executed
        if twin._mode.value in ("SAFE", "RECOVERY") or self.abort_executed:
            self.abort_executed = True
            twin.propulsion._thruster_states[0] = "IDLE"
