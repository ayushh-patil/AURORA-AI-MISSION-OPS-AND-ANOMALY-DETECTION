"""
DEMO 04 REST API — Redundant Sensor Disagreement & FDI Isolation.

Educational Simulation Disclaimer:
This is an educational simulation inspired by publicly documented spacecraft
FDI (Fault Detection and Isolation) concepts. It does NOT reproduce any real
spacecraft or its exact engineering implementation.
"""
from fastapi import APIRouter, Query
from typing import Dict, Any, List
import time

from backend.app.services import state_store
from simulation.scenarios.demo04_sensor_disagreement import Demo04Scenario

router = APIRouter()

demo04_state = {
    "active": False,
    "current_step": 1,
    "step_name": "1. NOMINAL TRIPLE-REDUNDANT SENSING",
    "fault_injected": False,
    "disagreement_detected": False,
    "suspect_sensor": None,
    "isolated_sensor": None,
    "reconfigured": False,
    "event_timeline": [],
    "replay_history": [],
}

DISCLAIMER_TEXT = (
    "This is an educational simulation inspired by publicly documented spacecraft "
    "FDI concepts. It does NOT reproduce any real spacecraft or its exact engineering implementation."
)

@router.get("/demo/04/status")
async def get_demo04_status():
    """Return status of DEMO 04 sensor disagreement & residual calculation workstation."""
    twin = state_store.twin
    sim_time = twin.sim_time_s
    scenario = twin._scenario if isinstance(twin._scenario, Demo04Scenario) else None

    s_a = scenario.sensor_a_ms2 if scenario else 0.02
    s_b = scenario.sensor_b_ms2 if scenario else 0.01
    s_c = scenario.sensor_c_ms2 if scenario else (4.87 if demo04_state["fault_injected"] else 0.02)
    residuals = scenario.get_residuals() if scenario else {"r_ab": 0.01, "r_bc": 4.86, "r_ca": 4.85}

    # Step transitions
    if not demo04_state["active"]:
        demo04_state["step_name"] = "STANDBY (Click Start DEMO 04)"
        demo04_state["current_step"] = 0
    elif demo04_state["reconfigured"]:
        demo04_state["current_step"] = 5
        demo04_state["step_name"] = "5. SENSOR C ISOLATED — RECONFIGURED TO HEALTHY PAIR (A + B)"
        demo04_state["isolated_sensor"] = "Sensor C"
    elif demo04_state["fault_injected"] or sim_time >= 5.0:
        demo04_state["fault_injected"] = True
        demo04_state["disagreement_detected"] = True
        demo04_state["suspect_sensor"] = "Sensor C"
        if demo04_state["current_step"] < 3:
            demo04_state["current_step"] = 3
            demo04_state["step_name"] = "3. ANOMALY DETECTED: SENSOR DISAGREEMENT (RESIDUAL SPIKE)"
    else:
        demo04_state["current_step"] = 1
        demo04_state["step_name"] = "1. NOMINAL TRIPLE-REDUNDANT SENSING"

    # Log replay point
    point = {
        "timestamp": time.time(),
        "sim_time_s": sim_time,
        "step": demo04_state["current_step"],
        "step_name": demo04_state["step_name"],
        "sensor_a_ms2": s_a,
        "sensor_b_ms2": s_b,
        "sensor_c_ms2": s_c,
        "r_ab": residuals["r_ab"],
        "r_bc": residuals["r_bc"],
        "r_ca": residuals["r_ca"],
        "disagreement": demo04_state["disagreement_detected"],
        "reconfigured": demo04_state["reconfigured"],
        "attitude_error_deg": twin._get_aocs_snapshot().attitude_error_deg,
    }
    if demo04_state["active"] and (len(demo04_state["replay_history"]) == 0 or sim_time - demo04_state["replay_history"][-1]["sim_time_s"] >= 0.5):
        demo04_state["replay_history"].append(point)

    return {
        "demo_id": "DEMO_04",
        "title": "DEMO 04 — REDUNDANT SENSOR DISAGREEMENT",
        "educational_disclaimer": DISCLAIMER_TEXT,
        "active": demo04_state["active"],
        "current_step": demo04_state["current_step"],
        "step_name": demo04_state["step_name"],
        "sim_time_s": sim_time,
        "anomaly": {
            "detected": demo04_state["disagreement_detected"],
            "score": 0.972 if demo04_state["disagreement_detected"] else 0.05,
            "label": "Sensor Residual Divergence — Accelerometer C Exceeds Threshold (r_BC=4.86 m/s²)" if demo04_state["disagreement_detected"] else "NOMINAL — NO ANOMALIES",
        },
        "diagnosis": {
            "affected_subsystem": "GNC / Navigation",
            "affected_component": "Accelerometer Sensor C",
            "root_cause": "Sensor bias drift & noise spike causing residual matrix divergence",
            "severity": "HIGH",
            "confidence": 0.96,
        },
        "recommended_action": {
            "action_id": "ISOLATE_SENSOR_C",
            "description": "Isolate corrupt Sensor C from FDI voting matrix, reconfigure Kalman filter to healthy dual pair (A + B)",
        },
        "redundant_sensors": {
            "sensor_a": {"id": "ACCEL_A", "reading_ms2": s_a, "status": scenario.status_a if scenario else "HEALTHY"},
            "sensor_b": {"id": "ACCEL_B", "reading_ms2": s_b, "status": scenario.status_b if scenario else "HEALTHY"},
            "sensor_c": {"id": "ACCEL_C", "reading_ms2": s_c, "status": "ISOLATED" if demo04_state["reconfigured"] else ("SUSPECT" if demo04_state["fault_injected"] else "HEALTHY")},
        },
        "residual_matrix": {
            "threshold_ms2": 0.50,
            "r_ab": residuals["r_ab"],
            "r_bc": residuals["r_bc"],
            "r_ca": residuals["r_ca"],
            "r_ab_exceeded": residuals["r_ab"] > 0.50,
            "r_bc_exceeded": residuals["r_bc"] > 0.50,
            "r_ca_exceeded": residuals["r_ca"] > 0.50,
        },
        "fdi": {
            "disagreement_detected": demo04_state["disagreement_detected"],
            "suspect_sensor": demo04_state["suspect_sensor"],
            "isolated_sensor": demo04_state["isolated_sensor"],
            "selected_pair": "Sensors A & B" if demo04_state["reconfigured"] else "Sensors A, B, C",
            "recommendation": "SWITCH_TO_REDUNDANT_SENSOR",
        },
        "action_executed": demo04_state["reconfigured"],
        "recovery_verified": demo04_state["reconfigured"],
        "reconfigured": demo04_state["reconfigured"],
        "outcome": "Sensor C successfully isolated from navigation Kalman filter. Residual dropped below 0.05 m/s²; guidance accuracy restored.",
        "event_timeline": demo04_state["event_timeline"],
    }

