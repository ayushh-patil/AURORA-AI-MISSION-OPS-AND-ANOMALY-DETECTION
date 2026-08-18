"""
DEMO 03 REST API — Orbit-Raising Command Failure & Decision Explainability.

Educational Simulation Disclaimer:
This is an educational simulation inspired by publicly documented spacecraft
anomaly-investigation concepts. It does NOT reproduce any real spacecraft or
its exact engineering implementation.
"""
from fastapi import APIRouter, Query
from typing import Dict, Any, List
import time

from backend.app.services import state_store
from simulation.scenarios.demo03_orbit_raising import Demo03Scenario

router = APIRouter()

demo03_state = {
    "active": False,
    "current_step": 1,
    "step_name": "1. ORBIT-RAISING PREPARATION PASS",
    "command_sent": False,
    "expected_response_missing": False,
    "mismatch_anomaly": False,
    "diagnosis_made": False,
    "abort_recommended": False,
    "abort_executed": False,
    "safe_state_recovered": False,
    "event_timeline": [],
    "replay_history": [],
}

DISCLAIMER_TEXT = (
    "This is an educational simulation inspired by publicly documented spacecraft "
    "anomaly-investigation concepts. It does NOT reproduce any real spacecraft or "
    "its exact engineering implementation."
)

@router.get("/demo/03/status")
async def get_demo03_status():
    """Return status of DEMO 03 command failure & explainability workstation."""
    twin = state_store.twin
    sim_time = twin.sim_time_s
    prop = twin.propulsion.snapshot()

    # Step transitions
    if not demo03_state["active"]:
        demo03_state["step_name"] = "STANDBY (Click Start DEMO 03)"
        demo03_state["current_step"] = 0
    elif demo03_state["abort_executed"] or twin.mode.value in ("SAFE", "RECOVERY"):
        demo03_state["current_step"] = 7
        demo03_state["step_name"] = "7. MANEUVER ABORTED — SAFE/RECOVERY STATE RECOVERED"
        demo03_state["safe_state_recovered"] = True
    elif demo03_state["command_sent"] or sim_time >= 5.0:
        demo03_state["command_sent"] = True
        demo03_state["expected_response_missing"] = True
        demo03_state["mismatch_anomaly"] = True
        demo03_state["diagnosis_made"] = True
        demo03_state["abort_recommended"] = True

        if demo03_state["current_step"] < 5:
            demo03_state["current_step"] = 5
            demo03_state["step_name"] = "5. ANOMALY & DIAGNOSIS: COMMAND-RESPONSE MISMATCH (ABORT RECOMMENDED)"
    else:
        demo03_state["current_step"] = 1
        demo03_state["step_name"] = "1. ORBIT-RAISING PREPARATION PASS"

    # Log replay point
    point = {
        "timestamp": time.time(),
        "sim_time_s": sim_time,
        "step": demo03_state["current_step"],
        "step_name": demo03_state["step_name"],
        "command_sent": demo03_state["command_sent"],
        "expected_valve_status": "OPEN" if demo03_state["command_sent"] else "CLOSED",
        "actual_valve_status": "CLOSED",
        "expected_pressure_bar": 18.5 if demo03_state["command_sent"] else 0.0,
        "actual_pressure_bar": 0.0,
        "expected_dv_ms": 0.45 if demo03_state["command_sent"] else 0.0,
        "actual_dv_ms": 0.0,
        "mismatch_score": 0.984 if demo03_state["mismatch_anomaly"] else 0.05,
    }
    if demo03_state["active"] and (len(demo03_state["replay_history"]) == 0 or sim_time - demo03_state["replay_history"][-1]["sim_time_s"] >= 0.5):
        demo03_state["replay_history"].append(point)

    return {
        "demo_id": "DEMO_03",
        "title": "DEMO 03 — ORBIT-RAISING COMMAND FAILURE",
        "educational_disclaimer": DISCLAIMER_TEXT,
        "active": demo03_state["active"],
        "current_step": demo03_state["current_step"],
        "step_name": demo03_state["step_name"],
        "sim_time_s": sim_time,
        "command": {
            "id": "CMD_ORBIT_RAISE_BURN_01",
            "sent": demo03_state["command_sent"],
            "sent_at": "t+5.0s",
            "type": "THRUSTER_MAIN_BURN",
            "duration_s": 10.0,
        },
        "anomaly": {
            "detected": demo03_state["mismatch_anomaly"],
            "score": 0.984 if demo03_state["mismatch_anomaly"] else 0.05,
            "label": "Command-Response Mismatch — Propulsion Main Latching Valve Failed to Open" if demo03_state["mismatch_anomaly"] else "NOMINAL — NO ANOMALIES",
        },
        "diagnosis": {
            "affected_subsystem": "Propulsion",
            "affected_component": "Main Latching Valve 01",
            "root_cause": "Thruster valve unactuated; zero chamber pressure during active burn command",
            "severity": "CRITICAL",
            "confidence": 0.98,
        },
        "recommended_action": {
            "action_id": "ABORT_MANEUVER",
            "description": "Abort orbit-raising burn, safe propulsion feedlines, transition to Sun-Pointing Safe Hold",
        },
        "mismatch_monitor": {
            "detected": demo03_state["mismatch_anomaly"],
            "score": 0.984 if demo03_state["mismatch_anomaly"] else 0.05,
            "label": "COMMAND-RESPONSE MISMATCH — PROPULSION VALVE FAILURE",
            "expected": {
                "valve_status": "OPEN",
                "thruster_pressure_bar": 18.5,
                "delta_v_ms": 0.45,
            },
            "actual": {
                "valve_status": "CLOSED",
                "thruster_pressure_bar": 0.0,
                "delta_v_ms": 0.0,
            },
        },
        "fdir": {
            "subsystem": "PROPULSION",
            "component": "MAIN_LATCHING_VALVE_01",
            "fault": "Propulsion main valve failure to respond",
            "severity": "HIGH",
            "recommendation": "ABORT_MANEUVER",
        },
        "action_executed": demo03_state["abort_executed"],
        "abort_executed": demo03_state["abort_executed"],
        "recovery_verified": demo03_state["safe_state_recovered"],
        "safe_state_recovered": demo03_state["safe_state_recovered"],
        "outcome": "Orbit-raising maneuver aborted safely. Spacecraft stabilized in Sun-Pointing Safe Hold; propellant depletion and thermal shock prevented.",
        "event_timeline": demo03_state["event_timeline"],
    }

