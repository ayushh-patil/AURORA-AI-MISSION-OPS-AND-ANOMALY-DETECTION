"""
FDIR Recovery Action Definitions & Safety Specifications.

Provides explicit safety metadata, preconditions, risk levels, and expected results
for every valid spacecraft recovery procedure.

Required recovery actions:
  - ISOLATE_RW_01..04
  - SWITCH_TO_REDUNDANT_SENSOR
  - DISABLE_PAYLOAD
  - ENTER_SAFE_MODE
  - EXIT_SAFE_MODE
  - RECONFIGURE_POWER
  - ABORT_MANEUVER
  - SWITCH_COMMUNICATION_MODE

NO arbitrary commands permitted.
"""
from __future__ import annotations

from typing import Dict, List, Optional
from backend.app.services.fdir.schemas import FDIRActionDef, RiskLevel, AutonomyLevel


# Registry of predefined, safety-validated recovery procedures
ACTION_REGISTRY: Dict[str, FDIRActionDef] = {
    # 1. Reaction Wheel Isolation (RW1 - RW4)
    "ISOLATE_RW_01": FDIRActionDef(
        action_id="ISOLATE_RW_01",
        reason="Isolate Reaction Wheel 1 due to mechanical friction or electrical failure",
        required_conditions=["Active wheel count >= 3", "AOCS mode active"],
        risk_level=RiskLevel.MEDIUM,
        expected_result={"rw1_health": "ISOLATED", "rw1_speed_rpm": 0.0},
        approval_required=False,  # Can execute in CONDITIONAL mode
        command_payload={"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 0}}
    ),
    "ISOLATE_RW_02": FDIRActionDef(
        action_id="ISOLATE_RW_02",
        reason="Isolate Reaction Wheel 2 due to mechanical friction or electrical failure",
        required_conditions=["Active wheel count >= 3", "AOCS mode active"],
        risk_level=RiskLevel.MEDIUM,
        expected_result={"rw2_health": "ISOLATED", "rw2_speed_rpm": 0.0},
        approval_required=False,
        command_payload={"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 1}}
    ),
    "ISOLATE_RW_03": FDIRActionDef(
        action_id="ISOLATE_RW_03",
        reason="Isolate Reaction Wheel 3 due to mechanical friction or electrical failure",
        required_conditions=["Active wheel count >= 3", "AOCS mode active"],
        risk_level=RiskLevel.MEDIUM,
        expected_result={"rw3_health": "ISOLATED", "rw3_speed_rpm": 0.0},
        approval_required=False,
        command_payload={"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 2}}
    ),
    "ISOLATE_RW_04": FDIRActionDef(
        action_id="ISOLATE_RW_04",
        reason="Isolate Reaction Wheel 4 due to mechanical friction or electrical failure",
        required_conditions=["Active wheel count >= 3", "AOCS mode active"],
        risk_level=RiskLevel.MEDIUM,
        expected_result={"rw4_health": "ISOLATED", "rw4_speed_rpm": 0.0},
        approval_required=False,
        command_payload={"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 3}}
    ),

    # 2. Switch to Redundant Sensor
    "SWITCH_TO_REDUNDANT_SENSOR": FDIRActionDef(
        action_id="SWITCH_TO_REDUNDANT_SENSOR",
        reason="Switch to redundant IMU/Gyro unit due to sensor bias or rate anomaly",
        required_conditions=["Redundant Gyro unit available"],
        risk_level=RiskLevel.LOW,
        expected_result={"gyro_bias_cleared": True},
        approval_required=False,
        command_payload={"command_id": "CMD_SENSOR_RECONFIG", "params": {"sensor_unit": "GYRO_B"}}
    ),

    # 3. Disable Payload
    "DISABLE_PAYLOAD": FDIRActionDef(
        action_id="DISABLE_PAYLOAD",
        reason="Power down payload camera due to thermal overload, power deficit, or buffer full",
        required_conditions=["Payload currently powered on"],
        risk_level=RiskLevel.LOW,
        expected_result={"payload_status": "OFF", "payload_power_w": 0.0},
        approval_required=False,
        command_payload={"command_id": "CMD_PAYLOAD_OFF", "params": {}}
    ),

    # 4. Enter Safe Mode
    "ENTER_SAFE_MODE": FDIRActionDef(
        action_id="ENTER_SAFE_MODE",
        reason="Trigger emergency transition to Safe Mode (sun-pointing, minimum power)",
        required_conditions=["Spacecraft operational"],
        risk_level=RiskLevel.HIGH,
        expected_result={"mission_mode": "SAFE", "payload_status": "OFF"},
        approval_required=False,  # Auto-executes under EMERGENCY autonomy
        command_payload={"command_id": "CMD_MODE_CHANGE", "params": {"mode": "SAFE"}}
    ),

    # 5. Exit Safe Mode
    "EXIT_SAFE_MODE": FDIRActionDef(
        action_id="EXIT_SAFE_MODE",
        reason="Recover from Safe Mode back to Nominal operations",
        required_conditions=["Mission mode == SAFE", "Battery SoC > 40%", "No active critical anomalies"],
        risk_level=RiskLevel.HIGH,
        expected_result={"mission_mode": "RECOVERY"},
        approval_required=True,  # Always requires ADVISORY operator approval
        command_payload={"command_id": "CMD_MODE_CHANGE", "params": {"mode": "RECOVERY"}}
    ),

    # 6. Reconfigure Power
    "RECONFIGURE_POWER": FDIRActionDef(
        action_id="RECONFIGURE_POWER",
        reason="Shed non-essential electrical loads to balance power budget",
        required_conditions=["EPS bus operational"],
        risk_level=RiskLevel.MEDIUM,
        expected_result={"total_load_w_reduced": True},
        approval_required=False,
        command_payload={"command_id": "CMD_PAYLOAD_OFF", "params": {}}
    ),

    # 7. Abort Maneuver
    "ABORT_MANEUVER": FDIRActionDef(
        action_id="ABORT_MANEUVER",
        reason="Immediately abort active orbit burn/slew maneuver due to attitude deviation",
        required_conditions=["Maneuver in progress"],
        risk_level=RiskLevel.HIGH,
        expected_result={"thrusters_firing": False, "mission_mode": "NORMAL"},
        approval_required=False,
        command_payload={"command_id": "CMD_MODE_CHANGE", "params": {"mode": "NORMAL"}}
    ),

    # 8. Switch Communication Mode
    "SWITCH_COMMUNICATION_MODE": FDIRActionDef(
        action_id="SWITCH_COMMUNICATION_MODE",
        reason="Switch TT&C transponder to high-gain backup telemetry channel",
        required_conditions=["Transponder operational"],
        risk_level=RiskLevel.LOW,
        expected_result={"downlink_status": "ACTIVE"},
        approval_required=False,
        command_payload={"command_id": "CMD_COMM_CONFIG", "params": {"mode": "HIGH_GAIN"}}
    ),
}


class ActionRegistry:
    """Helper for fetching and validating predefined FDIR actions."""

    @staticmethod
    def get_action(action_id: str) -> Optional[FDIRActionDef]:
        return ACTION_REGISTRY.get(action_id)

    @staticmethod
    def is_valid_action(action_id: str) -> bool:
        return action_id in ACTION_REGISTRY

    @staticmethod
    def list_actions() -> List[str]:
        return list(ACTION_REGISTRY.keys())
