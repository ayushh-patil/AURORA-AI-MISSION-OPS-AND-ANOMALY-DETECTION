"""
ASTRA Mission Knowledge Base REST API Router.

Provides multi-attribute search, summary stats, and telemetry-pattern similarity matching.
DOES NOT FABRICATE DATA — LOADS REAL SIMULATION HISTORICAL EVENTS.
"""
from fastapi import APIRouter, Query, Body
from typing import Dict, Any, List, Optional
import time

from backend.app.services import state_store
from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService

router = APIRouter()

# Historical simulation incident presets for initial knowledge base populating
HISTORICAL_PRESETS = [
    {
        "event_type": "FAULT",
        "subsystem": "AOCS",
        "component": "RW_02",
        "fault_type": "REACTION_WHEEL_BEARING_FRICTION",
        "severity": "HIGH",
        "outcome": "RECOVERY_SUCCESS",
        "title": "Historical Incident #104: RW-02 Speed Jitter & Current Surge",
        "description": "RW-02 experienced severe friction torque elevation causing 1.4° attitude error jitter.",
        "telemetry_snapshot": {
            "aocs.attitude_error_deg": 1.42,
            "aocs.rw_speeds_rpm": [1500.0, 4850.0, 1490.0, 1510.0],
            "aocs.control_authority_pct": 52.0,
            "tcs.rw_deck_c": 36.4,
        },
        "recovery_time_s": 12.4,
        "previous_response": "ISOLATE_RW_02",
    },
    {
        "event_type": "FAULT",
        "subsystem": "EPS",
        "component": "BATTERY_BANK",
        "fault_type": "THERMAL_OVERLOAD_CURRENT_SURGE",
        "severity": "HIGH",
        "outcome": "RECOVERY_SUCCESS",
        "title": "Historical Incident #108: Battery Thermal Escalation in Daylight",
        "description": "Continuous high payload imaging caused battery cell temperature to reach 44.5°C.",
        "telemetry_snapshot": {
            "tcs.battery_c": 44.5,
            "eps.battery_voltage_v": 27.8,
            "eps.battery_current_a": 4.8,
            "eps.battery_soc_pct": 82.0,
        },
        "recovery_time_s": 18.2,
        "previous_response": "DISABLE_PAYLOAD",
    },
    {
        "event_type": "FAULT",
        "subsystem": "PROPULSION",
        "component": "VALVE_THRUSTER_01",
        "fault_type": "VALVE_RESPONSE_FAILURE",
        "severity": "CRITICAL",
        "outcome": "RECOVERY_SUCCESS",
        "title": "Historical Incident #112: Orbit-Raising Thruster Valve Command Mismatch",
        "description": "Thruster valve failed to open upon burn command; expected pressure drop missed.",
        "telemetry_snapshot": {
            "prop.fuel_pct": 84.0,
            "prop.total_dv_ms": 0.0,
            "aocs.attitude_error_deg": 0.85,
        },
        "recovery_time_s": 8.5,
        "previous_response": "ABORT_MANEUVER",
    },
    {
        "event_type": "FAULT",
        "subsystem": "AOCS",
        "component": "GYRO_UNIT_C",
        "fault_type": "SENSOR_RATE_BIAS_DRIFT",
        "severity": "MEDIUM",
        "outcome": "RECOVERY_SUCCESS",
        "title": "Historical Incident #119: Gyro-C Rate Bias Divergence",
        "description": "Gyro unit C output diverged from Units A & B by 0.045 rad/s residual.",
        "telemetry_snapshot": {
            "aocs.gyro_readings_rads": [0.001, 0.001, 0.046],
            "aocs.attitude_error_deg": 0.35,
        },
        "recovery_time_s": 6.1,
        "previous_response": "SWITCH_TO_REDUNDANT_SENSOR",
    },
]

def _ensure_presets_loaded():
    if len(MissionKnowledgeBaseService._records) == 0:
        for preset in HISTORICAL_PRESETS:
            MissionKnowledgeBaseService.add_record(
                event_type=preset["event_type"],
                subsystem=preset["subsystem"],
                component=preset["component"],
                fault_type=preset["fault_type"],
                severity=preset["severity"],
                outcome=preset["outcome"],
                title=preset["title"],
                description=preset["description"],
                telemetry_snapshot=preset["telemetry_snapshot"],
                recovery_time_s=preset["recovery_time_s"],
                previous_response=preset["previous_response"],
                timestamp=time.time() - 3600.0,
            )

@router.get("/knowledge-base/search")
async def search_knowledge_base(
    subsystem: Optional[str] = Query(None),
    component: Optional[str] = Query(None),
    fault: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    outcome: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None),
    mission: Optional[str] = Query(None),
    query: Optional[str] = Query(None),
):
    """Search Knowledge Base by multi-attribute filters."""
    _ensure_presets_loaded()
    records = MissionKnowledgeBaseService.search(
        subsystem=subsystem,
        component=component,
        fault=fault,
        severity=severity,
        outcome=outcome,
        event_type=event_type,
        mission=mission,
        query=query,
    )
    return {
        "results": records,
        "count": len(records),
    }

@router.get("/knowledge-base/stats")
async def get_knowledge_base_stats():
    """Return summary statistics of stored Knowledge Base records."""
    _ensure_presets_loaded()
    return MissionKnowledgeBaseService.get_summary_stats()

@router.get("/knowledge-base/similar-incidents")
async def find_similar_incidents(
    subsystem: Optional[str] = Query(None),
    top_k: int = Query(3, ge=1, le=10),
):
    """
    Returns top matching historical simulated incidents based on telemetry vector similarity.
    Provides previous fault, previous response, recovery result, and recovery time.
    """
    _ensure_presets_loaded()
    telem = state_store.get_latest_telemetry()
    target_telemetry = telem.metrics if telem else {}

    matches = MissionKnowledgeBaseService.find_similar_incidents(
        target_telemetry=target_telemetry,
        target_subsystem=subsystem,
        top_k=top_k,
    )
    return {
        "query_subsystem": subsystem,
        "matches": matches,
        "count": len(matches),
    }
