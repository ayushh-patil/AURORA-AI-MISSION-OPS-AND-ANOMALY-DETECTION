"""
Baseline Engineering Threshold Anomaly Detector.

Checks individual telemetry parameters against hard physics boundaries
and operational limits defined in ISRO spacecraft heritage specs.

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

from typing import Dict, Any, List, Optional
from ml.anomaly_detection.base import BaseAnomalyDetector, AnomalyDetectionResult


# Physical hardware operational boundaries
HARDWARE_LIMITS = {
    "battery_voltage":        (20.0, 31.0),    # V
    "battery_soc":            (15.0, 100.0),   # %
    "bus_voltage":            (22.0, 32.0),    # V
    "electronics_temperature":( -10.0, 55.0),  # °C
    "battery_temperature":    ( -15.0, 50.0),  # °C
    "payload_temperature":    ( -20.0, 60.0),  # °C
    "rw_deck_temperature":    ( -15.0, 55.0),  # °C
    "gyro_x":                 ( -1.0, 1.0),    # rad/s
    "gyro_y":                 ( -1.0, 1.0),    # rad/s
    "gyro_z":                 ( -1.0, 1.0),    # rad/s
    "attitude_error":         ( 0.0, 5.0),     # deg
    "rw1_speed":              (-6500.0, 6500.0), # RPM
    "rw2_speed":              (-6500.0, 6500.0), # RPM
    "rw3_speed":              (-6500.0, 6500.0), # RPM
    "rw4_speed":              (-6500.0, 6500.0), # RPM
    "signal_strength":        (-125.0, -50.0), # dBm
    "snr":                    ( 0.0, 45.0),    # dB
    "fuel_remaining":         ( 0.05, 12.5),   # kg
}


class ThresholdAnomalyDetector(BaseAnomalyDetector):
    """Checks telemetry parameters against hard upper/lower engineering thresholds."""

    def __init__(
        self, limits: Optional[Dict[str, tuple]] = None
    ) -> None:
        super().__init__(name="ThresholdAnomalyDetector")
        self.limits = limits or HARDWARE_LIMITS

    def fit(self, X: Any, y: Optional[Any] = None) -> ThresholdAnomalyDetector:
        """Threshold detector requires no training."""
        return self

    def detect(self, sample: Dict[str, Any]) -> AnomalyDetectionResult:
        affected = []
        evidence = {}
        violations = 0

        timestamp = float(sample.get("timestamp_numeric", sample.get("sim_time_s", 0.0)))

        for param, (low, high) in self.limits.items():
            if param in sample and sample[param] is not None:
                val = float(sample[param])
                if val < low or val > high:
                    violations += 1
                    affected.append(param)
                    delta = (low - val) if val < low else (val - high)
                    evidence[param] = {
                        "value": round(val, 3),
                        "limit_range": (low, high),
                        "violation_delta": round(delta, 3),
                    }

        is_anomaly = violations > 0
        score = min(1.0, violations / 3.0)  # Max out score at 3 violations
        confidence = 0.95 if is_anomaly else 1.0

        return AnomalyDetectionResult(
            timestamp=timestamp,
            anomaly_score=round(score, 4),
            is_anomaly=is_anomaly,
            confidence=confidence,
            affected_parameters=affected,
            evidence=evidence,
            detector_name=self.name,
        )

    def detect_batch(self, samples: List[Dict[str, Any]]) -> List[AnomalyDetectionResult]:
        return [self.detect(s) for s in samples]
