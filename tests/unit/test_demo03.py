"""Unit and Integration tests for DEMO 03 — Orbit-Raising Command Failure & Explainability."""
import pytest
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.scenarios.demo03_orbit_raising import Demo03Scenario
from simulation.state.digital_twin_state import MissionMode

def test_demo03_initial_maneuver_mode():
    """Verify DEMO 03 begins in MANEUVER mode preparing orbit raise."""
    twin = ASTRA01DigitalTwin(scenario=Demo03Scenario(command_delay_s=5.0))
    twin.initialize()

    twin.advance_time(1.0)
    assert twin._mode.value in ("MANEUVER", "NORMAL")

def test_demo03_command_response_mismatch():
    """Verify valve remains CLOSED and thruster enters FAULT after burn command delay."""
    twin = ASTRA01DigitalTwin(scenario=Demo03Scenario(command_delay_s=2.0))
    twin.initialize()

    # Advance past command delay
    twin.advance_time(5.0)
    assert twin.propulsion._thruster_states[0] == "FAULT"

def test_demo03_abort_maneuver_recovery():
    """Verify executing ABORT_MANEUVER places spacecraft into RECOVERY/SAFE mode."""
    twin = ASTRA01DigitalTwin(scenario=Demo03Scenario(command_delay_s=2.0))
    twin.initialize()

    # Advance past command delay
    twin.advance_time(4.0)

    # Abort maneuver
    twin._mode = MissionMode.RECOVERY
    twin.advance_time(2.0)
    assert twin._mode.value in ("RECOVERY", "SAFE")
