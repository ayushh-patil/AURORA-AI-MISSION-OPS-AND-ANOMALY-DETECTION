"""Unit tests for ASTRA Explainability Service and REST API."""
import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.services.explainability_service import ExplainabilityService

client = TestClient(app)

def test_explainability_service_record_and_grounding():
    """Verify ExplainabilityService logs decisions and grounds them in telemetry."""
    ExplainabilityService.clear_decisions()
    
    # Record a test decision with some expected evidence metrics
    ExplainabilityService.record_decision(
        trigger="Low battery voltage detected on EPS bus",
        detected_anomaly="Battery low voltage",
        affected_subsystem="EPS",
        evidence={"eps.battery_voltage_v": 28.0},
        anomaly_score=0.92,
        confidence=95.0,
        probable_cause="Excessive payload power load",
        severity="HIGH",
        candidate_actions=["DISABLE_PAYLOAD", "ENTER_SAFE_MODE"],
        selected_action="DISABLE_PAYLOAD",
        risk="LOW",
        expected_outcome="Reduce bus power load to safe levels",
        operator_approval="AUTO_EXECUTED",
        execution_result="SUCCESS",
        recovery_result="Battery voltage stabilized."
    )

    # 1. Query timeline without telemetry matching -> evidence passes through directly
    timeline_direct = ExplainabilityService.get_timeline(telemetry=None)
    assert len(timeline_direct) == 1
    assert timeline_direct[0]["grounded_explanation"] != "Insufficient evidence."
    assert timeline_direct[0]["recovery_result"] == "Battery voltage stabilized."

    # 2. Query timeline with matching telemetry -> evidence passes through
    telemetry_matching = {"eps": {"battery_voltage_v": 28.2}}
    timeline_grounded = ExplainabilityService.get_timeline(telemetry=telemetry_matching)
    assert timeline_grounded[0]["grounded_explanation"] != "Insufficient evidence."

    # 3. Query timeline with missing telemetry -> flags 'Insufficient evidence'
    telemetry_missing = {}
    timeline_missing = ExplainabilityService.get_timeline(telemetry=telemetry_missing)
    assert timeline_missing[0]["grounded_explanation"] == "Insufficient evidence."
    assert timeline_missing[0]["recovery_result"] == "Insufficient evidence."

def test_explainability_decisions_endpoint():
    """Verify GET /api/explainability/decisions returns timeline."""
    res = client.get("/api/explainability/decisions")
    assert res.status_code == 200
    data = res.json()
    assert "timeline" in data
    assert "count" in data
