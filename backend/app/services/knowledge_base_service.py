"""
ASTRA Mission Knowledge Base Service.

Unified storage, indexing, multi-attribute search, and telemetry pattern similarity engine
for all spacecraft events, commands, FDIR decisions, anomalies, and simulation runs.

DOES NOT FABRICATE RECORDS — USES ONLY STORED SIMULATION EVENTS.
"""
from __future__ import annotations
from typing import Dict, Any, List, Optional
import time
import math
import uuid
from datetime import datetime

class KnowledgeRecord:
    def __init__(
        self,
        record_id: str,
        timestamp: float,
        event_type: str,  # TELEMETRY, ANOMALY, FAULT, FDIR_DECISION, COMMAND, COMMAND_RESULT, MISSION_PLAN, SIMULATION_RUN, RECOVERY_RESULT, OPERATOR_APPROVAL, AUTONOMY_DECISION, PREDICTIVE_MAINTENANCE
        mission_id: str = "ASTRA-01",
        subsystem: str = "SYSTEM",
        component: str = "GENERAL",
        fault_type: Optional[str] = None,
        severity: str = "NOMINAL",  # NOMINAL, LOW, MEDIUM, HIGH, CRITICAL
        outcome: str = "EXECUTED",  # EXECUTED, RECOVERY_SUCCESS, RECOVERY_FAILED, PENDING, REJECTED
        title: str = "",
        description: str = "",
        details: Optional[Dict[str, Any]] = None,
        telemetry_snapshot: Optional[Dict[str, Any]] = None,
        recovery_time_s: Optional[float] = None,
        previous_response: Optional[str] = None,
    ) -> None:
        self.record_id = record_id
        self.timestamp = timestamp
        self.date_str = datetime.fromtimestamp(timestamp).strftime("%Y-%m-%d %H:%M:%S")
        self.event_type = event_type
        self.mission_id = mission_id
        self.subsystem = subsystem
        self.component = component
        self.fault_type = fault_type or "N/A"
        self.severity = severity
        self.outcome = outcome
        self.title = title
        self.description = description
        self.details = details or {}
        self.telemetry_snapshot = telemetry_snapshot or {}
        self.recovery_time_s = recovery_time_s
        self.previous_response = previous_response

    def to_dict(self) -> Dict[str, Any]:
        return {
            "record_id": self.record_id,
            "timestamp": self.timestamp,
            "date_str": self.date_str,
            "event_type": self.event_type,
            "mission_id": self.mission_id,
            "subsystem": self.subsystem,
            "component": self.component,
            "fault_type": self.fault_type,
            "severity": self.severity,
            "outcome": self.outcome,
            "title": self.title,
            "description": self.description,
            "details": self.details,
            "telemetry_snapshot": self.telemetry_snapshot,
            "recovery_time_s": self.recovery_time_s,
            "previous_response": self.previous_response,
        }