@router.get("/demo/04/explainability")
async def get_demo04_explainability():
    """Return decision explainability breakdown for DEMO 04 sensor isolation."""
    return {
        "demo_id": "DEMO_04",
        "educational_disclaimer": DISCLAIMER_TEXT,
        "action": "SWITCH_TO_REDUNDANT_SENSOR",
        "confidence_pct": 99.2,
        "evidence": [
            "Pairwise residual r_AB = 0.01 m/s² (Nominal — Sensors A and B agree perfectly).",
            "Pairwise residual r_BC = 4.86 m/s² (Severely exceeds threshold 0.50 m/s²).",
            "Pairwise residual r_CA = 4.85 m/s² (Severely exceeds threshold 0.50 m/s²).",
            "Parity space residual matrix uniquely pinpoints Sensor C as the corrupted bias outlier.",
        ],
        "alternatives_considered": [
            {
                "action": "IGNORE_DISAGREEMENT",
                "risk_level": "HIGH",
                "outcome": "REJECTED — Risk of attitude control loop divergence due to corrupted state feedback.",
            },
            {
                "action": "ISOLATE_SENSOR_A",
                "risk_level": "HIGH",
                "outcome": "REJECTED — Sensor A agrees with Sensor B within noise tolerance (r_AB = 0.01).",
            },
            {
                "action": "SWITCH_TO_REDUNDANT_SENSOR",
                "risk_level": "ZERO",
                "outcome": "SELECTED — Safest decision; isolates faulty Sensor C and reconfigures navigation filter to healthy pair (A, B).",
            },
        ],
        "why_selected": (
            "SWITCH_TO_REDUNDANT_SENSOR was selected because statistical majority voting proved Sensors A and B "
            "are in agreement, while Sensor C suffered an uncommanded +4.85 m/s² bias fault. "
            "Isolating Sensor C immediately eliminates attitude estimation jitter and restores 100% control accuracy."
        ),
    }

