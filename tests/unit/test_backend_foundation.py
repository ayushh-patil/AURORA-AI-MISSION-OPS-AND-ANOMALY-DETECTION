import pytest
from fastapi.testclient import TestClient
from backend.app.schemas import (
    SatelliteState,
    TelemetryPacket,
    SubsystemState,
    Anomaly,
    AnomalySeverity,
    FaultDiagnosis,
    FDIRAction,
    Command,
    CommandResult,
    MissionState,
    SimulationState,
    AutonomyDecision,
    Event
)


def test_schemas_instantiation():
    """Verify all 12 required Pydantic models instantiate correctly."""
    sub_state = SubsystemState(name="Attitude Control", code="AOCS", health_pct=99.0)
    assert sub_state.code == "AOCS"

    sat_state = SatelliteState(satellite_id="ASTRA-SAT-1", subsystems={"AOCS": sub_state})
    assert sat_state.satellite_id == "ASTRA-SAT-1"

    telem_packet = TelemetryPacket(timestamp=100.0, sequence_id=1, spacecraft_mode="NOMINAL")
    assert telem_packet.sequence_id == 1

    anomaly = Anomaly(
        id="ALT-01",
        code="ALT-RW3-TEMP",
        subsystem="TCS",
        severity=AnomalySeverity.WARNING,
        title="Thermal Limit",
        description="Temp high",
        timestamp=100.0
    )
    assert anomaly.id == "ALT-01"

    diagnosis = FaultDiagnosis(
        diagnosis_id="DIAG-01",
        anomaly_id="ALT-01",
        confidence_score=0.95,
        diagnosed_root_cause="Bearing friction",
        autoencoder_mse=0.084,
        timestamp=100.0
    )
    assert diagnosis.confidence_score == 0.95

    fdir_action = FDIRAction(
        action_id="FDIR-01",
        anomaly_id="ALT-01",
        proposed_sequence=["CMD_RW3_DISABLE"],
        safety_score=0.98,
        requires_human_approval=True,
        timestamp=100.0
    )
    assert fdir_action.action_id == "FDIR-01"

    command = Command(command_id="CMD_AOCS_SLEW", target_subsystem="AOCS", priority=2)
    assert command.target_subsystem == "AOCS"

    command_result = CommandResult(
        command_id="CMD_AOCS_SLEW",
        success=True,
        message="Executed",
        execution_timestamp=100.0
    )
    assert command_result.success is True

    mission_state = MissionState(spacecraft_name="ASTRA-SAT-1", met_seconds=1000.0)
    assert mission_state.spacecraft_name == "ASTRA-SAT-1"

    sim_state = SimulationState(simulation_id="SIM-1", running=False)
    assert sim_state.running is False

    autonomy_decision = AutonomyDecision(
        decision_id="DEC-01",
        trigger_event_id="ALT-01",
        fdir_level="LEVEL_1",
        safety_validation_score=0.98,
        explanation="Reconfigured to 3 wheel pyramid",
        timestamp=100.0
    )
    assert autonomy_decision.decision_id == "DEC-01"

    event = Event(
        event_id="EVT-01",
        timestamp=100.0,
        event_type="TELEMETRY",
        actor="DIGITAL_TWIN",
        description="Sim started"
    )
    assert event.event_id == "EVT-01"


def test_api_health_endpoint(client: TestClient):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["system"] == "ASTRA"


def test_api_satellite_endpoints(client: TestClient):
    response = client.get("/api/satellite")
    assert response.status_code == 200
    data = response.json()
    assert data["satellite_id"] == "ASTRA-01"

    response_state = client.get("/api/satellite/state")
    assert response_state.status_code == 200
    state_data = response_state.json()
    assert "attitude_quaternion" in state_data
    assert "subsystems" in state_data


def test_api_telemetry_latest_endpoint(client: TestClient):
    response = client.get("/api/telemetry/latest")
    assert response.status_code == 200
    data = response.json()
    assert data is not None
    assert "eps.battery_soc_pct" in data["metrics"]


def test_api_mission_endpoint(client: TestClient):
    response = client.get("/api/mission")
    assert response.status_code == 200
    data = response.json()
    assert data["spacecraft_name"] == "ASTRA-01"


def test_api_anomalies_endpoint(client: TestClient):
    response = client.get("/api/anomalies")
    assert response.status_code == 200
    assert isinstance(response.json(), list)


def test_api_fdir_status_endpoint(client: TestClient):
    response = client.get("/api/fdir/status")
    assert response.status_code == 200
    data = response.json()
    assert "tier" in data
    assert "guardrails_active" in data


def test_api_commands_endpoint(client: TestClient):
    payload = {
        "command_id": "CMD_RW_ISOLATE",
        "target_subsystem": "AOCS",
        "parameters": {"wheel_index": 2},
        "priority": 2
    }
    response = client.post("/api/commands", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["command_id"] == "CMD_RW_ISOLATE"


def test_api_simulation_endpoints(client: TestClient):
    # GET Status
    response_status = client.get("/api/simulation/status")
    assert response_status.status_code == 200
    assert response_status.json()["running"] is False

    # POST Start
    response_start = client.post("/api/simulation/start?speed_multiplier=2.0")
    assert response_start.status_code == 200
    start_data = response_start.json()
    assert start_data["running"] is True
    assert start_data["speed_multiplier"] == 2.0


def test_websocket_mission_endpoint(client: TestClient):
    with client.websocket_connect("/ws/mission") as websocket:
        data = websocket.receive_json()
        assert data["event"] == "connection_established"
        assert data["channel"] == "/ws/mission"
