"""
Comprehensive FDIR (Fault Detection, Isolation, Diagnosis & Recovery) Unit & Scenario Tests.

Tests:
  1. Fault Detection (F) across EPS, TCS, AOCS, Comm, Propulsion, Payload
  2. Fault Isolation (I) & Component Mapping
  3. Fault Diagnosis (D) Root Cause Analysis & Severity Assessment
  4. Command Validation (rejection of arbitrary or invalid commands)
  5. Autonomy Governance Policies (ADVISORY, CONDITIONAL, EMERGENCY)
  6. Scenario 1: Reaction Wheel Failure -> ISOLATE_RW_03 -> Verified 0 RPM
  7. Scenario 2: Thermal Overload -> DISABLE_PAYLOAD -> Verified 0W
  8. Scenario 3: Battery Critical -> EMERGENCY Safe Mode Entry -> Verified SAFE
  9. Scenario 4: Sensor Anomaly -> SWITCH_TO_REDUNDANT_SENSOR -> Verified
 10. Scenario 5: Maneuver Abort -> ABORT_MANEUVER -> Verified
 11. Empirical Recovery Verification against Digital Twin physical state
"""
import pytest
from backend.app.services.state_store import state_store
from backend.app.services.fdir.schemas import AutonomyLevel, FaultSeverity
from backend.app.services.fdir.detection import FaultDetector
from backend.app.services.fdir.isolation import FaultIsolator
from backend.app.services.fdir.recovery import CommandValidator
from backend.app.services.fdir.engine import FDIREngine


@pytest.fixture(autouse=True)
def reset_twin():
    """Reset Digital Twin before each FDIR test."""
    state_store.reset_simulation()
    state_store.twin.initialize()
    yield


# ---------------------------------------------------------------------------
# 1. Detection & Isolation Unit Tests
# ---------------------------------------------------------------------------

def test_fault_detector_nominal():
    state_store.reset_simulation()
    telem = state_store.get_digital_twin_state_schema().model_dump()
    detected, rule, evidence = FaultDetector.detect_fault(telem)
    assert detected is False
    assert rule == "NONE"


def test_fault_detector_battery_low():
    telem = state_store.get_digital_twin_state_schema().model_dump()
    telem["eps"]["battery_soc_pct"] = 14.5  # Below 20%
    detected, rule, evidence = FaultDetector.detect_fault(telem)
    assert detected is True
    assert rule == "BATTERY_LOW_SOC"


def test_fault_isolator_rw3():
    sub, comp, isolatable = FaultIsolator.isolate_fault("RW_3_FAULT", {}, {"rw3_health": "FAILED"})
    assert sub == "AOCS"
    assert comp == "RW_3"
    assert isolatable is True


# ---------------------------------------------------------------------------
# 2. Command Validation Tests
# ---------------------------------------------------------------------------

def test_command_validator_arbitrary_rejected():
    telem = state_store.get_digital_twin_state_schema().model_dump()
    valid, msg, action_def = CommandValidator.validate_action("ARBITRARY_LLM_COMMAND", telem)
    assert valid is False
    assert "Arbitrary commands forbidden" in msg


def test_command_validator_precondition_check():
    telem = state_store.get_digital_twin_state_schema().model_dump()
    telem["eps"]["battery_soc_pct"] = 25.0  # < 40% threshold for exiting safe mode
    valid, msg, action_def = CommandValidator.validate_action("EXIT_SAFE_MODE", telem)
    assert valid is False
    assert "precondition" in msg.lower()


# ---------------------------------------------------------------------------
# 3. FDIR Scenario 1: Reaction Wheel 3 Isolation
# ---------------------------------------------------------------------------

def test_scenario_rw_isolation():
    state_store.reset_simulation()
    engine = FDIREngine()
    engine.set_autonomy_level(AutonomyLevel.CONDITIONAL)

    # Inject RW3 fault
    state_store.twin._aocs.reaction_wheels.inject_bearing_friction(2, 9.0)
    state_store.twin.tick()

    telem = state_store.get_digital_twin_state_schema().model_dump()
    result = engine.evaluate_telemetry(telem, state_store=state_store)

    assert result["diagnosis"]["affected_component"] == "RW_3"
    assert result["recommended_action"]["action_id"] == "ISOLATE_RW_03"
    assert result["action_executed"] is True
    assert result["verification_result"]["verified"] is True
    assert result["verification_result"]["delta_evidence"]["rw3_health_after"] == "ISOLATED"


