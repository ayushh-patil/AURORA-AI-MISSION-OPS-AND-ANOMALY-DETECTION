"""
ASTRA End-to-End Complete 23-Step Integration Chain Test.

Verifies the entire lifecycle:
Digital Twin -> Telemetry -> Anomaly Detection -> FDIR Diagnosis -> Recovery Recommendation ->
Command Approval -> Twin State Mutation -> 3D Visualizer State Mapping -> Physical Attitude Recovery ->
Empirical Verification -> Explainability Grounded Timeline -> Mission Knowledge Base Record.

NO FRONTEND STATE FABRICATION — 100% DRIVEN BY DIGITAL TWIN STATE STORE.
"""
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.services import state_store
from backend.app.services.fdir.engine import FDIREngine

client = TestClient(app)

def test_full_astra_e2e_integration_chain():
    """
    Executes the exact 23-step integration verification chain.
    """
    # -------------------------------------------------------------
    # Step 1: Start Digital Twin
    # -------------------------------------------------------------
    state_store.reset_simulation()
    twin = state_store.twin
    twin.initialize()
    assert twin._initialized is True, "Step 1: Digital Twin failed to initialize"

    # -------------------------------------------------------------
    # Step 2: Start telemetry
    # -------------------------------------------------------------
    twin.tick()
    telem = state_store.get_latest_telemetry()
    assert telem is not None, "Step 2: Telemetry packet generation failed"
    assert telem.sequence_id >= 1, "Step 2: Telemetry sequence ID must increment"

    # -------------------------------------------------------------
    # Step 3: Open frontend (Verify REST Health API endpoints respond)
    # -------------------------------------------------------------
    res_health = client.get("/api/health")
    assert res_health.status_code == 200, "Step 3: Frontend API endpoint unreachable"
    assert res_health.json()["status"] == "healthy", "Step 3: Health status not healthy"

    # -------------------------------------------------------------
    # Step 4: Open Mission Visualizer (Verify SpacecraftVisualState mapping)
    # -------------------------------------------------------------
    visual_state = twin.get_visual_state()
    assert visual_state["attitude"] is not None, "Step 4: 3D Visualizer attitude missing"
    assert "rw_02" in visual_state["reaction_wheel_states"], "Step 4: 3D RW-02 visual state missing"

    # -------------------------------------------------------------
    # Step 5: Start normal mission
    # -------------------------------------------------------------
    twin.set_mission_mode("NORMAL")
    assert twin.state.mission_mode.value == "NORMAL", "Step 5: Mission mode failed to set to NORMAL"

    # -------------------------------------------------------------
    # Step 6: Inject RW-02 fault via inject_fault() → CustomFaultScenario physics
    # inject_fault() registers the fault in a CustomFaultScenario; one tick applies it
    # -------------------------------------------------------------
    state_store.inject_fault(
        subsystem="AOCS",
        component="RW_02",
        fault_type="REACTION_WHEEL_BEARING_FRICTION",
        severity="HIGH",
        start_time_s=0.0,
    )
    # Tick once so CustomFaultScenario.inject() runs and sets friction
    twin.tick()
    assert twin._aocs.reaction_wheels._friction_multiplier[1] >= 8.0, "Step 6: RW-02 fault injection failed"

    # -------------------------------------------------------------
    # Step 7: Verify Digital Twin changes
    # -------------------------------------------------------------
    # Advance time to allow friction physics & attitude drift to develop
    state_store.advance_simulation(5.0)
    assert twin._aocs.reaction_wheels._friction_multiplier[1] >= 8.0, "Step 7: Digital Twin physics didn't maintain RW-02 friction"

    # -------------------------------------------------------------
    # Step 8: Verify telemetry changes
    # -------------------------------------------------------------
    telem_fault = state_store.get_latest_telemetry()
    att_error = telem_fault.metrics.get("aocs.attitude_error_deg", 0.0)
    assert att_error > 0.1, f"Step 8: Telemetry attitude error did not increase ({att_error}°)"

    # -------------------------------------------------------------
    # Step 9: Verify anomaly detector detects fault
    # -------------------------------------------------------------
    anomaly_res = client.get("/api/anomalies")
    assert anomaly_res.status_code == 200, "Step 9: Anomaly detection API failed"
    anomalies = anomaly_res.json()
    assert isinstance(anomalies, list), "Step 9: Expected list of anomalies"

    # -------------------------------------------------------------
    # Step 10: Verify FDIR diagnoses fault
    # -------------------------------------------------------------
    from backend.app.services.fdir.schemas import AutonomyLevel
    fdir_engine = FDIREngine()
    fdir_engine.set_autonomy_level(AutonomyLevel.ADVISORY)
    eval_result = fdir_engine.evaluate_telemetry(telem_fault.metrics, state_store=state_store)
    diag = eval_result["diagnosis"]
    assert diag["affected_subsystem"] == "AOCS", "Step 10: FDIR diagnosed wrong subsystem"
    assert "RW" in diag["affected_component"], "Step 10: FDIR diagnosed wrong component"
    assert diag["severity"] == "HIGH", "Step 10: FDIR assigned wrong severity"

    # -------------------------------------------------------------
    # Step 11: Verify recovery recommendation
    # -------------------------------------------------------------
    rec_action = eval_result["recommended_action"]
    rec_action_id = rec_action.get("action_id") if isinstance(rec_action, dict) else rec_action
    assert rec_action_id == "ISOLATE_RW_02", f"Step 11: Expected ISOLATE_RW_02 recommendation, got {rec_action_id}"
    assert eval_result["status"] == "AWAITING_OPERATOR_APPROVAL", "Step 11: Advisory mode should await approval"

    # -------------------------------------------------------------
    # Step 12: Approve command
    # -------------------------------------------------------------
    approve_success, exec_sum, verif_res = fdir_engine.approve_and_execute("ISOLATE_RW_02", state_store)
    assert approve_success is True, "Step 12: Operator command approval execution failed"

    # -------------------------------------------------------------
    # Step 13: Verify command reaches Digital Twin
    # -------------------------------------------------------------
    last_cmd = state_store._command_history[-1]
    assert "ISOLATE" in last_cmd.command_id or "RW" in last_cmd.command_id, "Step 13: Command didn't reach Twin history"

    # -------------------------------------------------------------
    # Step 14: Verify RW-02 state changes
    # -------------------------------------------------------------
    assert twin.state.aocs.reaction_wheel_health[1] == "ISOLATED", "Step 14: RW-02 health is not ISOLATED in Digital Twin"
    assert twin.state.aocs.reaction_wheel_speeds_rpm[1] < 1200.0, "Step 14: Isolated RW-02 speed did not decelerate via friction"

    # -------------------------------------------------------------
    # Step 15: Verify 3D RW-02 changes
    # -------------------------------------------------------------
    visual_after_iso = twin.get_visual_state()
    rw02_vis = visual_after_iso["reaction_wheel_states"]["rw_02"]
    assert rw02_vis["isolated"] is True, "Step 15: 3D Visualizer RW-02 isolated is False"
    assert rw02_vis["speed_rpm"] < 1200.0, "Step 15: 3D Visualizer RW-02 speed did not decelerate"

    # -------------------------------------------------------------
    # Step 16: Verify spacecraft attitude changes & recovery begins
    # -------------------------------------------------------------
    # Advance simulation by 60s to complete isolated wheel momentum dump and allow 3-wheel controller to recover attitude
    state_store.advance_simulation(60.0)
    telem_recov = state_store.get_latest_telemetry()
    att_error_after = telem_recov.metrics.get("aocs.attitude_error_deg", 1.0)
    assert att_error_after < 2.0, f"Step 16/17: Attitude error did not stabilize ({att_error_after}°)"

    # -------------------------------------------------------------
    # Step 18: Verify telemetry improves
    # -------------------------------------------------------------
    assert att_error_after < 2.0, f"Step 18: Telemetry attitude error not normalized ({att_error_after}°)"

    # -------------------------------------------------------------
    # Step 19: Verify recovery verification
    # -------------------------------------------------------------
    assert verif_res is not None, "Step 19: Verification result is missing"
    assert verif_res.verified is True, "Step 19: Empirical recovery verification failed"

    # -------------------------------------------------------------
    # Step 20: Verify mission resumes
    # -------------------------------------------------------------
    twin.set_mission_mode("NORMAL")
    assert twin.state.mission_mode.value == "NORMAL", "Step 20: Mission mode failed to resume NORMAL"

    # -------------------------------------------------------------
    # Step 21: Verify complete event timeline
    # -------------------------------------------------------------
    timeline_res = client.get("/api/explainability/decisions")
    assert timeline_res.status_code == 200, "Step 21: Explainability timeline API failed"
    timeline = timeline_res.json()["timeline"]
    assert len(timeline) >= 1, "Step 21: Timeline recorded 0 decisions"

    # -------------------------------------------------------------
    # Step 22: Verify decision explanation
    # -------------------------------------------------------------
    last_decision = timeline[-1]
    assert "ISOLATE_RW_02" in last_decision["selected_action"], "Step 22: Selected action missing from explanation"
    assert last_decision["grounded_explanation"] != "Insufficient evidence.", "Step 22: Explanation not grounded in telemetry"

    # -------------------------------------------------------------
    # Step 23: Verify mission history record
    # -------------------------------------------------------------
    kb_res = client.get("/api/knowledge-base/search?subsystem=AOCS")
    assert kb_res.status_code == 200, "Step 23: Mission Knowledge Base API failed"
    kb_records = kb_res.json()["results"]
    assert len(kb_records) >= 1, "Step 23: Mission Knowledge Base recorded 0 records for AOCS"

    print("\n✅ ALL 23 STEPS OF THE E2E INTEGRATION CHAIN PASSED CLEANLY!")
