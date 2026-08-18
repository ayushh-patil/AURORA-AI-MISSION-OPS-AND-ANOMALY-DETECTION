"""DEMO 02 Predictive Thermal Analytics & Response Simulation REST API."""
from fastapi import APIRouter, Query
from typing import Dict, Any, List
import time

from backend.app.services import state_store
from simulation.scenarios.demo02_battery_thermal import Demo02Scenario

router = APIRouter()

demo02_state = {
    "active": False,
    "current_step": 1,
    "step_name": "1. NORMAL MISSION — IMAGING PASS",
    "heat_triggered": False,
    "stat_anomaly": False,
    "ml_anomaly": False,
    "predicted_cross": False,
    "response_simulated": False,
    "response_executed": False,
    "thermal_recovered": False,
    "event_timeline": [],
    "replay_history": [],
}

CRITICAL_TEMP_THRESHOLD = 55.0  # °C

@router.get("/demo/02/status")
async def get_demo02_status():
    """Return live status of DEMO 02 thermal escalation & predictive response."""
    twin = state_store.twin
    sim_time = twin.sim_time_s
    thermal = twin.thermal.snapshot()
    eps = twin.eps.snapshot()
    battery_temp = thermal.battery_c

    # Calculate thermal trend (°C/s)
    history = demo02_state["replay_history"]
    trend_deg_s = 0.0
    if len(history) >= 2:
        dt = history[-1]["sim_time_s"] - history[-2]["sim_time_s"]
        if dt > 0:
            trend_deg_s = (history[-1]["battery_temp"] - history[-2]["battery_temp"]) / dt

    # Time to threshold calculation
    time_to_threshold_s = 999.0
    if trend_deg_s > 0.05:
        time_to_threshold_s = max(0.0, (CRITICAL_TEMP_THRESHOLD - battery_temp) / trend_deg_s)

    predicted_peak_temp = battery_temp + max(0.0, trend_deg_s) * 18.0

    # Step state transitions
    if not demo02_state["active"]:
        demo02_state["step_name"] = "STANDBY (Click Start DEMO 02)"
        demo02_state["current_step"] = 0
    elif demo02_state["response_executed"] and battery_temp <= 34.0:
        demo02_state["current_step"] = 6
        demo02_state["step_name"] = "6. THERMAL RECOVERY VERIFIED — MISSION RESUMED"
        demo02_state["thermal_recovered"] = True
    elif demo02_state["response_executed"]:
        demo02_state["current_step"] = 5
        demo02_state["step_name"] = "5. PAYLOAD DISABLED — COOLING DOWN"
    elif battery_temp >= 40.0 or predicted_peak_temp >= CRITICAL_TEMP_THRESHOLD:
        demo02_state["stat_anomaly"] = True
        demo02_state["ml_anomaly"] = True
        demo02_state["predicted_cross"] = True
        demo02_state["response_simulated"] = True
        demo02_state["current_step"] = 4
        demo02_state["step_name"] = "4. PREDICTIVE RESPONSE SIMULATED — DISABLE_PAYLOAD RECOMMENDED"
    elif battery_temp >= 33.0 or sim_time >= 12.0:
        demo02_state["heat_triggered"] = True
        demo02_state["stat_anomaly"] = True
        demo02_state["current_step"] = 2
        demo02_state["step_name"] = "2. GRADUAL THERMAL ELEVATION & ANOMALY DETECTED"
    else:
        demo02_state["current_step"] = 1
        demo02_state["step_name"] = "1. NORMAL MISSION — IMAGING PASS"

    # Log replay point
    point = {
        "timestamp": time.time(),
        "sim_time_s": sim_time,
        "step": demo02_state["current_step"],
        "step_name": demo02_state["step_name"],
        "battery_temp": battery_temp,
        "bus_voltage": eps.bus_voltage_v,
        "battery_current": eps.battery_current_a,
        "battery_soc": eps.battery_soc_pct,
        "payload_draw": 45.0 if twin.payload._power_state == "IMAGING" else (8.0 if twin.payload._power_state == "STANDBY" else 0.0),
        "trend_deg_s": round(trend_deg_s, 2),
        "predicted_peak_temp": round(predicted_peak_temp, 1),
        "time_to_threshold_s": round(time_to_threshold_s, 1),
    }
    if demo02_state["active"] and (len(history) == 0 or sim_time - history[-1]["sim_time_s"] >= 0.5):
        demo02_state["replay_history"].append(point)

    # Candidates for Response Simulator
    candidate_simulations = [
        {
            "id": 1,
            "action": "CONTINUE_PAYLOAD",
            "name": "1. Continue Payload",
            "risk_level": "CRITICAL",
            "predicted_temp_c": round(battery_temp + 16.0, 1),
            "predicted_soc_pct": max(10.0, round(eps.battery_soc_pct - 12.0, 1)),
            "mission_impact": "High imaging throughput, but severe thermal runaway crash",
            "outcome": "UNSAFE — EXCEEDS SAFE ENVELOPE",
            "selected": False,
        },
        {
            "id": 2,
            "action": "REDUCE_PAYLOAD_ACTIVITY",
            "name": "2. Reduce Payload Activity (50%)",
            "risk_level": "MEDIUM",
            "predicted_temp_c": round(battery_temp + 6.0, 1),
            "predicted_soc_pct": max(10.0, round(eps.battery_soc_pct - 6.0, 1)),
            "mission_impact": "Partial imaging pass, thermal rise slowed but not halted",
            "outcome": "MARGINAL",
            "selected": False,
        },
        {
            "id": 3,
            "action": "DISABLE_PAYLOAD",
            "name": "3. Disable Payload",
            "risk_level": "LOW",
            "predicted_temp_c": round(min(battery_temp, 32.0), 1),
            "predicted_soc_pct": round(eps.battery_soc_pct, 1),
            "mission_impact": "Temporary imaging pause, EPS thermal budget fully stabilized",
            "outcome": "SAFEST MISSION-PRESERVING RESPONSE",
            "selected": True,
        },
        {
            "id": 4,
            "action": "ENTER_SAFE_MODE",
            "name": "4. Enter Safe Mode",
            "risk_level": "ZERO",
            "predicted_temp_c": 28.5,
            "predicted_soc_pct": round(eps.battery_soc_pct, 1),
            "mission_impact": "All non-essential loads off, orbital safe hold, mission aborted",
            "outcome": "MAXIMUM SAFETY — ABORTS MISSION",
            "selected": False,
        },
    ]

    return {
        "demo_id": "DEMO_02",
        "title": "DEMO 02 — BATTERY THERMAL ESCALATION AND PREDICTIVE RESPONSE",
        "active": demo02_state["active"],
        "current_step": demo02_state["current_step"],
        "step_name": demo02_state["step_name"],
        "sim_time_s": sim_time,
        "telemetry": {
            "battery_temperature_c": round(battery_temp, 2),
            "bus_voltage_v": round(eps.bus_voltage_v, 2),
            "battery_current_a": round(eps.battery_current_a, 2),
            "battery_soc_pct": round(eps.battery_soc_pct, 1),
            "payload_power_w": 45.0 if twin.payload._power_state == "IMAGING" else (8.0 if twin.payload._power_state == "STANDBY" else 0.0),
        },
        "anomaly": {
            "detected": demo02_state["heat_triggered"] or demo02_state["stat_anomaly"] or demo02_state["ml_anomaly"],
            "score": 0.945 if demo02_state["predicted_cross"] else (0.85 if demo02_state["heat_triggered"] else 0.12),
            "label": "Battery Pack Thermal Runaway Risk (Heating Rate +1.5°C/s)" if (demo02_state["heat_triggered"] or demo02_state["stat_anomaly"]) else "NOMINAL — NO ANOMALIES",
        },
        "diagnosis": {
            "affected_subsystem": "EPS / TCS",
            "affected_component": "Battery Pack & Payload Bus",
            "root_cause": "Imaging payload discharge surge causing battery thermal escalation",
            "severity": "CRITICAL",
            "confidence": 0.95,
        },
        "recommended_action": {
            "action_id": "DISABLE_PAYLOAD",
            "description": "Disable optical imaging payload (shed 45W draw) to stabilize battery temperature below 34°C",
        },
        "predictive": {
            "current_value_c": round(battery_temp, 2),
            "trend_deg_s": round(trend_deg_s, 2),
            "predicted_peak_c": round(predicted_peak_temp, 1),
            "threshold_limit_c": CRITICAL_TEMP_THRESHOLD,
            "time_to_threshold_s": round(time_to_threshold_s, 1),
            "anomaly_confidence_pct": 94.5 if demo02_state["predicted_cross"] else 12.0,
            "stat_anomaly": demo02_state["stat_anomaly"],
            "ml_anomaly": demo02_state["ml_anomaly"],
        },
        "response_simulator": {
            "evaluated": demo02_state["response_simulated"],
            "selected_action": "DISABLE_PAYLOAD",
            "candidates": candidate_simulations,
        },
        "action_executed": demo02_state["response_executed"],
        "response_executed": demo02_state["response_executed"],
        "recovery_verified": demo02_state["thermal_recovered"],
        "thermal_recovered": demo02_state["thermal_recovered"],
        "outcome": "Optical imaging payload disabled. Battery temperature stabilized below 34.0°C; EPS thermal runaway averted.",
        "event_timeline": demo02_state["event_timeline"],
    }

