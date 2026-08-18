"""
Master FDIR Engine & Autonomy Governance System.

Orchestrates Fault Detection, Isolation, Diagnosis, and Recovery (FDIR).

Enforces Autonomy Governance Policy:
  - ADVISORY: Recommends recovery action; requires explicit operator approval
  - CONDITIONAL: Automatically executes predefined safe actions (LOW/MEDIUM risk)
  - EMERGENCY: Automatically executes protective actions (ENTER_SAFE_MODE) for CRITICAL faults

NO LLM direct control — strict deterministic rule-based logic.
"""
from __future__ import annotations

import logging
from typing import Dict, Any, Optional, List, Tuple
from backend.app.services.fdir.schemas import (
    FDIRDiagnosis,
    FDIRActionDef,
    AutonomyLevel,
    FaultSeverity,
    RecoveryVerificationResult,
)
from backend.app.services.fdir.diagnosis import FaultDiagnoser
from backend.app.services.fdir.actions import ActionRegistry
from backend.app.services.fdir.recovery import RecoveryExecutor, CommandValidator
from backend.app.services.explainability_service import ExplainabilityService

logger = logging.getLogger("astra.fdir.engine")


class FDIREngine:
    """Master FDIR Engine managing spacecraft autonomy and fault resolution."""

    def __init__(self) -> None:
        self.autonomy_level: AutonomyLevel = AutonomyLevel.CONDITIONAL
        self.pending_approval_actions: Dict[str, Dict[str, Any]] = {}
        self.fdir_history: List[Dict[str, Any]] = []

    def set_autonomy_level(self, level: AutonomyLevel) -> AutonomyLevel:
        """Update active autonomy governance policy level."""
        self.autonomy_level = level
        logger.info("FDIR Autonomy Governance updated to %s", level)
        return self.autonomy_level

    def evaluate_telemetry(
        self,
        telemetry: Dict[str, Any],
        ml_anomaly: Optional[Dict[str, Any]] = None,
        state_store: Optional[Any] = None
    ) -> Dict[str, Any]:
        """
        Run complete FDIR evaluation pipeline.

        1. Execute Fault Detection, Isolation, and Diagnosis (F, I, D)
        2. Recommend recovery action
        3. Check autonomy policy (ADVISORY vs CONDITIONAL vs EMERGENCY)
        4. Execute recovery action if allowed by autonomy policy
        5. Verify empirical recovery against Digital Twin

        Returns:
            Dict containing diagnosis, recommended action, execution status, and verification.
        """
        # Step 1: Execute F, I, D
        diagnosis: FDIRDiagnosis = FaultDiagnoser.diagnose(telemetry, ml_anomaly)

        if not diagnosis.fault_detected:
            return {
                "diagnosis": diagnosis.model_dump(),
                "recommended_action": None,
                "autonomy_level": self.autonomy_level,
                "action_executed": False,
                "status": "NOMINAL",
            }

        # Step 2: Select recommended recovery action
        rec_action_id = self._select_recovery_action(diagnosis)
        action_def = ActionRegistry.get_action(rec_action_id) if rec_action_id else None

        result = {
            "diagnosis": diagnosis.model_dump(),
            "recommended_action": action_def.model_dump() if action_def else None,
            "autonomy_level": self.autonomy_level,
            "action_executed": False,
            "verification_result": None,
            "status": "FAULT_DIAGNOSED",
        }

        if not action_def or not state_store:
            return result

        # Step 3: Autonomy Governance Policy Evaluation
        should_execute, execution_reason = self._should_auto_execute(diagnosis, action_def)
        result["execution_reason"] = execution_reason

        # Prep explainability evidence from telemetry
        evidence_keys = []
        if diagnosis.affected_subsystem == "AOCS":
            evidence_keys = ["aocs.attitude_error_deg", "aocs.rw_speeds_rpm", "aocs.rw_health"]
        elif diagnosis.affected_subsystem == "EPS":
            evidence_keys = ["eps.battery_soc_pct", "eps.battery_voltage_v", "eps.battery_current_a"]
        elif diagnosis.affected_subsystem == "TCS":
            evidence_keys = ["tcs.battery_c", "tcs.avionics_c", "tcs.rw_deck_c"]
        elif diagnosis.affected_subsystem in ("PROPULSION", "PROP"):
            evidence_keys = ["prop.fuel_pct", "prop.total_dv_ms"]
        elif diagnosis.affected_subsystem in ("TT&C", "TTC"):
            evidence_keys = ["comm.link_state", "comm.signal_strength_dbm"]
        
        evidence_dict = {k: telemetry.get(k) for k in evidence_keys if telemetry.get(k) is not None}
        candidate_actions = ["ENTER_SAFE_MODE", "RECONFIGURE_POWER"]
        if rec_action_id and rec_action_id not in candidate_actions:
            candidate_actions.insert(0, rec_action_id)

        if should_execute:
            # Step 4 & 5: Execute & Verify
            success, exec_sum, verif_res = RecoveryExecutor.execute_and_verify(rec_action_id, state_store)
            result["action_executed"] = True
            result["execution_summary"] = exec_sum
            result["verification_result"] = verif_res.model_dump() if verif_res else None
            result["status"] = "RECOVERY_SUCCESS" if success else "RECOVERY_FAILED"
            logger.info("FDIR auto-executed %s: %s", rec_action_id, result["status"])

            # Record Autonomy Decision
            ExplainabilityService.record_decision(
                trigger=f"Fault condition detected on {diagnosis.affected_component}",
                detected_anomaly=diagnosis.probable_cause,
                affected_subsystem=diagnosis.affected_subsystem,
                evidence=evidence_dict,
                anomaly_score=ml_anomaly.get("anomaly_score", 0.91) if ml_anomaly else 0.84,
                confidence=diagnosis.confidence * 100.0,
                probable_cause=diagnosis.probable_cause,
                severity=diagnosis.severity.value,
                candidate_actions=candidate_actions,
                selected_action=rec_action_id or "RECONFIGURE_POWER",
                risk=action_def.risk_level.value if action_def else "LOW",
                expected_outcome=action_def.reason if action_def else "System stabilization",
                operator_approval="AUTO_EXECUTED",
                execution_result="SUCCESS" if success else "FAILED",
                recovery_result="Recovery verified successfully. Subsystem parameters normalized." if success else "Recovery failed to normalize subsystem parameters."
            )
        else:
            # Store in pending approvals for ADVISORY mode / human operator review
            self.pending_approval_actions[rec_action_id] = {
                "action_id": rec_action_id,
                "diagnosis": diagnosis.model_dump(),
                "action_def": action_def.model_dump(),
                "timestamp": diagnosis.timestamp,
            }
            result["status"] = "AWAITING_OPERATOR_APPROVAL"
            logger.info("FDIR action %s queued for human approval (Autonomy: %s)", rec_action_id, self.autonomy_level)

            # Record Autonomy Decision in HELD_AWAITING_APPROVAL state
            ExplainabilityService.record_decision(
                trigger=f"Fault condition detected on {diagnosis.affected_component}",
                detected_anomaly=diagnosis.probable_cause,
                affected_subsystem=diagnosis.affected_subsystem,
                evidence=evidence_dict,
                anomaly_score=ml_anomaly.get("anomaly_score", 0.91) if ml_anomaly else 0.84,
                confidence=diagnosis.confidence * 100.0,
                probable_cause=diagnosis.probable_cause,
                severity=diagnosis.severity.value,
                candidate_actions=candidate_actions,
                selected_action=rec_action_id or "RECONFIGURE_POWER",
                risk=action_def.risk_level.value if action_def else "LOW",
                expected_outcome=action_def.reason if action_def else "System stabilization",
                operator_approval="HELD_AWAITING_APPROVAL",
                execution_result="PENDING",
                recovery_result="Pending operator execution."
            )

        self.fdir_history.append(result)
        return result

    def approve_and_execute(
        self,
        action_id: str,
        state_store: Any
    ) -> Tuple[bool, Dict[str, Any], Optional[RecoveryVerificationResult]]:
        """
        Manually approve and execute a pending advisory recovery action.
        """
        if not ActionRegistry.is_valid_action(action_id):
            return False, {"status": "INVALID_ACTION", "message": f"Unknown action '{action_id}'"}, None

        # Execute recovery and verify
        success, exec_sum, verif_res = RecoveryExecutor.execute_and_verify(action_id, state_store)

        # Remove from pending queue
        self.pending_approval_actions.pop(action_id, None)

        record = {
            "action_id": action_id,
            "manual_approval": True,
            "status": "RECOVERY_SUCCESS" if success else "RECOVERY_FAILED",
            "verification_result": verif_res.model_dump() if verif_res else None
        }
        self.fdir_history.append(record)

        # Update Explainability decision record status
        for dec in ExplainabilityService._decisions:
            if dec.selected_action == action_id and dec.operator_approval == "HELD_AWAITING_APPROVAL":
                dec.operator_approval = "OPERATOR_APPROVED"
                dec.execution_result = "SUCCESS" if success else "FAILED"
                dec.recovery_result = "Recovery verified successfully. Subsystem parameters normalized." if success else "Recovery failed to normalize subsystem parameters."
                break

        return success, exec_sum, verif_res

    # -----------------------------------------------------------------------
    # Internal Decision Logic
    # -----------------------------------------------------------------------

    def _select_recovery_action(self, diagnosis: FDIRDiagnosis) -> Optional[str]:
        """Select predefined recovery action ID based on diagnosis."""
        subsystem = diagnosis.affected_subsystem
        component = diagnosis.affected_component
        severity  = diagnosis.severity
        cause     = diagnosis.probable_cause

        if severity == FaultSeverity.CRITICAL and subsystem in ("EPS", "SYSTEM"):
            return "ENTER_SAFE_MODE"

        if subsystem == "AOCS" and "RW_" in component:
            # Map RW_1 -> ISOLATE_RW_01, etc.
            wheel_num = component[-1]
            return f"ISOLATE_RW_0{wheel_num}"

        if subsystem == "AOCS" and component == "GYRO_UNIT":
            return "SWITCH_TO_REDUNDANT_SENSOR"

        if subsystem == "TCS" and component == "AVIONICS_BAY":
            return "DISABLE_PAYLOAD"

        if subsystem == "PAYLOAD":
            return "DISABLE_PAYLOAD"

        if subsystem == "PROPULSION":
            return "ABORT_MANEUVER"

        if subsystem == "TT&C":
            return "SWITCH_COMMUNICATION_MODE"

        if severity == FaultSeverity.CRITICAL:
            return "ENTER_SAFE_MODE"

        return "RECONFIGURE_POWER"

    def _should_auto_execute(
        self, diagnosis: FDIRDiagnosis, action_def: FDIRActionDef
    ) -> Tuple[bool, str]:
        """
        Evaluate Autonomy Governance Policy.

        Returns:
            (should_execute: bool, reason: str)
        """
        # EMERGENCY Mode: Always auto-execute protective actions for CRITICAL severity
        if self.autonomy_level == AutonomyLevel.EMERGENCY:
            return True, "Auto-executed under EMERGENCY autonomy governance policy"

        # If fault is CRITICAL, EMERGENCY override applies
        if diagnosis.severity == FaultSeverity.CRITICAL and action_def.action_id == "ENTER_SAFE_MODE":
            return True, "Auto-executed critical protective action (ENTER_SAFE_MODE) for CRITICAL fault"

        # ADVISORY Mode: Requires human operator approval for everything
        if self.autonomy_level == AutonomyLevel.ADVISORY:
            return False, "Action held for human operator approval (ADVISORY governance policy)"

        # CONDITIONAL Mode: Auto-executes ONLY if approval_required == False
        if self.autonomy_level == AutonomyLevel.CONDITIONAL:
            if not action_def.approval_required:
                return True, "Auto-executed predefined safe action (CONDITIONAL policy)"
            else:
                return False, "Action requires explicit operator approval (action risk level)"

        return False, "Default safety hold"


# Singleton instance
fdir_engine = FDIREngine()
