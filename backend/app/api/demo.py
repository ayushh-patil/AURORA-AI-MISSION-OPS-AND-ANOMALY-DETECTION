"""DEMO 01 Control & Replay API endpoints."""
from fastapi import APIRouter, Query, Body
from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
import time

from backend.app.services import state_store
from simulation.scenarios.demo01_rw_failure import Demo01Scenario

router = APIRouter()

# In-memory store for Demo 01 state & replay timeline
demo_state = {
    "active": False,
    "autonomy_mode": "ADVISORY",  # ADVISORY | CONDITIONAL | EMERGENCY
    "current_step": 1,
    "step_name": "1. NORMAL IMAGING PASS",
    "fault_triggered": False,
    "anomaly_detected": False,
    "fdir_recommended": False,
    "action_approved": False,
    "recovery_verified": False,
    "mission_resumed": False,
    "event_timeline": [],
    "replay_history": [],
}

@router.get("/demo/01/status")
async def get_demo01_status():
    """Return status of DEMO 01 mission execution."""
    twin = state_store.twin
    sim_time = twin.sim_time_s
    aocs = twin.aocs.snapshot()
    rw_health = twin.aocs.reaction_wheels.health
    rw_speeds = twin.aocs.reaction_wheels.speeds_rpm

    # Check physics state transitions
    rw2_degraded = rw_health[1] in ("DEGRADED", "FAILED")
    rw2_isolated = rw_health[1] == "ISOLATED"
    attitude_err = aocs.attitude_error_deg

    # Update step logic
    if not demo_state["active"]:
        demo_state["step_name"] = "STANDBY (Click Start Demo)"
        demo_state["current_step"] = 0
    elif rw2_isolated and attitude_err < 1.0 and sim_time > 20.0:
        demo_state["current_step"] = 6
        demo_state["step_name"] = "6. RECOVERY VERIFIED & MISSION RESUMED"
        demo_state["recovery_verified"] = True
        demo_state["mission_resumed"] = True
    elif rw2_isolated:
        demo_state["current_step"] = 5
        demo_state["step_name"] = "5. RW-02 ISOLATED — ATTITUDE RECOVERING"
        demo_state["action_approved"] = True
    elif rw2_degraded or attitude_err > 2.0 or sim_time >= 15.0:
        demo_state["fault_triggered"] = True
        demo_state["anomaly_detected"] = True
        demo_state["fdir_recommended"] = True

        # Auto-execute in CONDITIONAL mode
        if demo_state["autonomy_mode"] == "CONDITIONAL" and not rw2_isolated:
            twin.apply_command({"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 1}})
            demo_state["action_approved"] = True
            demo_state["event_timeline"].append({
                "time": f"t+{sim_time:.1f}s",
                "event": "AUTONOMOUS RECOVERY (CONDITIONAL)",
                "detail": "FDIR automatically executed ISOLATE_RW_02 without waiting for operator",
            })

        if rw2_isolated:
            demo_state["current_step"] = 5
            demo_state["step_name"] = "5. RW-02 ISOLATED — ATTITUDE RECOVERING"
        elif demo_state["autonomy_mode"] == "ADVISORY":
            demo_state["current_step"] = 4
            demo_state["step_name"] = "4. FDIR RECOMMENDATION: ISOLATE_RW_02 (OPERATOR APPROVAL REQUIRED)"
        else:
            demo_state["current_step"] = 3
            demo_state["step_name"] = "3. ANOMALY DETECTED: RW-02 DEGRADATION"
    else:
        demo_state["current_step"] = 1
        demo_state["step_name"] = "1. NORMAL MISSION — OPTICAL IMAGING PASS"

    # Log replay point
    point = {
        "timestamp": time.time(),
        "sim_time_s": sim_time,
        "step": demo_state["current_step"],
        "step_name": demo_state["step_name"],
        "attitude_error": attitude_err,
        "rw2_speed": rw_speeds[1],
        "rw2_current": abs(rw_speeds[1]) * 0.00005 + (0.05 if rw2_degraded else 0),
        "rw2_health": rw_health[1],
        "mission_mode": twin.mode.value,
        "anomaly_score": 0.88 if demo_state["anomaly_detected"] else 0.12,
    }
    if demo_state["active"] and (len(demo_state["replay_history"]) == 0 or sim_time - demo_state["replay_history"][-1]["sim_time_s"] >= 0.5):
        demo_state["replay_history"].append(point)

    return {
        "demo_id": "DEMO_01",
        "title": "DEMO 01 — REACTION WHEEL FAILURE AND AUTONOMOUS RECOVERY",
        "active": demo_state["active"],
        "autonomy_mode": demo_state["autonomy_mode"],
        "current_step": demo_state["current_step"],
        "step_name": demo_state["step_name"],
        "sim_time_s": sim_time,
        "telemetry": {
            "attitude_error_deg": attitude_err,
            "rw2_speed_rpm": rw_speeds[1],
            "rw2_health": rw_health[1],
            "mission_mode": twin.mode.value,
        },
        "anomaly": {
            "detected": demo_state["anomaly_detected"],
            "score": 0.88 if demo_state["anomaly_detected"] else 0.12,
            "label": "RW-02 Elevated Bearing Friction (Friction Surge 8.0x)" if demo_state["anomaly_detected"] else "NOMINAL — NO ANOMALIES",
        },
        "diagnosis": {
            "affected_subsystem": "AOCS",
            "affected_component": "RW_2 (Reaction Wheel 2)",
            "root_cause": "Elevated bearing friction causing speed degradation",
            "severity": "HIGH",
            "confidence": 0.92,
        },
        "recommended_action": {
            "action_id": "ISOLATE_RW_02",
            "description": "Isolate degraded wheel, restore 3-wheel momentum control across healthy pyramid wheels",
        },
        "fdir": {
            "subsystem": "AOCS",
            "component": "RW-02",
            "fault": "Reaction wheel degradation & bearing friction",
            "severity": "HIGH",
            "recommendation": "ISOLATE_RW_02",
            "approval_required": demo_state["autonomy_mode"] == "ADVISORY",
        },
        "action_executed": demo_state["action_approved"],
        "recovery_verified": demo_state["recovery_verified"],
        "mission_resumed": demo_state["mission_resumed"],
        "outcome": "RW-02 isolated. AOCS momentum redistributed across remaining 3 wheels; attitude error reduced to <0.5°.",
        "event_timeline": demo_state["event_timeline"],
    }

@router.post("/demo/01/start")
async def start_demo01(
    fault_delay_s: float = Query(15.0, description="Delay before RW-02 fault injection [s]")
):
    """Reset Digital Twin, load Demo01Scenario, and start demo execution."""
    state_store.reset_simulation()
    scenario = Demo01Scenario(fault_delay_s=fault_delay_s)
    state_store.twin.set_scenario(scenario)
    state_store.start_simulation(speed_multiplier=1.0)

    demo_state["active"] = True
    demo_state["current_step"] = 1
    demo_state["step_name"] = "1. NORMAL MISSION — OPTICAL IMAGING PASS"
    demo_state["fault_triggered"] = False
    demo_state["anomaly_detected"] = False
    demo_state["fdir_recommended"] = False
    demo_state["action_approved"] = False
    demo_state["recovery_verified"] = False
    demo_state["mission_resumed"] = False
    demo_state["replay_history"] = []
    demo_state["event_timeline"] = [
        {"time": "t+0.0s", "event": "DEMO STARTED", "detail": "ASTRA-01 initialized in PAYLOAD mode; optical imaging active."},
        {"time": f"t+{fault_delay_s:.0f}.0s", "event": "SCHEDULED FAULT", "detail": "RW-02 bearing friction fault scheduled."},
    ]

    return {"success": True, "message": "DEMO 01 Started successfully."}

@router.post("/demo/01/trigger-fault")
async def trigger_fault_demo01():
    """Manually force immediate injection of RW-02 friction failure."""
    state_store.twin.aocs.reaction_wheels.set_friction_multiplier(1, 8.0)
    state_store.twin.aocs._omega_rads[1] = 0.05
    demo_state["fault_triggered"] = True
    demo_state["anomaly_detected"] = True
    demo_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "FAULT INJECTED",
        "detail": "RW-02 bearing friction surged to 8.0x; attitude error spiking.",
    })
    return {"success": True, "message": "RW-02 fault injected immediately."}