@router.post("/demo/02/start")
async def start_demo02(
    heat_delay_s: float = Query(10.0, description="Delay before thermal load injection [s]")
):
    """Reset Digital Twin, load Demo02Scenario, and start demo execution."""
    state_store.reset_simulation()
    scenario = Demo02Scenario(heat_start_delay_s=heat_delay_s)
    state_store.twin.set_scenario(scenario)
    state_store.start_simulation(speed_multiplier=1.0)

    demo02_state["active"] = True
    demo02_state["current_step"] = 1
    demo02_state["step_name"] = "1. NORMAL MISSION — IMAGING PASS"
    demo02_state["heat_triggered"] = False
    demo02_state["stat_anomaly"] = False
    demo02_state["ml_anomaly"] = False
    demo02_state["predicted_cross"] = False
    demo02_state["response_simulated"] = False
    demo02_state["response_executed"] = False
    demo02_state["thermal_recovered"] = False
    demo02_state["replay_history"] = []
    demo02_state["event_timeline"] = [
        {"time": "t+0.0s", "event": "DEMO STARTED", "detail": "ASTRA-01 initialized in PAYLOAD mode; initial battery temp 28.0°C."},
        {"time": f"t+{heat_delay_s:.0f}.0s", "event": "SCHEDULED THERMAL LOAD", "detail": "Gradual battery thermal load injection scheduled."},
    ]

    return {"success": True, "message": "DEMO 02 Started successfully."}

