"""Unit and Integration tests for ASTRA Predictive Maintenance & RUL Estimation."""
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_predictive_maintenance_components_endpoint():
    """Verify GET /api/predictive-maintenance/components returns simulation-based RUL estimates."""
    res = client.get("/api/predictive-maintenance/components")
    assert res.status_code == 200
    data = res.json()

    assert data["label"] == "SIMULATION-BASED RUL ESTIMATE"
    assert "subsystems" in data
    assert "reaction_wheels" in data["subsystems"]
    assert "battery" in data["subsystems"]
    assert "gyroscope" in data["subsystems"]
    assert "communication" in data["subsystems"]

    # Verify battery structure
    batt = data["subsystems"]["battery"]
    assert "health_score_pct" in batt
    assert "degradation_trend" in batt
    assert "estimated_rul_hours" in batt
    assert "confidence_pct" in batt
    assert "maintenance_recommendation" in batt

def test_predictive_maintenance_history_endpoint():
    """Verify GET /api/predictive-maintenance/history returns historical and extrapolated points."""
    res = client.get("/api/predictive-maintenance/history")
    assert res.status_code == 200
    data = res.json()

    assert data["label"] == "SIMULATION-BASED RUL ESTIMATE"
    assert "extrapolated_points" in data
    assert len(data["extrapolated_points"]) > 0

def test_inject_reaction_wheel_degradation():
    """Verify POST /api/predictive-maintenance/inject-degradation degrades RW health."""
    res = client.post("/api/predictive-maintenance/inject-degradation?wheel_index=1&wear_factor=3.0")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True

    # Re-check components health
    res_comp = client.get("/api/predictive-maintenance/components")
    data_comp = res_comp.json()
    rw2 = data_comp["subsystems"]["reaction_wheels"]["components"]["rw_02"]
    assert rw2["health_score_pct"] <= 90.0
