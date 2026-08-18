"""
Unit tests for TelemetryPacket.

Verifies:
  1. TelemetryPacket.from_digital_twin_state() maps all required fields
  2. No fields are None, NaN, or uninitialized
  3. Power, thermal, AOCS, comm, propulsion, orbit, payload, and OBC fields match Digital Twin state
  4. Packet serialises cleanly to JSON
"""
import math
import json
import pytest

from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.telemetry.packet import TelemetryPacket


@pytest.fixture
def initialized_twin() -> ASTRA01DigitalTwin:
    twin = ASTRA01DigitalTwin(tick_dt_s=0.1)
    twin.initialize()
    return twin


def test_telemetry_packet_creation(initialized_twin):
    state = initialized_twin.state
    packet = TelemetryPacket.from_digital_twin_state(state)

    # Basic metadata
    assert packet.satellite_id == "ASTRA-01"
    assert packet.mission_mode == "NORMAL"
    assert packet.sim_time_s == state.sim_time_s

    # Power metrics
    assert packet.battery_voltage == state.eps.battery_voltage_v
    assert packet.battery_soc == state.eps.battery_soc_pct
    assert packet.solar_power_w == state.eps.solar_power_w
    assert packet.total_load_w == state.eps.total_load_w

    # Thermal metrics
    assert packet.battery_temperature == state.thermal.battery_c
    assert packet.obc_temperature == state.thermal.obc_c
    assert packet.payload_temperature == state.thermal.payload_c
    assert packet.electronics_temperature == state.thermal.avionics_c

    # AOCS metrics
    assert packet.quaternion_w == state.aocs.quaternion[0]
    assert packet.rw1_speed == state.aocs.reaction_wheel_speeds_rpm[0]
    assert packet.rw1_health == state.aocs.reaction_wheel_health[0]

    # Comm metrics
    assert packet.signal_strength == state.comm.signal_strength_dbm
    assert packet.snr == state.comm.snr_db

    # Propulsion metrics
    assert packet.fuel_remaining == state.propulsion.fuel_mass_kg
    assert packet.fuel_pct == state.propulsion.fuel_pct
    assert packet.fuel_pressure > 0

    # Orbit metrics
    assert packet.altitude == state.orbit.altitude_km
    assert packet.inclination == state.orbit.inclination_deg

    # Payload & OBC
    assert packet.payload_status == state.payload.power_state
    assert packet.cpu_load_pct == state.obc.cpu_load_pct
    assert packet.overall_health_pct == state.overall_health_pct


def test_telemetry_packet_no_nan_or_none(initialized_twin):
    state = initialized_twin.state
    packet = TelemetryPacket.from_digital_twin_state(state)
    data_dict = packet.model_dump()

    for k, v in data_dict.items():
        assert v is not None, f"Field '{k}' is None"
        if isinstance(v, float):
            assert not math.isnan(v), f"Field '{k}' is NaN"
            assert not math.isinf(v), f"Field '{k}' is Inf"


def test_telemetry_packet_json_serializable(initialized_twin):
    state = initialized_twin.state
    packet = TelemetryPacket.from_digital_twin_state(state)
    dumped_json = json.dumps(packet.model_dump())
    assert len(dumped_json) > 100
    loaded = json.loads(dumped_json)
    assert loaded["satellite_id"] == "ASTRA-01"
