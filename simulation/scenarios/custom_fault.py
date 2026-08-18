"""Custom Interactive Fault Scenario for ASTRA-01."""
from __future__ import annotations
from typing import TYPE_CHECKING, Dict, Any, List
from simulation.scenarios.base_scenario import BaseScenario

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class CustomFaultScenario(BaseScenario):
    """
    Dynamic scenario that applies custom operator-selected fault injections to the Digital Twin.
    """

    def __init__(self) -> None:
        self._fault_queue: List[Dict[str, Any]] = []
        self._applied_fault_ids: set = set()

    @property
    def name(self) -> str:
        return "Custom Interactive Fault"

    def add_fault(
        self,
        subsystem: str,
        component: str,
        fault_type: str,
        severity: str = "HIGH",
        start_time_s: float = 0.0,
    ) -> str:
        fault_id = f"{subsystem}_{component}_{fault_type}_{len(self._fault_queue)+1}"
        self._fault_queue.append({
            "id": fault_id,
            "subsystem": subsystem.upper(),
            "component": component.upper(),
            "fault_type": fault_type.lower(),
            "severity": severity.upper(),
            "start_time_s": start_time_s,
        })
        return fault_id

    def clear_faults(self) -> None:
        self._fault_queue.clear()
        self._applied_fault_ids.clear()

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        for fault in self._fault_queue:
            if sim_time_s >= fault["start_time_s"]:
                fault_id = fault["id"]
                subsystem = fault["subsystem"]
                fault_type = fault["fault_type"]

                # Apply continuous or one-shot physics perturbation based on fault type
                if subsystem in ("EPS", "POWER"):
                    if "voltage" in fault_type or "drop" in fault_type:
                        twin.eps._battery_soc_pct = max(10.0, twin.eps._battery_soc_pct - 0.5)
                    elif "current" in fault_type or "increase" in fault_type:
                        twin.payload._power_draw_w = 120.0

                elif subsystem in ("TCS", "THERMAL", "OVERHEATING"):
                    if "overheat" in fault_type or "thermal" in fault_type:
                        twin.thermal.inject_heat(1, 1.5)  # Heat battery node

                elif subsystem in ("AOCS", "ATTITUDE"):
                    if "wheel" in fault_type or "reaction" in fault_type or "instability" in fault_type or "failure" in fault_type or "degradation" in fault_type or "RW" in fault["component"]:
                        wheel_idx = 1  # Default RW-02
                        if "1" in fault["component"]: wheel_idx = 0
                        elif "3" in fault["component"]: wheel_idx = 2
                        elif "4" in fault["component"]: wheel_idx = 3

                        if "sudden" in fault_type or "failure" in fault_type:
                            twin.aocs.reaction_wheels.isolate_wheel(wheel_idx, twin._event_bus, sim_time_s)
                        else:
                            twin.aocs.reaction_wheels.set_friction_multiplier(wheel_idx, 8.0)

                    elif "gyro" in fault_type or "bias" in fault_type or "drift" in fault_type or "disagreement" in fault_type:
                        if fault_id not in self._applied_fault_ids:
                            twin.aocs.gyroscopes.inject_bias(2, 0.08)
                            self._applied_fault_ids.add(fault_id)

                elif subsystem in ("TT&C", "COMM", "COMMUNICATION"):
                    if fault_id not in self._applied_fault_ids:
                        twin.comm.set_transponder_power(False)
                        self._applied_fault_ids.add(fault_id)

                elif subsystem in ("PROPULSION", "PROP"):
                    if fault_id not in self._applied_fault_ids:
                        twin.propulsion._thruster_states[0] = "FAULT"
                        self._applied_fault_ids.add(fault_id)

                elif subsystem in ("PAYLOAD", "CAMERA"):
                    if fault_id not in self._applied_fault_ids:
                        twin.payload._power_draw_w = 120.0
                        twin.payload._power_state = "DEGRADED"
                        self._applied_fault_ids.add(fault_id)