@router.get("/demo/03/explainability")
async def get_demo03_explainability():
    """Return decision explainability breakdown for DEMO 03."""
    return {
        "demo_id": "DEMO_03",
        "educational_disclaimer": DISCLAIMER_TEXT,
        "action": "ABORT_MANEUVER",
        "confidence_pct": 98.4,
        "evidence": [
            "Command-response telemetry mismatch: Command CMD_ORBIT_RAISE sent, but valve status remained CLOSED.",
            "Thruster chamber pressure zero: 0.0 bar vs Expected 18.5 bar.",
            "Zero velocity change applied: Actual ΔV = 0.00 m/s vs Expected 0.45 m/s.",
            "Subsystem fault isolation confirmed main latching valve mechanical failure.",
        ],
        "alternatives_considered": [
            {
                "action": "RETRY_VALVE_OPEN",
                "risk_level": "HIGH",
                "outcome": "REJECTED — Risk of uncommanded fuel leak or hydraulic pressure shock into unheated chamber.",
            },
            {
                "action": "FORCE_CONTINUE_BURN",
                "risk_level": "CRITICAL",
                "outcome": "REJECTED — Severe risk of catalyst bed thermal shock and uncommanded attitude tumble.",
            },
            {
                "action": "ABORT_MANEUVER",
                "risk_level": "ZERO",
                "outcome": "SELECTED — Safest mission-preserving response; halts burn and preserves spacecraft control.",
            },
        ],
        "why_selected": (
            "ABORT_MANEUVER was selected because it immediately neutralizes propulsion fault escalation, "
            "prevents uncommanded thruster damage, and safely transitions ASTRA-01 to a stable recovery state."
        ),
    }

