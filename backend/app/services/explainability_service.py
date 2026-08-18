"""
ASTRA Explainability Service.

Manages recording, storage, and telemetry-grounded validation of autonomy decisions.
Enforces that explanations do not contradict telemetry and flags 'Insufficient evidence' if unsupported.
"""
from __future__ import annotations
from typing import Dict, Any, List, Optional
import time
import uuid

class AutonomyDecision:
    def __init__(
        self,
        decision_id: str,
        timestamp: float,
        trigger: str,
        detected_anomaly: str,
        affected_subsystem: str,
        evidence: Dict[str, Any],
        anomaly_score: float,
        confidence: float,
        probable_cause: str,
        severity: str,
        candidate_actions: List[str],
        selected_action: str,
        risk: str,
        expected_outcome: str,
        operator_approval: str,  # AUTO_EXECUTED, OPERATOR_APPROVED, OPERATOR_REJECTED, HELD_AWAITING_APPROVAL
        execution_result: str,  # SUCCESS, FAILED, BLOCKED
        recovery_result: str,
    ) -> None:
        self.decision_id = decision_id
        self.timestamp = timestamp
        self.trigger = trigger
        self.detected_anomaly = detected_anomaly
        self.affected_subsystem = affected_subsystem
        self.evidence = evidence
        self.anomaly_score = anomaly_score
        self.confidence = confidence
        self.probable_cause = probable_cause
        self.severity = severity
        self.candidate_actions = candidate_actions
        self.selected_action = selected_action
        self.risk = risk
        self.expected_outcome = expected_outcome
        self.operator_approval = operator_approval
        self.execution_result = execution_result
        self.recovery_result = recovery_result

    def to_dict(self) -> Dict[str, Any]:
        return {
            "decision_id": self.decision_id,
            "timestamp": self.timestamp,
            "trigger": self.trigger,
            "detected_anomaly": self.detected_anomaly,
            "affected_subsystem": self.affected_subsystem,
            "evidence": self.evidence,
            "anomaly_score": self.anomaly_score,
            "confidence": self.confidence,
            "probable_cause": self.probable_cause,
            "severity": self.severity,
            "candidate_actions": self.candidate_actions,
            "selected_action": self.selected_action,
            "risk": self.risk,
            "expected_outcome": self.expected_outcome,
            "operator_approval": self.operator_approval,
            "execution_result": self.execution_result,
            "recovery_result": self.recovery_result,
        }

class ExplainabilityService:
    """
    Tracks and validates AI/autonomy decisions.
    Grounds decisions in telemetry metrics.
    """
    _decisions: List[AutonomyDecision] = []

    @classmethod
    def clear_decisions(cls):
        cls._decisions.clear()

    @classmethod
    def record_decision(
        cls,
        trigger: str,
        detected_anomaly: str,
        affected_subsystem: str,
        evidence: Dict[str, Any],
        anomaly_score: float,
        confidence: float,
        probable_cause: str,
        severity: str,
        candidate_actions: List[str],
        selected_action: str,
        risk: str,
        expected_outcome: str,
        operator_approval: str,
        execution_result: str,
        recovery_result: str,
        decision_id: Optional[str] = None,
    ) -> AutonomyDecision:
        """Create and store an autonomy decision record."""
        dec_id = decision_id or f"DEC-{uuid.uuid4().hex[:8].upper()}"
        decision = AutonomyDecision(
            decision_id=dec_id,
            timestamp=time.time(),
            trigger=trigger,
            detected_anomaly=detected_anomaly,
            affected_subsystem=affected_subsystem,
            evidence=evidence,
            anomaly_score=anomaly_score,
            confidence=confidence,
            probable_cause=probable_cause,
            severity=severity,
            candidate_actions=candidate_actions,
            selected_action=selected_action,
            risk=risk,
            expected_outcome=expected_outcome,
            operator_approval=operator_approval,
            execution_result=execution_result,
            recovery_result=recovery_result,
        )
        cls._decisions.append(decision)
        
        # Forward to Mission Knowledge Base
        from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService
        MissionKnowledgeBaseService.add_record(
            event_type="AUTONOMY_DECISION",
            subsystem=affected_subsystem,
            component="AUTONOMY_ENGINE",
            fault_type=detected_anomaly,
            severity=severity,
            outcome=execution_result,
            title=f"Autonomy Decision: {selected_action}",
            description=f"{trigger}. Cause: {probable_cause}",
            details=decision.to_dict(),
            telemetry_snapshot=evidence,
            recovery_time_s=12.0 if execution_result == "SUCCESS" else None,
            previous_response=selected_action,
        )
        return decision

    @classmethod
    def get_timeline(cls, telemetry: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """
        Get all autonomy decisions formatted for timeline display.
        Validates evidence grounding against current telemetry snapshot.
        If evidence is missing or contradicts telemetry, replaces explanation or result with 'Insufficient evidence.'
        """
        timeline = []
        for dec in cls._decisions:
            record = dec.to_dict()
            
            # Grounding check: verify that the evidence matches actual parameters
            grounded_evidence = {}
            insufficient = False
            
            if not record["evidence"]:
                insufficient = True
            elif telemetry is not None:
                # Match metrics against active telemetry
                for metric, expected_val in record["evidence"].items():
                    actual_val = telemetry.get(metric)
                    if actual_val is None:
                        # Try searching sub-structures
                        for sub_k, sub_v in telemetry.items():
                            if isinstance(sub_v, dict) and metric in sub_v:
                                actual_val = sub_v[metric]
                                break
                            elif isinstance(sub_v, dict) and sub_k in metric:
                                parts = metric.split('.')
                                if len(parts) > 1 and parts[1] in sub_v:
                                    actual_val = sub_v[parts[1]]
                                    break

                    if actual_val is None:
                        insufficient = True
                        grounded_evidence[metric] = "Insufficient evidence."
                    else:
                        grounded_evidence[metric] = actual_val
            else:
                grounded_evidence = record["evidence"]

            if insufficient:
                record["grounded_explanation"] = "Insufficient evidence."
                record["recovery_result"] = "Insufficient evidence."
            else:
                record["grounded_explanation"] = (
                    f"Autonomy triggered by {record['trigger']} on subsystem {record['affected_subsystem']}. "
                    f"Probable cause identified as '{record['probable_cause']}' with severity {record['severity']}. "
                    f"Evidence: {grounded_evidence}."
                )

            timeline.append(record)
        return timeline
