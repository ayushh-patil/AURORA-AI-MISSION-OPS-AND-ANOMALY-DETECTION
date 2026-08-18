"""Unit and Integration tests for DEMO 04 — Redundant Sensor Disagreement & FDI Isolation."""
import pytest
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.scenarios.demo04_sensor_disagreement import Demo04Scenario

def test_demo04_initial_nominal_residuals():
    """Verify DEMO 04 begins with nominal residual pair metrics (< 0.05 m/s²)."""
    twin = ASTRA01DigitalTwin(scenario=Demo04Scenario(fault_delay_s=5.0))
    twin.initialize()

    twin.advance_time(1.0)
    residuals = twin._scenario.get_residuals()
    assert residuals["r_ab"] < 0.05
    assert residuals["r_bc"] < 0.05
    assert residuals["r_ca"] < 0.05

def test_demo04_residual_spike_on_sensor_c_fault():
    """Verify r_BC and r_CA spike above threshold (0.50 m/s²) when Sensor C fault is injected."""
    twin = ASTRA01DigitalTwin(scenario=Demo04Scenario(fault_delay_s=2.0))
    twin.initialize()

    twin.advance_time(4.0)
    residuals = twin._scenario.get_residuals()
    assert residuals["r_ab"] < 0.05
    assert residuals["r_bc"] > 0.50
    assert residuals["r_ca"] > 0.50

def test_demo04_reconfiguration_isolates_sensor_c():
    """Verify executing reconfigure marks Sensor C as ISOLATED and clears attitude error."""
    twin = ASTRA01DigitalTwin(scenario=Demo04Scenario(fault_delay_s=2.0))
    twin.initialize()

    twin.advance_time(4.0)
    twin._scenario.reconfigured = True
    twin.advance_time(2.0)
    assert twin._scenario.status_c == "ISOLATED"
    assert twin._get_aocs_snapshot().attitude_error_deg < 1.0
