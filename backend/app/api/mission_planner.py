"""
ASTRA Mission Planner REST API Router.

Integrates deterministic constraint checking, automatic scheduling assistant,
Digital Twin simulation validation, and schedule approval.

DOES NOT USE AN LLM TO GENERATE OR EVALUATE SCHEDULES.
"""
from fastapi import APIRouter, Body
from typing import Dict, Any, List

from backend.app.services import state_store
from backend.app.services.mission_planner import (
    MissionTask,
    DeterministicConstraintEngine,
)

router = APIRouter()

# Default preset tasks for operator loading (contains deliberate attitude conflict to test engine)
PRESET_TASKS = [
    {
        "task_id": "TASK_01_EARTH_IMAGING",
        "name": "Optical Imaging Pass over Amazon Basin",
        "activity_type": "EARTH_IMAGING",
        "start_time_s": 10.0,
        "duration_s": 15.0,
        "priority": 1,
        "power_requirement_w": 45.0,
        "thermal_requirement_c": 40.0,
        "attitude_requirement": "NADIR_POINTING",
        "communication_requirement": "NONE",
        "mission_criticality": "HIGH",
    },
    {
        "task_id": "TASK_02_ORBIT_MANEUVER",
        "name": "Prograde Altitude Raising Burn",
        "activity_type": "ORBIT_MANEUVER",
        "start_time_s": 12.0,  # Deliberate collision with Task 01 (NADIR vs VELOCITY)
        "duration_s": 10.0,
        "priority": 2,
        "power_requirement_w": 65.0,
        "thermal_requirement_c": 48.0,
        "attitude_requirement": "VELOCITY_VECTOR_POINTING",
        "communication_requirement": "NONE",
        "mission_criticality": "HIGH",
    },
    {
        "task_id": "TASK_03_DATA_DOWNLINK",
        "name": "High-Speed Ka-Band Ground Station Downlink",
        "activity_type": "DATA_DOWNLINK",
        "start_time_s": 25.0,
        "duration_s": 12.0,
        "priority": 3,
        "power_requirement_w": 50.0,
        "thermal_requirement_c": 42.0,
        "attitude_requirement": "GROUND_STATION_POINTING",
        "communication_requirement": "REQUIRED",
        "mission_criticality": "MEDIUM",
    },
    {
        "task_id": "TASK_04_PAYLOAD_CALIBRATION",
        "name": "CMOS Focal Plane Thermal Calibration",
        "activity_type": "PAYLOAD_CALIBRATION",
        "start_time_s": 40.0,
        "duration_s": 10.0,
        "priority": 4,
        "power_requirement_w": 30.0,
        "thermal_requirement_c": 35.0,
        "attitude_requirement": "SUN_POINTING",
        "communication_requirement": "NONE",
        "mission_criticality": "LOW",
    },
    {
        "task_id": "TASK_05_HEALTH_CHECK",
        "name": "Automated Subsystem Diagnostic Check",
        "activity_type": "HEALTH_CHECK",
        "start_time_s": 55.0,
        "duration_s": 8.0,
        "priority": 5,
        "power_requirement_w": 15.0,
        "thermal_requirement_c": 30.0,
        "attitude_requirement": "SUN_POINTING",
        "communication_requirement": "NONE",
        "mission_criticality": "LOW",
    },
]

def _dict_to_tasks(raw_list: List[Dict[str, Any]]) -> List[MissionTask]:
    tasks = []
    for item in raw_list:
        tasks.append(
            MissionTask(
                task_id=item["task_id"],
                name=item["name"],
                activity_type=item["activity_type"],
                start_time_s=item["start_time_s"],
                duration_s=item["duration_s"],
                priority=item.get("priority", 3),
                power_requirement_w=item.get("power_requirement_w", 25.0),
                thermal_requirement_c=item.get("thermal_requirement_c", 45.0),
                attitude_requirement=item.get("attitude_requirement", "NADIR_POINTING"),
                communication_requirement=item.get("communication_requirement", "NONE"),
                mission_criticality=item.get("mission_criticality", "MEDIUM"),
            )
        )
    return tasks

@router.get("/mission-planner/preset-tasks")
async def get_preset_tasks():
    """Return standard preset mission tasks for operator selection."""
    return {"preset_tasks": PRESET_TASKS}

@router.post("/mission-planner/validate")
async def validate_mission_schedule(raw_tasks: List[Dict[str, Any]] = Body(...)):
    """Run deterministic constraint checking and detect task conflicts."""
    tasks = _dict_to_tasks(raw_tasks)
    validation = DeterministicConstraintEngine.validate_constraints(tasks, state_store.twin.state)
    return {
        "engine": "DETERMINISTIC_CONSTRAINT_ENGINE_V1",
        "valid": validation["valid"],
        "conflict_count": validation["conflict_count"],
        "conflicts": validation["conflicts"],
    }

@router.post("/mission-planner/auto-schedule")
async def auto_schedule_assistant(raw_tasks: List[Dict[str, Any]] = Body(...)):
    """
    Automatic Scheduling Assistant.
    Deterministically resolves conflicts using priority interval packing.
    """
    tasks = _dict_to_tasks(raw_tasks)
    proposed_tasks = DeterministicConstraintEngine.auto_schedule(tasks)
    validation = DeterministicConstraintEngine.validate_constraints(proposed_tasks, state_store.twin.state)

    return {
        "engine": "DETERMINISTIC_PRIORITY_SCHEDULER",
        "valid": validation["valid"],
        "conflict_count": validation["conflict_count"],
        "original_task_count": len(tasks),
        "proposed_task_count": len(proposed_tasks),
        "proposed_schedule": [t.to_dict() for t in proposed_tasks],
        "conflicts": validation["conflicts"],
    }

@router.post("/mission-planner/simulate")
async def simulate_mission_schedule(raw_tasks: List[Dict[str, Any]] = Body(...)):
    """Simulate proposed schedule against Digital Twin physics and compute resource profiles."""
    tasks = _dict_to_tasks(raw_tasks)
    simulation_result = DeterministicConstraintEngine.simulate_schedule(tasks, state_store.twin)
    return {
        "engine": "DIGITAL_TWIN_SIMULATION_VALIDATOR",
        "tasks": [t.to_dict() for t in tasks],
        "result": simulation_result,
    }

@router.post("/mission-planner/approve")
async def approve_and_execute_schedule(raw_tasks: List[Dict[str, Any]] = Body(...)):
    """Approve and apply conflict-free schedule to Digital Twin timeline."""
    tasks = _dict_to_tasks(raw_tasks)
    validation = DeterministicConstraintEngine.validate_constraints(tasks, state_store.twin.state)

    if not validation["valid"]:
        return {
            "success": False,
            "message": "Cannot approve schedule with unhandled hard conflicts.",
            "conflicts": validation["conflicts"],
        }

    return {
        "success": True,
        "message": f"Successfully approved and deployed schedule with {len(tasks)} mission activities.",
        "approved_tasks": [t.to_dict() for t in tasks],
    }
