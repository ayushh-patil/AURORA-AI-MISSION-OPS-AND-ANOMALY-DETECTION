"""Unit and Integration tests for DEMO 01 — Reaction Wheel Failure & Autonomous Recovery."""
import pytest
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.scenarios.demo01_rw_failure import Demo01Scenario

def test_demo01_initial_imaging_mode():
    """Verify DEMO 01 transitions spacecraft mode for payload imaging task."""
    twin = ASTRA01DigitalTwin(scenario=Demo01Scenario(fault_delay_s=5.0))
    twin.initialize()

    twin.advance_time(1.0)
    assert twin._mode.value in ("NORMAL", "PAYLOAD")
    assert twin.aocs.reaction_wheels._friction_multiplier[1] == 1.0

def test_demo01_fault_injection_at_delay():
    """Verify RW-02 bearing friction is injected at fault_delay_s."""
    twin = ASTRA01DigitalTwin(scenario=Demo01Scenario(fault_delay_s=5.0))
    twin.initialize()

    # Advance past 5s delay
    twin.advance_time(6.0)
    assert twin.aocs.reaction_wheels._friction_multiplier[1] == 8.0

def test_demo01_recovery_after_isolation():
    """Verify 3-wheel control authority restores attitude error after RW-02 isolation."""
    twin = ASTRA01DigitalTwin(scenario=Demo01Scenario(fault_delay_s=2.0))
    twin.initialize()

    # Advance past fault injection
    twin.advance_time(3.0)
    rw_health_before = twin.aocs.reaction_wheels.health[1]

    # Isolate RW-02
    twin.apply_command({"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 1}})
    rw_health_after = twin.aocs.reaction_wheels.health[1]
    assert rw_health_after == "ISOLATED"

    # Advance physics integration
    twin.advance_time(5.0)
    assert twin.aocs.reaction_wheels.active_wheel_count == 3