@router.post("/demo/03/start")
async def start_demo03(
    command_delay_s: float = Query(5.0, description="Delay before orbit-raising burn command [s]")
):
    """Reset Digital Twin, load Demo03Scenario, and start demo execution."""
    state_store.reset_simulation()
    scenario = Demo03Scenario(command_delay_s=command_delay_s)
    state_store.twin.set_scenario(scenario)
    state_store.start_simulation(speed_multiplier=1.0)

    demo03_state["active"] = True
    demo03_state["current_step"] = 1
    demo03_state["step_name"] = "1. ORBIT-RAISING PREPARATION PASS"
    demo03_state["command_sent"] = False
    demo03_state["expected_response_missing"] = False
    demo03_state["mismatch_anomaly"] = False
    demo03_state["diagnosis_made"] = False
    demo03_state["abort_recommended"] = False
    demo03_state["abort_executed"] = False
    demo03_state["safe_state_recovered"] = False
    demo03_state["replay_history"] = []
    demo03_state["event_timeline"] = [
        {"time": "t+0.0s", "event": "COMMAND SENT", "detail": "Orbit-raising maneuver sequence initiated in MANEUVER mode."},
        {"time": f"t+{command_delay_s:.0f}.0s", "event": "EXPECTED RESPONSE", "detail": "Thruster main latching valve open response expected."},
    ]

    return {"success": True, "message": "DEMO 03 Started successfully."}

@router.post("/demo/03/send-command")
async def send_orbit_raising_command():
    """Force immediate sending of orbit-raising burn command."""
    state_store.twin.apply_command({
        "command_id": "CMD_MODE_CHANGE",
        "params": {"mode": "MANEUVER"},
    })
    result = state_store.twin.apply_command({
        "command_id": "CMD_THRUSTER_FIRE",
        "params": {"duration_s": 10.0, "thruster_id": "MAIN"},
    })
    demo03_state["command_sent"] = True
    demo03_state["expected_response_missing"] = True
    demo03_state["mismatch_anomaly"] = True
    demo03_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "RESPONSE NOT DETECTED",
        "detail": "Command CMD_ORBIT_RAISE sent; main valve failed to respond (valve CLOSED, pressure 0 bar).",
    })
    demo03_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "ANOMALY",
        "detail": "Command-Response Mismatch score 0.984; Telemetry inconsistent with expected state.",
    })
    demo03_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "DIAGNOSIS",
        "detail": "FDIR diagnosed Propulsion main latching valve mechanical response failure.",
    })
    return {"success": True, "message": "Orbit-raising command sent; mismatch detected.", "command_result": result}

@router.post("/demo/03/abort-maneuver")
async def abort_maneuver_demo03():
    result = state_store.twin.apply_command({
        "command_id": "CMD_MODE_CHANGE",
        "params": {"mode": "RECOVERY"},
    })
    demo03_state["abort_executed"] = True
    demo03_state["safe_state_recovered"] = True
    demo03_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "MANEUVER ABORT",
        "detail": "Executed ABORT_MANEUVER command. Thruster burn halted.",
    })
    demo03_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "SAFE/RECOVERY STATE",
        "detail": "ASTRA-01 transitioned to RECOVERY mode; solar pointing hold active.",
    })
    return {"success": True, "message": "Maneuver aborted; safe state recovered.", "command_result": result}

@router.get("/demo/03/replay")
async def get_demo03_replay():
    """Return recorded telemetry history for Mission Replay scrubber."""
    return {
        "title": "DEMO 03 Mission Replay Data",
        "recorded_points": len(demo03_state["replay_history"]),
        "replay_history": demo03_state["replay_history"],
        "event_timeline": demo03_state["event_timeline"],
    }
