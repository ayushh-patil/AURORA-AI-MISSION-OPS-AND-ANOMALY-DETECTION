"""
FDIR Fault Isolation (I) Module.

Pinpoints the specific affected subsystem and hardware component
based on detection rule, telemetry, and component redundancy mapping.
"""
from __future__ import annotations

from typing import Dict, Any, Tuple


class FaultIsolator:
    """Isolates the target hardware component and subsystem."""

    @staticmethod
    def isolate_fault(
        detection_rule: str,
        telemetry: Dict[str, Any],
        evidence: Dict[str, Any]
    ) -> Tuple[str, str, bool]:
        """
        Isolate fault to subsystem and component.

        Returns:
            (subsystem: str, component: str, isolatable: bool)
        """
        if "RW_1" in detection_rule or "rw1" in str(evidence):
            return "AOCS", "RW_1", True
        elif "RW_2" in detection_rule or "rw2" in str(evidence):
            return "AOCS", "RW_2", True
        elif "RW_3" in detection_rule or "rw3" in str(evidence):
            return "AOCS", "RW_3", True
        elif "RW_4" in detection_rule or "rw4" in str(evidence):
            return "AOCS", "RW_4", True

        elif "BATTERY" in detection_rule:
            return "EPS", "BATTERY", False  # Main battery bus cannot be isolated without total power loss
        elif "POWER" in detection_rule or "solar" in str(evidence):
            return "EPS", "SOLAR_ARRAY", True

        elif "THERMAL_RW" in detection_rule:
            return "TCS", "RW_DECK", True
        elif "THERMAL" in detection_rule:
            return "TCS", "AVIONICS_BAY", True

        elif "ATTITUDE" in detection_rule or "gyro" in str(evidence):
            return "AOCS", "GYRO_UNIT", True

        elif "PROPULSION" in detection_rule or "thruster" in str(evidence):
            return "PROPULSION", "THRUSTERS", True

        elif "PAYLOAD" in detection_rule or "data_stored" in str(evidence):
            return "PAYLOAD", "CAMERA_ASSEMBLY", True

        elif "COMM" in detection_rule:
            return "TT&C", "TRANSCEIVER", True

        elif "ML_STATISTICAL" in detection_rule:
            affected = evidence.get("affected_parameters", [])
            if any("rw" in p for p in affected):
                return "AOCS", "RW_3", True
            elif any("temp" in p for p in affected):
                return "TCS", "AVIONICS_BAY", True
            elif any("battery" in p or "bus" in p for p in affected):
                return "EPS", "BATTERY", False
            elif any("gyro" in p for p in affected):
                return "AOCS", "GYRO_UNIT", True
            elif any("fuel" in p for p in affected):
                return "PROPULSION", "THRUSTERS", True

        return "SYSTEM", "GENERIC_COMPONENT", True
