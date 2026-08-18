"""
ASTRA Mission Planner & Deterministic Constraint Checking Engine.

Implements strict deterministic constraint checking, attitude collision matrix,
power/thermal/comm/propellant validation, priority interval resolver, and Digital Twin simulation validator.

DOES NOT USE AN LLM FOR SCHEDULING.
"""
from __future__ import annotations
from typing import Dict, Any, List, Optional
import math
import copy

# Incompatible attitude pair matrix
INCOMPATIBLE_ATTITUDES = {
    ("NADIR_POINTING", "SUN_POINTING"),
    ("NADIR_POINTING", "VELOCITY_VECTOR_POINTING"),
    ("NADIR_POINTING", "GROUND_STATION_POINTING"),
    ("SUN_POINTING", "VELOCITY_VECTOR_POINTING"),
    ("SUN_POINTING", "GROUND_STATION_POINTING"),
    ("VELOCITY_VECTOR_POINTING", "GROUND_STATION_POINTING"),
}

def is_attitude_incompatible(att1: str, att2: str) -> bool:
    """Check if two attitude requirements are physically mutually exclusive."""
    if att1 == att2:
        return False
    return (att1, att2) in INCOMPATIBLE_ATTITUDES or (att2, att1) in INCOMPATIBLE_ATTITUDES

class MissionTask:
    def __init__(
        self,
        task_id: str,
        name: str,
        activity_type: str,
        start_time_s: float,
        duration_s: float,
        priority: int = 3,
        power_requirement_w: float = 25.0,
        thermal_requirement_c: float = 45.0,
        attitude_requirement: str = "NADIR_POINTING",
        communication_requirement: str = "NONE",
        mission_criticality: str = "MEDIUM",
    ) -> None:
        self.task_id = task_id
        self.name = name
        self.activity_type = activity_type
        self.start_time_s = float(start_time_s)
        self.duration_s = float(duration_s)
        self.priority = int(priority)
        self.power_requirement_w = float(power_requirement_w)
        self.thermal_requirement_c = float(thermal_requirement_c)
        self.attitude_requirement = attitude_requirement
        self.communication_requirement = communication_requirement
        self.mission_criticality = mission_criticality

    @property
    def end_time_s(self) -> float:
        return self.start_time_s + self.duration_s

    def overlaps_with(self, other: "MissionTask") -> bool:
        """Check if time intervals [start, end] overlap."""
        return max(self.start_time_s, other.start_time_s) < min(self.end_time_s, other.end_time_s)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "name": self.name,
            "activity_type": self.activity_type,
            "start_time_s": self.start_time_s,
            "duration_s": self.duration_s,
            "end_time_s": self.end_time_s,
            "priority": self.priority,
            "power_requirement_w": self.power_requirement_w,
            "thermal_requirement_c": self.thermal_requirement_c,
            "attitude_requirement": self.attitude_requirement,
            "communication_requirement": self.communication_requirement,
            "mission_criticality": self.mission_criticality,
        }

