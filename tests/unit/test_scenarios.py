"""Unit and Integration tests for ASTRA Simulation Lab Scenarios and Fault Injections."""
import pytest
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.scenarios.registry import get_scenario_metadata_list, instantiate_scenario
from simulation.scenarios.rw_failure import ReactionWheelFailureScenario
from simulation.scenarios.battery_thermal import BatteryThermalEscalationScenario
from simulation.scenarios.comm_loss import CommunicationLossScenario
from simulation.scenarios.gyro_disagreement import GyroSensorDisagreementScenario
from simulation.scenarios.orbit_raising_failure import OrbitRaisingFailureScenario
from simulation.scenarios.payload_power_crisis import PayloadPowerCrisisScenario
from simulation.scenarios.multiple_fault import MultipleFaultScenario
from simulation.scenarios.custom_fault import CustomFaultScenario

def test_scenario_registry_metadata():
    """Verify all 8 predefined scenarios are registered with full metadata."""
    metadata_list = get_scenario_metadata_list()
    assert len(metadata_list) == 8
    scenario_ids = [s["id"] for s in metadata_list]
    assert "NORMAL_MISSION" in scenario_ids
    assert "REACTION_WHEEL_FAILURE" in scenario_ids
    assert "BATTERY_THERMAL_ESCALATION" in scenario_ids
    assert "COMMUNICATION_LOSS" in scenario_ids
    assert "GYRO_DISAGREEMENT" in scenario_ids
    assert "ORBIT_RAISING_FAILURE" in scenario_ids
    assert "PAYLOAD_POWER_CRISIS" in scenario_ids
    assert "MULTIPLE_FAULT" in scenario_ids

def test_rw_failure_scenario():
    """Verify RW failure scenario surges bearing friction at t=30s."""
    twin = ASTRA01DigitalTwin(scenario=ReactionWheelFailureScenario(injection_time_s=10.0))
    twin.initialize()

    # Advance before injection
    state_before = twin.advance_time(5.0)
    assert twin.aocs.reaction_wheels._friction_multiplier[1] == 1.0

    # Advance past injection (t=10s)
    state_after = twin.advance_time(10.0)
    assert twin.aocs.reaction_wheels._friction_multiplier[1] == 8.0

def test_battery_thermal_scenario():
    """Verify battery thermal escalation scenario heats battery pack."""
    twin = ASTRA01DigitalTwin(scenario=BatteryThermalEscalationScenario(injection_time_s=5.0))
    twin.initialize()
    init_temp = twin.thermal.snapshot().battery_c

    twin.advance_time(10.0)
    heated_temp = twin.thermal.snapshot().battery_c
    assert heated_temp > init_temp

def test_comm_loss_scenario():
    """Verify communication loss scenario turns off transponder."""
    twin = ASTRA01DigitalTwin(scenario=CommunicationLossScenario(injection_time_s=5.0))
    twin.initialize()
    assert twin.comm._transponder_on is True

    twin.advance_time(10.0)
    assert twin.comm._transponder_on is False

def test_custom_interactive_fault_injection():
    """Verify custom fault injection alters Digital Twin physics state directly."""
    twin = ASTRA01DigitalTwin()
    twin.initialize()

    twin.inject_custom_fault(
        subsystem="AOCS",
        component="RW_2",
        fault_type="sudden failure",
        severity="CRITICAL",
        start_time_s=0.0
    )

    twin.tick()
    rw_health = twin.aocs.reaction_wheels.health
    assert rw_health[1] in ("DEGRADED", "FAILED", "ISOLATED")
