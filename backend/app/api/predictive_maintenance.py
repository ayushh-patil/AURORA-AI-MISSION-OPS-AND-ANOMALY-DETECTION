"""
ASTRA Predictive Maintenance REST API Router.

All endpoints provide predictions explicitly labeled: SIMULATION-BASED RUL ESTIMATE.
"""
from fastapi import APIRouter, Query
from typing import Dict, Any, List
import time
import math

from backend.app.services import state_store
from backend.app.services.predictive_maintenance_service import PredictiveMaintenanceService

router = APIRouter()

# In-memory history for live predictive charts
pm_history_buffer: List[Dict[str, Any]] = []

@router.get("/predictive-maintenance/components")
async def get_predictive_maintenance_components():
    """
    Return current component health estimation, degradation trend,
    estimated RUL (hours/orbits), confidence, and maintenance recommendations.

    All estimates are labeled: SIMULATION-BASED RUL ESTIMATE.
    """
    data = PredictiveMaintenanceService.evaluate_subsystems(state_store.twin)

    # Append to chart history buffer
    point = {
        "sim_time_s": state_store.twin.sim_time_s,
        "timestamp": time.time(),
        "rw_health": data["subsystems"]["reaction_wheels"]["health_score_pct"],
        "battery_health": data["subsystems"]["battery"]["health_score_pct"],
        "gyro_health": data["subsystems"]["gyroscope"]["health_score_pct"],
        "comm_health": data["subsystems"]["communication"]["health_score_pct"],
    }
    if len(pm_history_buffer) == 0 or state_store.twin.sim_time_s - pm_history_buffer[-1]["sim_time_s"] >= 1.0:
        pm_history_buffer.append(point)
        if len(pm_history_buffer) > 120:
            pm_history_buffer.pop(0)

    return data

@router.get("/predictive-maintenance/history")
async def get_predictive_maintenance_history():
    """
    Return historical health trajectory and extrapolated future degradation curves
    for real-time charting.

    Labeled: SIMULATION-BASED RUL ESTIMATE.
    """
    current_time = state_store.twin.sim_time_s
    eval_data = PredictiveMaintenanceService.evaluate_subsystems(state_store.twin)

    current_rw_health = eval_data["subsystems"]["reaction_wheels"]["health_score_pct"]
    current_batt_health = eval_data["subsystems"]["battery"]["health_score_pct"]
    current_gyro_health = eval_data["subsystems"]["gyroscope"]["health_score_pct"]
    current_comm_health = eval_data["subsystems"]["communication"]["health_score_pct"]

    # Historical points (actual past ticks)
    history_points = []
    for p in pm_history_buffer:
        history_points.append({
            "sim_time_s": p["sim_time_s"],
            "type": "HISTORICAL",
            "rw_health": p["rw_health"],
            "battery_health": p["battery_health"],
            "gyro_health": p["gyro_health"],
            "comm_health": p["comm_health"],
        })

    # Extrapolated future prediction trajectory (next 100 orbits / ~160 hours)
    extrapolated_points = []
    for step in range(1, 11):
        future_orbit = step * 10
        rw_future = max(10.0, round(current_rw_health * math.exp(-0.003 * future_orbit), 1))
        batt_future = max(10.0, round(current_batt_health * math.exp(-0.002 * future_orbit), 1))
        gyro_future = max(10.0, round(current_gyro_health * math.exp(-0.0025 * future_orbit), 1))
        comm_future = max(10.0, round(current_comm_health * math.exp(-0.0015 * future_orbit), 1))

        extrapolated_points.append({
            "orbit_offset": future_orbit,
            "type": "PREDICTED_DEGRADATION",
            "rw_health_predicted": rw_future,
            "battery_health_predicted": batt_future,
            "gyro_health_predicted": gyro_future,
            "comm_health_predicted": comm_future,
        })

    return {
        "label": PredictiveMaintenanceService.LABEL,
        "historical_points": history_points,
        "extrapolated_points": extrapolated_points,
    }

@router.post("/predictive-maintenance/inject-degradation")
async def inject_reaction_wheel_degradation(
    wheel_index: int = Query(1, description="Reaction wheel index (0-3)"),
    wear_factor: float = Query(2.5, description="Bearing wear acceleration factor")
):
    """
    Demonstration trigger: Injects gradual reaction wheel bearing degradation,
    causing health score to decline in real time.
    """
    if 0 <= wheel_index < 4:
        # Increase RW friction torque & motor current load
        current_speed = state_store.twin.aocs.reaction_wheels.speeds_rpm[wheel_index]
        # Inject artificial friction multiplier & speed jitter on target wheel
        state_store.twin.aocs.reaction_wheels._friction_multiplier[wheel_index] = max(3.0, wear_factor * 1.5)
        state_store.twin.aocs.reaction_wheels._speeds_rpm[wheel_index] = min(6000.0, current_speed + 1200.0 * wear_factor)

    return {
        "success": True,
        "message": f"Gradual bearing degradation injected into Reaction Wheel {wheel_index + 1}.",
        "label": PredictiveMaintenanceService.LABEL,
    }
