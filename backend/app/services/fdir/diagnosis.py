"""
FDIR Fault Diagnosis (D) Module.

Synthesizes detection rules, isolated hardware components, and numerical evidence
to produce a complete FDIRDiagnosis object with root cause analysis.
"""
from __future__ import annotations

from typing import Dict, Any, Optional
from backend.app.services.fdir.schemas import FDIRDiagnosis, FaultSeverity
from backend.app.services.fdir.detection import FaultDetector
from backend.app.services.fdir.isolation import FaultIsolator


class FaultDiagnoser:
    """Diagnoses root cause, severity, confidence, and recoverability."""

    @staticmethod
    def diagnose(
        telemetry: Dict[str, Any],
        ml_anomaly: Optional[Dict[str, Any]] = None
    ) -> FDIRDiagnosis:
        """
        Execute Fault Detection, Isolation, and Diagnosis pipeline.
        """
        timestamp = float(telemetry.get("timestamp_numeric", telemetry.get("sim_time_s", 0.0)))

        # 1. Detection (F)
        detected, rule, evidence = FaultDetector.detect_fault(telemetry, ml_anomaly)

        if not detected:
            return FDIRDiagnosis(
                fault_detected=False,
                affected_subsystem="NOMINAL",
                affected_component="NONE",
                probable_cause="Spacecraft systems operating within nominal parameters",
                severity=FaultSeverity.LOW,
                confidence=1.0,
                isolatable=True,
                recoverable=True,
                evidence={},
                timestamp=timestamp,
            )

        # 2. Isolation (I)
        subsystem, component, isolatable = FaultIsolator.isolate_fault(rule, telemetry, evidence)

        # 3. Root Cause Analysis & Severity Assessment (D)
        severity = FaultSeverity.MEDIUM
        confidence = 0.95
        recoverable = True
        probable_cause = f"Detected anomaly matching rule: {rule}"

        if rule == "BATTERY_LOW_SOC":
            severity = FaultSeverity.CRITICAL
            probable_cause = "Battery state-of-charge below 20% safety threshold during eclipse/high-load"
        elif rule == "BATTERY_UNDERVOLTAGE":
            severity = FaultSeverity.CRITICAL
            probable_cause = "Main bus undervoltage below 21V — cell protection circuit threshold"
        elif rule == "THERMAL_AVIONICS_OVERHEAT":
            severity = FaultSeverity.HIGH
            probable_cause = "Avionics bay temperature exceeded 55°C thermal limit"
        elif rule == "THERMAL_RW_DECK_OVERHEAT":
            severity = FaultSeverity.HIGH
            probable_cause = "Reaction Wheel deck friction heating elevated deck temperature above 55°C"
        elif "RW_" in rule and "_FAULT" in rule:
            severity = FaultSeverity.HIGH
            probable_cause = f"Mechanical bearing friction breakdown or electrical fault on {component}"
        elif rule == "ATTITUDE_ERROR_EXCEEDED":
            severity = FaultSeverity.MEDIUM
            probable_cause = "Pointing deviation exceeded 5.0° control limit during slewing/imaging"
        elif rule == "PROPULSION_FUEL_CRITICAL":
            severity = FaultSeverity.CRITICAL
            probable_cause = "Propellant mass remaining below 5% residual capacity"
            recoverable = False
        elif rule == "PAYLOAD_BUFFER_OVERFLOW":
            severity = FaultSeverity.MEDIUM
            probable_cause = "Solid state data recorder fill level exceeded 98% buffer capacity"
        elif rule == "ML_STATISTICAL_ANOMALY":
            severity = FaultSeverity.MEDIUM
            confidence = 0.85
            probable_cause = "Multi-variate statistical z-score deviation detected by ML pipeline"

        return FDIRDiagnosis(
            fault_detected=True,
            affected_subsystem=subsystem,
            affected_component=component,
            probable_cause=probable_cause,
            severity=severity,
            confidence=confidence,
            isolatable=isolatable,
            recoverable=recoverable,
            evidence=evidence,
            timestamp=timestamp,
        )