class DeterministicConstraintEngine:
    """
    Deterministic constraint validation and scheduling engine for ASTRA-01.
    """

    MAX_POWER_BUDGET_W = 120.0
    MAX_THERMAL_LIMIT_C = 55.0

    @classmethod
    def validate_constraints(cls, tasks: List[MissionTask], twin_state: Optional[Any] = None) -> Dict[str, Any]:
        """
        Perform deterministic constraint checking across all tasks.
        """
        conflicts = []

        # 1. Pairwise Overlap & Attitude Collision Check
        n = len(tasks)
        for i in range(n):
            for j in range(i + 1, n):
                t1 = tasks[i]
                t2 = tasks[j]

                if t1.overlaps_with(t2):
                    # Attitude collision
                    if is_attitude_incompatible(t1.attitude_requirement, t2.attitude_requirement):
                        conflicts.append({
                            "type": "ATTITUDE_CONFLICT",
                            "severity": "HARD",
                            "tasks": [t1.task_id, t2.task_id],
                            "window": [max(t1.start_time_s, t2.start_time_s), min(t1.end_time_s, t2.end_time_s)],
                            "detail": f"Tasks '{t1.name}' ({t1.attitude_requirement}) and '{t2.name}' ({t2.attitude_requirement}) require mutually exclusive attitudes during overlapping window.",
                        })

                    # Combined power check during overlap
                    total_p = t1.power_requirement_w + t2.power_requirement_w
                    if total_p > cls.MAX_POWER_BUDGET_W:
                        conflicts.append({
                            "type": "POWER_OVERLOAD_CONFLICT",
                            "severity": "HARD",
                            "tasks": [t1.task_id, t2.task_id],
                            "window": [max(t1.start_time_s, t2.start_time_s), min(t1.end_time_s, t2.end_time_s)],
                            "detail": f"Combined power draw ({total_p:.1f}W) of '{t1.name}' and '{t2.name}' exceeds safe spacecraft budget ({cls.MAX_POWER_BUDGET_W}W).",
                        })

        # 2. Individual Task Single-Constraint Checks
        for t in tasks:
            if t.power_requirement_w > cls.MAX_POWER_BUDGET_W:
                conflicts.append({
                    "type": "POWER_EXCEEDED",
                    "severity": "HARD",
                    "tasks": [t.task_id],
                    "detail": f"Task '{t.name}' power demand ({t.power_requirement_w}W) exceeds maximum spacecraft power capacity ({cls.MAX_POWER_BUDGET_W}W).",
                })

            if t.thermal_requirement_c > cls.MAX_THERMAL_LIMIT_C:
                conflicts.append({
                    "type": "THERMAL_LIMIT_EXCEEDED",
                    "severity": "WARNING",
                    "tasks": [t.task_id],
                    "detail": f"Task '{t.name}' thermal limit ({t.thermal_requirement_c}°C) exceeds nominal cooling threshold ({cls.MAX_THERMAL_LIMIT_C}°C).",
                })

            if t.communication_requirement == "REQUIRED":
                # Check ground station window (simulated pass window: 15s to 35s or 80s to 100s)
                in_pass = (15.0 <= t.start_time_s <= 35.0) or (80.0 <= t.start_time_s <= 100.0)
                if not in_pass:
                    conflicts.append({
                        "type": "COMM_PASS_MISMATCH",
                        "severity": "WARNING",
                        "tasks": [t.task_id],
                        "detail": f"Task '{t.name}' requires communication link but start time (t+{t.start_time_s:.0f}s) is outside ground station visibility window.",
                    })

            if t.activity_type == "ORBIT_MANEUVER" and twin_state:
                if twin_state.propulsion.fuel_pct < 5.0:
                    conflicts.append({
                        "type": "PROPELLANT_INSUFFICIENT",
                        "severity": "HARD",
                        "tasks": [t.task_id],
                        "detail": f"Orbit maneuver '{t.name}' requires propellant, but remaining fuel is critically low ({twin_state.propulsion.fuel_pct:.1f}%).",
                    })

        return {
            "valid": len([c for c in conflicts if c["severity"] == "HARD"]) == 0,
            "conflict_count": len(conflicts),
            "conflicts": conflicts,
        }

    @classmethod
    def auto_schedule(cls, tasks: List[MissionTask]) -> List[MissionTask]:
        """
        Deterministic Priority Interval Scheduling Assistant.
        Sorts tasks by priority/criticality and shifts lower-priority colliding tasks
        to the earliest available non-conflicting time slot.
        """
        # Copy tasks
        ordered_tasks = copy.deepcopy(tasks)

        # Priority weights map
        crit_weights = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
        ordered_tasks.sort(key=lambda t: (t.priority, crit_weights.get(t.mission_criticality, 2), t.start_time_s))

        scheduled: List[MissionTask] = []

        for task in ordered_tasks:
            current_start = task.start_time_s
            duration = task.duration_s

            # Search for earliest conflict-free start_time_s
            while True:
                candidate_task = copy.deepcopy(task)
                candidate_task.start_time_s = current_start

                collision = False
                for existing in scheduled:
                    if candidate_task.overlaps_with(existing):
                        # Check attitude or power collision
                        if is_attitude_incompatible(candidate_task.attitude_requirement, existing.attitude_requirement) or \
                           (candidate_task.power_requirement_w + existing.power_requirement_w > cls.MAX_POWER_BUDGET_W):
                            collision = True
                            # Shift start time to end of existing task + 1s buffer
                            current_start = max(current_start, existing.end_time_s + 1.0)
                            break

                if not collision:
                    task.start_time_s = round(current_start, 1)
                    scheduled.append(task)
                    break

        # Re-sort output by start time
        scheduled.sort(key=lambda t: t.start_time_s)
        return scheduled

    @classmethod
    def simulate_schedule(cls, tasks: List[MissionTask], twin: Any) -> Dict[str, Any]:
        """
        Simulate schedule against Digital Twin and compute predicted resource usage profiles.
        """
        validation = cls.validate_constraints(tasks, twin.state)

        total_duration_s = max((t.end_time_s for t in tasks), default=60.0)
        time_points = []
        power_profile = []
        soc_profile = []
        thermal_profile = []

        sim_t = 0.0
        step_s = 2.0
        current_soc = twin.eps.snapshot().battery_soc_pct
        current_temp = twin.thermal.snapshot().battery_c

        while sim_t <= total_duration_s + 10.0:
            # Active tasks at sim_t
            active_tasks = [t for t in tasks if t.start_time_s <= sim_t < t.end_time_s]
            total_power_w = 20.0 + sum(t.power_requirement_w for t in active_tasks)  # 20W base loads

            # Battery SOC change
            soc_delta = (60.0 - total_power_w) * (step_s / 3600.0) * 0.5  # 60W solar input in daylight
            current_soc = min(100.0, max(10.0, current_soc + soc_delta))

            # Thermal response
            temp_delta = (total_power_w - 30.0) * 0.01 * step_s
            current_temp = min(60.0, max(20.0, current_temp + temp_delta))

            time_points.append(round(sim_t, 1))
            power_profile.append(round(total_power_w, 1))
            soc_profile.append(round(current_soc, 1))
            thermal_profile.append(round(current_temp, 1))

            sim_t += step_s

        # Mission impact metrics
        imaging_tasks = [t for t in tasks if t.activity_type == "EARTH_IMAGING"]
        downlink_tasks = [t for t in tasks if t.activity_type == "DATA_DOWNLINK"]
        maneuver_tasks = [t for t in tasks if t.activity_type == "ORBIT_MANEUVER"]

        total_data_gb = sum(t.duration_s * 0.15 for t in imaging_tasks)
        total_downlinked_gb = sum(t.duration_s * 0.20 for t in downlink_tasks)
        propellant_used_kg = sum(t.duration_s * 0.05 for t in maneuver_tasks)

        return {
            "validation": validation,
            "resource_profiles": {
                "time_points_s": time_points,
                "power_profile_w": power_profile,
                "battery_soc_pct": soc_profile,
                "battery_temp_c": thermal_profile,
            },
            "mission_impact": {
                "total_tasks_scheduled": len(tasks),
                "tasks_conflicts_resolved": validation["conflict_count"] == 0,
                "predicted_data_generated_gb": round(total_data_gb, 2),
                "predicted_data_downlinked_gb": round(total_downlinked_gb, 2),
                "predicted_propellant_used_kg": round(propellant_used_kg, 2),
                "predicted_min_battery_soc_pct": round(min(soc_profile), 1),
                "predicted_max_battery_temp_c": round(max(thermal_profile), 1),
            }
        }
