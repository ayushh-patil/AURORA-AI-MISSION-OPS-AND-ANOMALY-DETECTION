"""
FDIR Recovery (R) Execution & Command Validation Engine.

Handles:
  1. Command Validation (rejects arbitrary, invalid, or unauthorized commands)
  2. Precondition checking
  3. Execution via Digital Twin state store
  4. Post-execution empirical recovery verification

NO arbitrary commands allowed — strictly predefined validated action schemas.
"""
from __future__ import annotations

import logging
from typing import Dict, Any, Tuple, Optional

from backend.app.services.fdir.schemas import FDIRActionDef, RecoveryVerificationResult, RiskLevel
from backend.app.services.fdir.actions import ActionRegistry
from backend.app.services.fdir.verification import RecoveryVerifier

logger = logging.getLogger("astra.fdir.recovery")


class CommandValidator:
    """Validates commands before dispatching to spacecraft Digital Twin."""

    @staticmethod
    def validate_action(
        action_id: str,
        current_telemetry: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[FDIRActionDef]]:
        """
        Validate that action_id exists in predefined catalog and satisfies required conditions.

        Returns:
            (is_valid: bool, error_message: str, action_def: FDIRActionDef)
        """
        action_def = ActionRegistry.get_action(action_id)
        if not action_def:
            return False, f"Command Validation Error: Unknown action ID '{action_id}'. Arbitrary commands forbidden.", None

        # Check preconditions
        if "ISOLATE_RW_" in action_id:
            # Must have at least 3 healthy wheels to isolate a wheel in AOCS 4-wheel pyramid
            rw_health = [
                current_telemetry.get("rw1_health", "HEALTHY"),
                current_telemetry.get("rw2_health", "HEALTHY"),
                current_telemetry.get("rw3_health", "HEALTHY"),
                current_telemetry.get("rw4_health", "HEALTHY"),
            ]
            isolated_count = sum(1 for h in rw_health if h == "ISOLATED")
            if isolated_count >= 2:
                return False, f"Validation Error: Cannot isolate wheel. Already {isolated_count} wheels isolated.", action_def

        elif action_id == "EXIT_SAFE_MODE":
            soc = float(current_telemetry.get("battery_soc", 0.0))
            if soc < 40.0:
                return False, f"Validation Error: Cannot exit safe mode. Battery SoC ({soc:.1f}%) < 40.0% precondition.", action_def

        return True, "Command Validated", action_def


class RecoveryExecutor:
    """Executes FDIR recovery actions and verifies Digital Twin recovery."""

    @staticmethod
    def execute_and_verify(
        action_id: str,
        state_store: Any
    ) -> Tuple[bool, Dict[str, Any], Optional[RecoveryVerificationResult]]:
        """
        Validate, dispatch command to Digital Twin, advance twin, and verify recovery.

        Returns:
            (success: bool, execution_summary: dict, verification_result: RecoveryVerificationResult)
        """
        twin = state_store.twin

        # Capture telemetry snapshot before action
        telemetry_before = state_store.get_digital_twin_state_schema().model_dump()

        # 1. Command Validation
        valid, msg, action_def = CommandValidator.validate_action(action_id, telemetry_before)
        if not valid or not action_def:
            logger.warning("FDIR command validation failed for '%s': %s", action_id, msg)
            return False, {"status": "VALIDATION_FAILED", "message": msg}, None

        # 2. Dispatch command to Digital Twin
        cmd_result = state_store.dispatch_command_dict(action_def.command_payload)
        if not cmd_result.get("success", False):
            return False, {"status": "DISPATCH_FAILED", "message": cmd_result.get("message", "")}, None

        # 3. Advance Digital Twin by 5 ticks (5 seconds) to allow physical stabilization
        twin.advance_time(5.0)

        # 4. Capture telemetry snapshot after action
        telemetry_after = state_store.get_digital_twin_state_schema().model_dump()

        # 5. Empirical Recovery Verification
        verif_result = RecoveryVerifier.verify_recovery(
            action_def=action_def,
            telemetry_before=telemetry_before,
            telemetry_after=telemetry_after
        )

        exec_summary = {
            "status": "EXECUTED_AND_VERIFIED" if verif_result.verified else "RECOVERY_VERIFICATION_FAILED",
            "action_id": action_id,
            "dispatch_message": cmd_result.get("message", ""),
            "verification_verified": verif_result.verified,
        }

        return verif_result.verified, exec_summary, verif_result