@router.post("/demo/01/approve")
async def approve_isolation_demo01():
    """Operator approves ISOLATE_RW_02 command in ADVISORY mode."""
    res = state_store.twin.apply_command({"command_id": "CMD_RW_ISOLATE", "params": {"wheel_index": 1}})
    demo_state["action_approved"] = True
    demo_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "OPERATOR APPROVED",
        "detail": "Operator approved ISOLATE_RW_02 command. RW-02 powered off.",
    })
    return {"success": True, "result": res}

@router.post("/demo/01/set-autonomy")
async def set_autonomy_mode(
    mode: str = Query("ADVISORY", description="Autonomy level (ADVISORY or CONDITIONAL)")
):
    """Switch autonomy governance level for Demo 01."""
    mode_upper = mode.upper()
    if mode_upper in ("ADVISORY", "CONDITIONAL"):
        demo_state["autonomy_mode"] = mode_upper
        demo_state["event_timeline"].append({
            "time": f"t+{state_store.twin.sim_time_s:.1f}s",
            "event": "AUTONOMY MODE CHANGED",
            "detail": f"Switched autonomy level to {mode_upper}",
        })
        return {"success": True, "autonomy_mode": mode_upper}
    return {"success": False, "message": "Invalid mode. Choose ADVISORY or CONDITIONAL"}

@router.get("/demo/01/replay")
async def get_demo01_replay():
    """Return recorded telemetry history and timeline events for Mission Replay scrubber."""
    return {
        "title": "DEMO 01 Mission Replay Data",
        "recorded_points": len(demo_state["replay_history"]),
        "replay_history": demo_state["replay_history"],
        "event_timeline": demo_state["event_timeline"],
    }
