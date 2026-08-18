"""Scenario Registry & Metadata Provider for ASTRA Simulation Lab."""
from __future__ import annotations
from typing import Dict, Any, List, Type

from simulation.scenarios.base_scenario import BaseScenario
from simulation.scenarios.nominal import NominalScenario
from simulation.scenarios.rw_failure import ReactionWheelFailureScenario
from simulation.scenarios.battery_thermal import BatteryThermalEscalationScenario
from simulation.scenarios.comm_loss import CommunicationLossScenario
from simulation.scenarios.gyro_disagreement import GyroSensorDisagreementScenario
from simulation.scenarios.orbit_raising_failure import OrbitRaisingFailureScenario
from simulation.scenarios.payload_power_crisis import PayloadPowerCrisisScenario
from simulation.scenarios.multiple_fault import MultipleFaultScenario
from simulation.scenarios.custom_fault import CustomFaultScenario

SCENARIO_METADATA: List[Dict[str, Any]] = [
    {
        "id": "NORMAL_MISSION",
        "name": "Normal Mission",
        "class": NominalScenario,
        "description": "Baseline nominal Sun-Synchronous LEO Earth observation operations. All subsystems nominal.",
        "initial_state": {"mode": "NORMAL", "battery_soc": 100.0, "rw_speeds": [1500, 1500, 1500, 1500], "temps_c": 22.0},
        "mission_objective": "Execute continuous optical imaging payload passes over target ground stations.",
        "fault_injection_time": "None (t=0s)",
        "fault_type": "None (Nominal Operations)",
        "expected_telemetry_behaviour": "All telemetry metrics within standard engineering thresholds.",
        "expected_anomaly": "NONE (Nominal)",
        "expected_diagnosis": "All subsystems healthy (100% overall health index).",
        "expected_fdir_action": "NO_ACTION",
        "expected_recovery": "Nominal operations maintained.",
        "mission_outcome": "PASS (100% mission objectives achieved)."
    },
    {
        "id": "REACTION_WHEEL_FAILURE",
        "name": "Reaction Wheel Failure",
        "class": ReactionWheelFailureScenario,
        "description": "Elevated bearing friction on Reaction Wheel 2 causing rotor speed degradation and attitude pointing error.",
        "initial_state": {"mode": "NORMAL", "rw2_health": "HEALTHY", "rw_speeds": [1500, 1500, 1500, 1500]},
        "mission_objective": "Maintain attitude control stability under reaction wheel degradation.",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "gradual degradation (RW-02 bearing friction 8.0x surge)",
        "expected_telemetry_behaviour": "rw2_current surges > 0.08A, rw2_health shifts to DEGRADED, attitude_error exceeds 2.0°.",
        "expected_anomaly": "REACTION_WHEEL_FAULT (Isolation Forest anomaly score > 0.75)",
        "expected_diagnosis": "RW-02 mechanical bearing friction elevation.",
        "expected_fdir_action": "ISOLATE_RW_02",
        "expected_recovery": "RW-02 isolated and powered off (0 RPM). Momentum redistributed across remaining 3 wheels.",
        "mission_outcome": "RECOVERED (3-wheel pyramid control authority preserved)."
    },
    {
        "id": "BATTERY_THERMAL_ESCALATION",
        "name": "Battery Thermal Escalation",
        "class": BatteryThermalEscalationScenario,
        "description": "Thermal runaway heating on battery pack during eclipse transition.",
        "initial_state": {"mode": "NORMAL", "battery_temp_c": 20.0, "battery_soc": 95.0},
        "mission_objective": "Protect battery pack from critical thermal degradation (>55°C).",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "overheating (+1.5°C/s continuous thermal rise)",
        "expected_telemetry_behaviour": "battery_temperature exceeds 45°C warning and 55°C critical threshold.",
        "expected_anomaly": "THERMAL_FAULT",
        "expected_diagnosis": "Battery thermal runaway during high charge rate.",
        "expected_fdir_action": "DISABLE_PAYLOAD and ENTER_SAFE_MODE",
        "expected_recovery": "Payload power shed to 0W. Spacecraft slews to safe sun-pointing thermal posture.",
        "mission_outcome": "SAFE_MODE (Spacecraft saved from thermal destruction)."
    },
    {
        "id": "COMMUNICATION_LOSS",
        "name": "Communication Loss",
        "class": CommunicationLossScenario,
        "description": "Transponder RF power loss during ground station pass causing link blackout.",
        "initial_state": {"mode": "NORMAL", "link_state": "ACTIVE", "signal_strength": -85.0},
        "mission_objective": "Maintain autonomous mission safety during uplink/downlink blackout.",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "communication loss (Transponder RF power fail)",
        "expected_telemetry_behaviour": "uplink_status = NO_SIGNAL, downlink_status = NO_LINK, snr = 0 dB.",
        "expected_anomaly": "COMMUNICATION_FAULT",
        "expected_diagnosis": "Primary TT&C transponder power stage loss.",
        "expected_fdir_action": "SWITCH_COMMUNICATION_MODE (Secondary Omni Transponder)",
        "expected_recovery": "Omni transponder activated; emergency telemetry beacon restored.",
        "mission_outcome": "RECOVERED (Beacon link re-established)."
    },
    {
        "id": "GYRO_DISAGREEMENT",
        "name": "Gyro/Sensor Disagreement",
        "class": GyroSensorDisagreementScenario,
        "description": "IMU Gyro Z-axis rate bias offset (+0.08 rad/s) causing attitude estimator divergence.",
        "initial_state": {"mode": "NORMAL", "gyro_bias": [0.0, 0.0, 0.0]},
        "mission_objective": "Isolate biased rate gyro and preserve pointing accuracy.",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "gyro disagreement (Z-axis rate bias +0.08 rad/s)",
        "expected_telemetry_behaviour": "gyro_z reads +0.08 rad/s bias offset, attitude_error spikes.",
        "expected_anomaly": "SENSOR_BIAS / GYRO_FAULT",
        "expected_diagnosis": "IMU Gyro Z channel sensor bias divergence.",
        "expected_fdir_action": "SWITCH_TO_REDUNDANT_SENSOR",
        "expected_recovery": "AOCS estimator switches rate sensing to redundant Star Tracker unit.",
        "mission_outcome": "RECOVERED (Nadir pointing restored)."
    },
    {
        "id": "ORBIT_RAISING_FAILURE",
        "name": "Orbit-Raising Failure",
        "class": OrbitRaisingFailureScenario,
        "description": "Main propulsion thruster valve stuck CLOSED during ΔV orbit raising maneuver.",
        "initial_state": {"mode": "MANEUVER", "thruster_status": "STANDBY", "fuel_remaining": 25.0},
        "mission_objective": "Safely abort ΔV maneuver upon propulsion valve failure.",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "valve response failure (Thruster 01 valve stuck CLOSED)",
        "expected_telemetry_behaviour": "thruster_status = FAULT, total_dv_applied halts.",
        "expected_anomaly": "PROPULSION_FAULT",
        "expected_diagnosis": "Monopropellant thruster main feed valve failure.",
        "expected_fdir_action": "ABORT_MANEUVER",
        "expected_recovery": "Maneuver burn aborted. Propulsion valves isolated and safe state commanded.",
        "mission_outcome": "ABORTED (Orbit raise burn cancelled safely)."
    },
    {
        "id": "PAYLOAD_POWER_CRISIS",
        "name": "Payload Power Crisis",
        "class": PayloadPowerCrisisScenario,
        "description": "Optical payload camera power draw surge (120W) overloading EPS bus.",
        "initial_state": {"mode": "PAYLOAD", "payload_power": 45.0, "bus_voltage": 28.0},
        "mission_objective": "Protect EPS main power bus from undervoltage trip.",
        "fault_injection_time": "t = 30.0s",
        "fault_type": "current increase (Payload power draw surge to 120W)",
        "expected_telemetry_behaviour": "bus_voltage sags below 22V, total_load_w exceeds solar generation.",
        "expected_anomaly": "POWER_FAULT",
        "expected_diagnosis": "Payload camera electronics short-circuit / overload.",
        "expected_fdir_action": "DISABLE_PAYLOAD",
        "expected_recovery": "Payload power circuit breaker opened (0W draw). Bus voltage recovers to 28V.",
        "mission_outcome": "RECOVERED (Main bus stabilized)."
    },
    {
        "id": "MULTIPLE_FAULT",
        "name": "Multiple Fault",
        "class": MultipleFaultScenario,
        "description": "Compound cascading scenario: RW-02 friction at t=30s followed by Battery overheating at t=60s.",
        "initial_state": {"mode": "NORMAL", "all_systems": "NOMINAL"},
        "mission_objective": "Handle multi-subsystem compound failure safely.",
        "fault_injection_time": "t = 30.0s (RW-02) & t = 60.0s (Battery Thermal)",
        "fault_type": "reaction wheel instability & overheating",
        "expected_telemetry_behaviour": "rw2_health = DEGRADED at t=30s, battery_temperature > 55°C at t=60s.",
        "expected_anomaly": "REACTION_WHEEL_FAULT followed by THERMAL_FAULT",
        "expected_diagnosis": "Compound AOCS and Thermal subsystem failure.",
        "expected_fdir_action": "ISOLATE_RW_02 then ENTER_SAFE_MODE",
        "expected_recovery": "RW-02 isolated at t=30s. Spacecraft enters Safe Mode at t=60s.",
        "mission_outcome": "SAFE_MODE (Multiple fault emergency containment successful)."
    }
]

def get_scenario_metadata_list() -> List[Dict[str, Any]]:
    """Return clean list of scenario metadata (excluding raw class pointers)."""
    result = []
    for item in SCENARIO_METADATA:
        clean_item = dict(item)
        clean_item.pop("class", None)
        result.append(clean_item)
    return result

def instantiate_scenario(scenario_id: str) -> BaseScenario:
    """Instantiate concrete scenario class by scenario_id string."""
    scenario_id_upper = scenario_id.upper()
    for item in SCENARIO_METADATA:
        if item["id"] == scenario_id_upper or item["name"].upper() == scenario_id_upper:
            cls = item["class"]
            return cls()
    return NominalScenario()