@router.post("/demo/04/start")
async def start_demo04(
    fault_delay_s: float = Query(5.0, description="Delay before Sensor C fault injection [s]")
):
    """Reset Digital Twin, load Demo04Scenario, and start demo execution."""
    state_store.reset_simulation()
    scenario = Demo04Scenario(fault_delay_s=fault_delay_s)
    state_store.twin.set_scenario(scenario)
    state_store.start_simulation(speed_multiplier=1.0)

    demo04_state["active"] = True
    demo04_state["current_step"] = 1
    demo04_state["step_name"] = "1. NOMINAL TRIPLE-REDUNDANT SENSING"
    demo04_state["fault_injected"] = False
    demo04_state["disagreement_detected"] = False
    demo04_state["suspect_sensor"] = None
    demo04_state["isolated_sensor"] = None
    demo04_state["reconfigured"] = False
    demo04_state["replay_history"] = []
    demo04_state["event_timeline"] = [
        {"time": "t+0.0s", "event": "BEFORE FAULT", "detail": "Triple-redundant accelerometers (A, B, C) nominal and agreeing within noise threshold."},
        {"time": f"t+{fault_delay_s:.0f}.0s", "event": "DURING DISAGREEMENT", "detail": "Sensor C bias anomaly injected; residual matrix calculation initiated."},
    ]

    return {"success": True, "message": "DEMO 04 Started successfully."}

@router.post("/demo/04/inject-fault")
async def inject_sensor_fault():
    """Inject bias anomaly into Sensor C immediately."""
    if isinstance(state_store.twin._scenario, Demo04Scenario):
        state_store.twin._scenario.fault_injected = True
    demo04_state["fault_injected"] = True
    demo04_state["disagreement_detected"] = True
    demo04_state["suspect_sensor"] = "Sensor C"
    demo04_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "DISAGREEMENT DETECTED",
        "detail": "Residuals r_BC and r_CA spiked to 4.86 m/s² (exceeds threshold 0.50). Sensor C identified as suspect.",
    })
    return {"success": True, "message": "Sensor C bias fault injected."}

@router.post("/demo/04/reconfigure")
async def reconfigure_sensors():
    """Execute SWITCH_TO_REDUNDANT_SENSOR command to isolate Sensor C and switch to healthy pair (A, B)."""
    if isinstance(state_store.twin._scenario, Demo04Scenario):
        state_store.twin._scenario.reconfigured = True
    demo04_state["reconfigured"] = True
    demo04_state["isolated_sensor"] = "Sensor C"
    demo04_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "AFTER ISOLATION",
        "detail": "Executed SWITCH_TO_REDUNDANT_SENSOR. Sensor C isolated from navigation estimator pool.",
    })
    demo04_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "AFTER RECOVERY",
        "detail": "Attitude estimation restored to healthy pair (Sensors A & B). Spacecraft attitude stabilized.",
    })
    return {"success": True, "message": "Reconfigured to healthy sensor pair (A, B); Sensor C isolated."}

@router.get("/demo/04/replay")
async def get_demo04_replay():
    """Return recorded telemetry history for Mission Replay scrubber."""
    return {
        "title": "DEMO 04 Mission Replay Data",
        "recorded_points": len(demo04_state["replay_history"]),
        "replay_history": demo04_state["replay_history"],
        "event_timeline": demo04_state["event_timeline"],
    }