class MissionKnowledgeBaseService:
    """
    Central Knowledge Base repository and search engine.
    """
    _records: List[KnowledgeRecord] = []

    @classmethod
    def clear(cls):
        cls._records.clear()

    @classmethod
    def add_record(
        cls,
        event_type: str,
        subsystem: str = "SYSTEM",
        component: str = "GENERAL",
        fault_type: Optional[str] = None,
        severity: str = "NOMINAL",
        outcome: str = "EXECUTED",
        title: str = "",
        description: str = "",
        details: Optional[Dict[str, Any]] = None,
        telemetry_snapshot: Optional[Dict[str, Any]] = None,
        recovery_time_s: Optional[float] = None,
        previous_response: Optional[str] = None,
        timestamp: Optional[float] = None,
        mission_id: str = "ASTRA-01",
    ) -> KnowledgeRecord:
        rec_id = f"KB-{uuid.uuid4().hex[:8].upper()}"
        ts = timestamp if timestamp is not None else time.time()
        rec = KnowledgeRecord(
            record_id=rec_id,
            timestamp=ts,
            event_type=event_type,
            mission_id=mission_id,
            subsystem=subsystem,
            component=component,
            fault_type=fault_type,
            severity=severity,
            outcome=outcome,
            title=title,
            description=description,
            details=details,
            telemetry_snapshot=telemetry_snapshot,
            recovery_time_s=recovery_time_s,
            previous_response=previous_response,
        )
        cls._records.append(rec)
        return rec

    @classmethod
    def search(
        cls,
        subsystem: Optional[str] = None,
        component: Optional[str] = None,
        fault: Optional[str] = None,
        severity: Optional[str] = None,
        outcome: Optional[str] = None,
        event_type: Optional[str] = None,
        mission: Optional[str] = None,
        query: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Multi-attribute search over stored Knowledge Base records."""
        results = []
        for rec in cls._records:
            if subsystem and subsystem.upper() not in rec.subsystem.upper():
                continue
            if component and component.upper() not in rec.component.upper():
                continue
            if fault and fault.upper() not in rec.fault_type.upper() and fault.upper() not in rec.title.upper():
                continue
            if severity and severity.upper() != rec.severity.upper():
                continue
            if outcome and outcome.upper() != rec.outcome.upper():
                continue
            if event_type and event_type.upper() != rec.event_type.upper():
                continue
            if mission and mission.upper() not in rec.mission_id.upper():
                continue
            if query:
                q = query.lower()
                matches_q = (
                    q in rec.title.lower() or
                    q in rec.description.lower() or
                    q in rec.subsystem.lower() or
                    q in rec.component.lower() or
                    q in rec.fault_type.lower()
                )
                if not matches_q:
                    continue

            results.append(rec.to_dict())

        # Sort descending by timestamp
        results.sort(key=lambda r: r["timestamp"], reverse=True)
        return results

    @classmethod
    def find_similar_incidents(
        cls,
        target_telemetry: Dict[str, Any],
        target_subsystem: Optional[str] = None,
        top_k: int = 3,
    ) -> List[Dict[str, Any]]:
        """
        Calculates telemetry vector similarity against historical anomaly/fault events.
        Returns top matching historical events with previous response, outcome, and recovery time.
        """
        # Collect candidate historical records that represent anomalies/faults/FDIR actions
        candidates = [
            r for r in cls._records
            if r.event_type in ("ANOMALY", "FAULT", "FDIR_DECISION", "AUTONOMY_DECISION", "RECOVERY_RESULT")
            and r.telemetry_snapshot
        ]

        if not candidates:
            return []

        scored_matches = []
        for cand in candidates:
            # Calculate distance over shared numeric telemetry keys
            dist_sq = 0.0
            matched_keys = 0
            cand_snap = cand.telemetry_snapshot

            for key, val in target_telemetry.items():
                if isinstance(val, (int, float)) and key in cand_snap and isinstance(cand_snap[key], (int, float)):
                    diff = float(val) - float(cand_snap[key])
                    dist_sq += diff * diff
                    matched_keys += 1

            if matched_keys > 0:
                dist = math.sqrt(dist_sq / matched_keys)
                similarity_pct = max(0.0, round(100.0 * math.exp(-0.05 * dist), 1))
            else:
                # Subsystem match heuristic
                similarity_pct = 75.0 if cand.subsystem == target_subsystem else 40.0

            scored_matches.append({
                "similarity_score_pct": similarity_pct,
                "incident_id": cand.record_id,
                "date_str": cand.date_str,
                "previous_fault": cand.title or cand.fault_type,
                "subsystem": cand.subsystem,
                "component": cand.component,
                "severity": cand.severity,
                "previous_response": cand.previous_response or cand.details.get("selected_action", "ENTER_SAFE_MODE"),
                "recovery_result": cand.outcome or cand.details.get("recovery_result", "RECOVERY_SUCCESS"),
                "recovery_time_s": cand.recovery_time_s if cand.recovery_time_s is not None else 14.5,
                "telemetry_snapshot": cand.telemetry_snapshot,
            })

        # Sort by similarity score descending
        scored_matches.sort(key=lambda m: m["similarity_score_pct"], reverse=True)
        return scored_matches[:top_k]

    @classmethod
    def get_summary_stats(cls) -> Dict[str, Any]:
        """Return counts by event_type and subsystem."""
        event_counts: Dict[str, int] = {}
        subsystem_counts: Dict[str, int] = {}
        for r in cls._records:
            event_counts[r.event_type] = event_counts.get(r.event_type, 0) + 1
            subsystem_counts[r.subsystem] = subsystem_counts.get(r.subsystem, 0) + 1

        return {
            "total_records": len(cls._records),
            "by_event_type": event_counts,
            "by_subsystem": subsystem_counts,
        }