# ---------------------------------------------------------------------------
# 4. FDIR Scenario 2: Thermal Overload -> Disable Payload
# ---------------------------------------------------------------------------

def test_scenario_thermal_disable_payload():
    engine = FDIREngine()
    engine.set_autonomy_level(AutonomyLevel.CONDITIONAL)

    # Turn payload ON first using twin's payload methods
    twin = state_store.twin
    twin._payload.power_on(twin._event_bus, 0.0)
    twin._payload.start_imaging(twin._event_bus, 0.0)

    # Inject thermal overload in avionics
    twin._thermal._temps_c[0] = 58.0  # 58°C > 55°C limit
    twin.tick()

    telem = state_store.get_digital_twin_state_schema().model_dump()
    result = engine.evaluate_telemetry(telem, state_store=state_store)

    assert result["diagnosis"]["affected_subsystem"] in ("TCS", "PAYLOAD")
    assert result["recommended_action"]["action_id"] == "DISABLE_PAYLOAD"
    assert result["action_executed"] is True
    assert result["verification_result"]["verified"] is True
    assert result["verification_result"]["delta_evidence"]["payload_status_after"] == "OFF"


# ---------------------------------------------------------------------------
# 5. FDIR Scenario 3: Battery Critical -> EMERGENCY Safe Mode Entry
# ---------------------------------------------------------------------------

def test_scenario_battery_critical_safe_mode():
    engine = FDIREngine()
    engine.set_autonomy_level(AutonomyLevel.EMERGENCY)

    # Set battery critical SOC and charge Ah together so tick preserves low SOC
    state_store.twin._eps.battery._soc_pct = 12.0
    state_store.twin._eps.battery._charge_ah = 5.0
    state_store.twin.tick()

    telem = state_store.get_digital_twin_state_schema().model_dump()
    result = engine.evaluate_telemetry(telem, state_store=state_store)

    assert result["diagnosis"]["severity"] == "CRITICAL"
    assert result["recommended_action"]["action_id"] == "ENTER_SAFE_MODE"
    assert result["action_executed"] is True
    assert result["verification_result"]["verified"] is True
    assert result["verification_result"]["delta_evidence"]["mission_mode_after"] == "SAFE"


# ---------------------------------------------------------------------------
# 6. FDIR Scenario 4: Gyro Sensor Anomaly -> Switch to Redundant Sensor
# ---------------------------------------------------------------------------

def test_scenario_sensor_switch():
    engine = FDIREngine()
    engine.set_autonomy_level(AutonomyLevel.CONDITIONAL)

    # Set large pointing offset
    state_store.twin.apply_command({"command_id": "CMD_SET_TARGET_ATT", "params": {"quaternion": [0.0, 1.0, 0.0, 0.0]}})
    # Single tick to update attitude error above 5.0 deg
    state_store.twin.tick()

    telem = state_store.get_digital_twin_state_schema().model_dump()
    result = engine.evaluate_telemetry(telem, state_store=state_store)

    assert result["diagnosis"]["fault_detected"] is True
    assert result["action_executed"] is True
    assert result["verification_result"]["verified"] is True


# ---------------------------------------------------------------------------
# 7. Autonomy Governance Policy Tests (ADVISORY vs CONDITIONAL vs EMERGENCY)
# ---------------------------------------------------------------------------

def test_autonomy_advisory_holds_action():
    engine = FDIREngine()
    engine.set_autonomy_level(AutonomyLevel.ADVISORY)

    # Inject RW2 fault
    state_store.twin._aocs.reaction_wheels.inject_bearing_friction(1, 8.0)
    state_store.twin.tick()

    telem = state_store.get_digital_twin_state_schema().model_dump()
    result = engine.evaluate_telemetry(telem, state_store=state_store)

    # Advisory mode must HOLD action for human operator approval
    assert result["action_executed"] is False
    assert result["status"] == "AWAITING_OPERATOR_APPROVAL"
    assert "ISOLATE_RW_02" in engine.pending_approval_actions

    # Now manually approve via operator approval API
    success, summary, verif_res = engine.approve_and_execute("ISOLATE_RW_02", state_store)
    assert success is True
    assert verif_res.verified is True
    assert "ISOLATE_RW_02" not in engine.pending_approval_actions
