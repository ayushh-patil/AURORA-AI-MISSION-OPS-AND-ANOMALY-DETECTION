"""Unit and Integration tests for DEMO 02 — Battery Thermal Escalation & Predictive Response."""
import pytest
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.scenarios.demo02_battery_thermal import Demo02Scenario

def test_demo02_initial_nominal_state():
    """Verify DEMO 02 begins with normal battery temperature (~28°C)."""
    twin = ASTRA01DigitalTwin(scenario=Demo02Scenario(heat_start_delay_s=5.0))
    twin.initialize()

    twin.advance_time(1.0)
    temp = twin.thermal.snapshot().battery_c
    assert temp < 32.0

def test_demo02_gradual_thermal_escalation():
    """Verify battery temperature rises continuously after heat_start_delay_s."""
    twin = ASTRA01DigitalTwin(scenario=Demo02Scenario(heat_start_delay_s=2.0, heat_rate_deg_per_s=2.0))
    twin.initialize()
    init_temp = twin.thermal.snapshot().battery_c

    twin.advance_time(10.0)
    elevated_temp = twin.thermal.snapshot().battery_c
    assert elevated_temp > init_temp + 3.0

def test_demo02_thermal_recovery_after_payload_disable():
    """Verify battery temperature recovers after executing DISABLE_PAYLOAD."""
    twin = ASTRA01DigitalTwin(scenario=Demo02Scenario(heat_start_delay_s=2.0, heat_rate_deg_per_s=2.0))
    twin.initialize()

    # Advance past thermal load start
    twin.advance_time(10.0)
    hot_temp = twin.thermal.snapshot().battery_c

    # Disable payload
    twin.apply_command({"command_id": "CMD_PAYLOAD_OFF", "params": {}})

    # Advance physics integration
    twin.advance_time(3.0)
    cooled_temp = twin.thermal.snapshot().battery_c
    assert cooled_temp < hot_temp
