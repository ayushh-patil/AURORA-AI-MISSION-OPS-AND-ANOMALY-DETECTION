"""
FDIR Fault Detection (F) Module.

Evaluates Digital Twin telemetry packets, active event flags, and ML anomaly detector
outputs to determine if an active fault is present.

Handles both flat TelemetryPacket dicts and nested DigitalTwinState dicts.
"""
from __future__ import annotations

from typing import Dict, Any, Tuple, Optional, List


def get_val(data: Dict[str, Any], flat_key: str, nested_path: Optional[List[str]], default: Any) -> Any:
    """Helper to extract a metric whether the dictionary is flat or nested."""
    if flat_key in data and data[flat_key] is not None:
        return data[flat_key]

    if nested_path:
        dot_key = ".".join(nested_path)
        if dot_key in data and data[dot_key] is not None:
            return data[dot_key]

        curr = data
        for key in nested_path:
            if isinstance(curr, dict) and key in curr:
                curr = curr[key]
            else:
                curr = None
                break
        if curr is not None:
            return curr

    return default


class FaultDetector:
    """Evaluates telemetry for active fault conditions."""

    @staticmethod
    def detect_fault(
        telemetry: Dict[str, Any],
        ml_anomaly: Optional[Dict[str, Any]] = None
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Evaluate if a fault is active.

        Returns:
            (fault_detected: bool, detection_rule: str, evidence: dict)
        """
        evidence = {}

        # 1. EPS Fault Rules
        soc = float(get_val(telemetry, "battery_soc", ["eps", "battery_soc_pct"], 85.0))
        if soc < 20.0:
            evidence["battery_soc"] = soc
            return True, "BATTERY_LOW_SOC", evidence

        v_bat = float(get_val(telemetry, "battery_voltage", ["eps", "battery_voltage_v"], 28.0))
        if v_bat < 21.0:
            evidence["battery_voltage"] = v_bat
            return True, "BATTERY_UNDERVOLTAGE", evidence

        # 2. TCS Fault Rules
        t_avionics = float(get_val(telemetry, "electronics_temperature", ["thermal", "avionics_c"], 25.0))
        if t_avionics > 55.0:
            evidence["electronics_temperature"] = t_avionics
            return True, "THERMAL_AVIONICS_OVERHEAT", evidence

        t_rw = float(get_val(telemetry, "rw_deck_temperature", ["thermal", "rw_deck_c"], 30.0))
        if t_rw > 55.0:
            evidence["rw_deck_temperature"] = t_rw
            return True, "THERMAL_RW_DECK_OVERHEAT", evidence

        # 3. AOCS Reaction Wheel Fault Rules
        # Check both flat rw1_health and nested aocs.reaction_wheel_health list
        health_list = get_val(telemetry, "aocs.rw_health", ["aocs", "rw_health"], None)
        if health_list is None:
            health_list = get_val(telemetry, "rw_health", ["aocs", "reaction_wheel_health"], None)
        if health_list is None:
            health_list = [
                telemetry.get("rw1_health", "HEALTHY"),
                telemetry.get("rw2_health", "HEALTHY"),
                telemetry.get("rw3_health", "HEALTHY"),
                telemetry.get("rw4_health", "HEALTHY"),
            ]

        for idx, h in enumerate(health_list):
            if h in ("DEGRADED", "FAILED", "ISOLATED"):
                evidence[f"rw{idx+1}_health"] = h
                return True, f"RW_{idx+1}_FAULT", evidence

        # 4. AOCS Gyro / Attitude Fault Rules
        att_err = float(get_val(telemetry, "attitude_error", ["aocs", "attitude_error_deg"], 0.0))
        if att_err > 5.0:
            evidence["attitude_error"] = att_err
            return True, "ATTITUDE_ERROR_EXCEEDED", evidence

        # 5. Propulsion Fault Rules
        fuel_pct = float(get_val(telemetry, "fuel_pct", ["propulsion", "fuel_pct"], 100.0))
        if fuel_pct < 5.0:
            evidence["fuel_pct"] = fuel_pct
            return True, "PROPULSION_FUEL_CRITICAL", evidence

        thruster_status = get_val(telemetry, "thruster_status", ["propulsion", "thruster_states"], ["OFF"] * 4)
        if isinstance(thruster_status, list):
            if any(s in ("FAULT", "FIRING") for s in thruster_status if s != "OFF"):
                first_non_off = next((s for s in thruster_status if s != "OFF"), "OFF")
                if first_non_off == "FAULT":
                    evidence["thruster_status"] = "FAULT"
                    return True, "PROPULSION_THRUSTER_FAULT", evidence
        elif thruster_status == "FAULT":
            evidence["thruster_status"] = thruster_status
            return True, "PROPULSION_THRUSTER_FAULT", evidence

        # 6. Payload Fault Rules
        pld_status = get_val(telemetry, "payload_status", ["payload", "power_state"], "OFF")
        pld_buf = float(get_val(telemetry, "data_stored", ["payload", "data_buffer_pct"], 0.0))
        if pld_status == "DEGRADED" or pld_buf >= 98.0:
            evidence["payload_status"] = pld_status
            evidence["data_stored"] = pld_buf
            return True, "PAYLOAD_BUFFER_OVERFLOW", evidence

        # 7. ML Anomaly Result Check
        if ml_anomaly and ml_anomaly.get("is_anomaly", False):
            evidence["ml_evidence"] = ml_anomaly.get("evidence", {})
            evidence["affected_parameters"] = ml_anomaly.get("affected_parameters", [])
            return True, "ML_STATISTICAL_ANOMALY", evidence

        return False, "NONE", {}
