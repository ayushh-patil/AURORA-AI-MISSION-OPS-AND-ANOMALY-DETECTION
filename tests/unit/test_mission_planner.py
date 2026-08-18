"""Unit and Integration tests for ASTRA Mission Planner & Constraint Engine."""
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.services.mission_planner import MissionTask, DeterministicConstraintEngine

client = TestClient(app)

def test_preset_tasks_endpoint():
    """Verify GET /api/mission-planner/preset-tasks returns standard preset tasks."""
    res = client.get("/api/mission-planner/preset-tasks")
    assert res.status_code == 200
    data = res.json()
    assert "preset_tasks" in data
    assert len(data["preset_tasks"]) >= 5

def test_attitude_conflict_detection():
    """Verify deterministic constraint engine detects attitude collisions."""
    t1 = MissionTask("T1", "Imaging", "EARTH_IMAGING", 10.0, 15.0, attitude_requirement="NADIR_POINTING")
    t2 = MissionTask("T2", "Maneuver", "ORBIT_MANEUVER", 12.0, 10.0, attitude_requirement="VELOCITY_VECTOR_POINTING")

    val = DeterministicConstraintEngine.validate_constraints([t1, t2])
    assert val["valid"] is False
    assert val["conflict_count"] >= 1
    assert any(c["type"] == "ATTITUDE_CONFLICT" for c in val["conflicts"])

def test_auto_schedule_resolves_attitude_conflict():
    """Verify auto_schedule shifts colliding tasks to resolve attitude conflict."""
    t1 = MissionTask("T1", "Imaging", "EARTH_IMAGING", 10.0, 15.0, priority=1, attitude_requirement="NADIR_POINTING")
    t2 = MissionTask("T2", "Maneuver", "ORBIT_MANEUVER", 12.0, 10.0, priority=2, attitude_requirement="VELOCITY_VECTOR_POINTING")

    proposed = DeterministicConstraintEngine.auto_schedule([t1, t2])
    val = DeterministicConstraintEngine.validate_constraints(proposed)
    assert val["valid"] is True
    assert val["conflict_count"] == 0
    assert proposed[1].start_time_s >= t1.end_time_s

def test_simulate_schedule_endpoint():
    """Verify POST /api/mission-planner/simulate returns Digital Twin physics simulation profiles."""
    presets = client.get("/api/mission-planner/preset-tasks").json()["preset_tasks"]
    res = client.post("/api/mission-planner/simulate", json=presets)
    assert res.status_code == 200
    data = res.json()

    assert "result" in data
    assert "resource_profiles" in data["result"]
    assert "power_profile_w" in data["result"]["resource_profiles"]
    assert "mission_impact" in data["result"]