@router.post("/demo/02/trigger-heat")
async def trigger_heat_demo02():
    """Force immediate start of battery thermal escalation."""
    state_store.twin.thermal.inject_heat(1, 1.2)
    demo02_state["heat_triggered"] = True
    demo02_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "THERMAL LOAD INJECTED",
        "detail": "Battery thermal load surging +1.2°C/s; voltage sags under thermal stress.",
    })
    return {"success": True, "message": "Immediate thermal heat injected."}

@router.post("/demo/02/execute-response")
async def execute_response_demo02():
    """Execute selected safest response (DISABLE_PAYLOAD)."""
    res = state_store.twin.apply_command({"command_id": "CMD_PAYLOAD_OFF", "params": {}})
    demo02_state["response_executed"] = True
    demo02_state["event_timeline"].append({
        "time": f"t+{state_store.twin.sim_time_s:.1f}s",
        "event": "RESPONSE EXECUTED",
        "detail": "Executed DISABLE_PAYLOAD. Optical camera powered off; battery thermal load dissipating.",
    })
    return {"success": True, "result": res}

@router.get("/demo/02/replay")
async def get_demo02_replay():
    """Return recorded thermal telemetry history for Mission Replay scrubber."""
    return {
        "title": "DEMO 02 Mission Replay Data",
        "recorded_points": len(demo02_state["replay_history"]),
        "replay_history": demo02_state["replay_history"],
        "event_timeline": demo02_state["event_timeline"],
    }
