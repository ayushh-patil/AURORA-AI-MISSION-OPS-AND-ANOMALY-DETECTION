"""Unit tests for ASTRA Mission Knowledge Base Service and REST API."""
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService

client = TestClient(app)

def test_knowledge_base_add_and_search():
    """Verify adding records and multi-attribute search filtering."""
    MissionKnowledgeBaseService.clear()

    MissionKnowledgeBaseService.add_record(
        event_type="FAULT",
        subsystem="AOCS",
        component="RW_01",
        fault_type="FRICTION_ELEVATION",
        severity="HIGH",
        outcome="RECOVERY_SUCCESS",
        title="RW-01 Friction Elevation",
        description="Wheel 1 speed jitter observed.",
        telemetry_snapshot={"aocs.attitude_error_deg": 1.2},
    )

    MissionKnowledgeBaseService.add_record(
        event_type="COMMAND",
        subsystem="EPS",
        component="BATTERY",
        severity="NOMINAL",
        outcome="EXECUTED",
        title="Command Dispatched: CMD_PAYLOAD_OFF",
        description="Power off payload camera.",
        telemetry_snapshot={"eps.battery_soc_pct": 78.0},
    )

    # Search by subsystem AOCS
    res_aocs = MissionKnowledgeBaseService.search(subsystem="AOCS")
    assert len(res_aocs) == 1
    assert res_aocs[0]["component"] == "RW_01"

    # Search by severity HIGH
    res_high = MissionKnowledgeBaseService.search(severity="HIGH")
    assert len(res_high) == 1

    # Search by query string
    res_q = MissionKnowledgeBaseService.search(query="Payload")
    assert len(res_q) == 1
    assert res_q[0]["subsystem"] == "EPS"

def test_find_similar_incidents():
    """Verify telemetry vector similarity search for historical incidents."""
    MissionKnowledgeBaseService.clear()

    # Add candidate historical fault event
    cand = MissionKnowledgeBaseService.add_record(
        event_type="FAULT",
        subsystem="AOCS",
        component="RW_02",
        fault_type="BEARING_WEAR",
        severity="HIGH",
        outcome="RECOVERY_SUCCESS",
        title="Historical RW-02 Failure",
        description="RW-02 isolated due to bearing friction.",
        telemetry_snapshot={"aocs.attitude_error_deg": 1.4, "tcs.rw_deck_c": 36.0},
        recovery_time_s=11.5,
        previous_response="ISOLATE_RW_02",
    )

    # Active telemetry with similar pattern
    active_telemetry = {"aocs.attitude_error_deg": 1.45, "tcs.rw_deck_c": 35.8}
    matches = MissionKnowledgeBaseService.find_similar_incidents(
        target_telemetry=active_telemetry,
        target_subsystem="AOCS",
        top_k=2,
    )

    assert len(matches) >= 1
    best_match = matches[0]
    assert best_match["similarity_score_pct"] > 80.0
    assert best_match["previous_response"] == "ISOLATE_RW_02"
    assert best_match["recovery_time_s"] == 11.5

def test_knowledge_base_endpoints():
    """Verify GET /api/knowledge-base/search, stats, and similar-incidents endpoints."""
    res_search = client.get("/api/knowledge-base/search")
    assert res_search.status_code == 200
    assert "results" in res_search.json()

    res_stats = client.get("/api/knowledge-base/stats")
    assert res_stats.status_code == 200
    assert "total_records" in res_stats.json()

    res_similar = client.get("/api/knowledge-base/similar-incidents?subsystem=AOCS")
    assert res_similar.status_code == 200
    assert "matches" in res_similar.json()
