"""
ASTRA Predictive Maintenance & RUL Estimation Service.

All estimates are explicitly labeled: SIMULATION-BASED RUL ESTIMATE.
Derived from physics-based Digital Twin degradation models and statistical trend extrapolation.
"""
from __future__ import annotations
from typing import Dict, Any, List
import math
import time

class PredictiveMaintenanceService:
    """
    Computes health scores, degradation trends, remaining useful life (RUL),
    confidence scores, and maintenance recommendations for spacecraft subsystems.
    """

    LABEL = "SIMULATION-BASED RUL ESTIMATE"

    @classmethod
    def evaluate_subsystems(cls, twin_instance: Any) -> Dict[str, Any]:
        """
        Evaluate live health metrics from ASTRA01DigitalTwin instance.
        """
        twin_state = twin_instance.state
        aocs = twin_state.aocs
        eps = twin_state.eps
        thermal = twin_state.thermal
        comm = twin_state.comm
        prop = twin_state.propulsion

        rw_speeds = aocs.reaction_wheel_speeds_rpm
        rw_health = aocs.reaction_wheel_health

        rw_components = {}
        for i in range(4):
            wheel_key = f"rw_{i+1:02d}"
            health_status = str(rw_health[i]).upper() if rw_health[i] is not None else "HEALTHY"
            speed = abs(rw_speeds[i]) if i < len(rw_speeds) else 0.0

            # Base health score calculation
            if health_status in ("ISOLATED", "FAILED", "FAULT", "CRITICAL"):
                health = 0.0
                trend = "ISOLATED_CRITICAL"
                rul_hrs = 0.0
                confidence = 99.0
                rec = "ISOLATED_SWAP_TO_SPARE"
            else:
                # High speed friction torque elevates degradation
                rw_assembly = getattr(twin_instance.aocs, 'reaction_wheels', None)
                friction_mult = rw_assembly._friction_multiplier[i] if rw_assembly and hasattr(rw_assembly, '_friction_multiplier') else 1.0
                speed_stress = min(1.0, speed / 5000.0)
                temp_stress = max(0.0, (thermal.rw_deck_c - 30.0) / 35.0)
                fric_stress = max(0.0, friction_mult - 1.0) * 12.0

                health = max(15.0, round(98.5 - speed_stress * 8.0 - temp_stress * 12.0 - fric_stress, 1))
                if health > 85.0:
                    trend = "STABLE"
                    rul_hrs = round(health * 120.0, 1)  # ~11,000 hrs nominal
                    confidence = 95.0
                    rec = "NOMINAL_MONITORING"
                elif health > 60.0:
                    trend = "GRADUAL_DEGRADATION"
                    rul_hrs = round(health * 75.0, 1)
                    confidence = 91.0
                    rec = "SCHEDULE_BEARING_LUBRICATION"
                else:
                    trend = "RAPID_DEGRADATION"
                    rul_hrs = round(health * 30.0, 1)
                    confidence = 88.0
                    rec = "DERATE_MAX_RPM"

            rw_components[wheel_key] = {
                "name": f"Reaction Wheel {i+1}",
                "health_score_pct": health,
                "degradation_trend": trend,
                "estimated_rul_hours": rul_hrs,
                "estimated_rul_orbits": round(rul_hrs * 60.0 / 95.0, 1),
                "confidence_pct": confidence,
                "maintenance_recommendation": rec,
                "telemetry": {
                    "speed_rpm": round(speed, 1),
                    "health_status": health_status,
                    "deck_temp_c": thermal.rw_deck_c,
                }
            }

        # Aggregate Reaction Wheel Subsystem Health
        avg_rw_health = round(sum(c["health_score_pct"] for c in rw_components.values()) / 4.0, 1)

        # -------------------------------------------------------------------
        # 2. BATTERY SUBSYSTEM
        # -------------------------------------------------------------------
        soc = eps.battery_soc_pct
        batt_temp = thermal.battery_c
        voltage = eps.battery_voltage_v

        # Internal resistance R_int estimation proxy
        r_int_mohm = round(25.0 + max(0.0, 45.0 - soc) * 0.3 + max(0.0, batt_temp - 25.0) * 0.8, 2)
        batt_health = max(10.0, round(99.0 - (r_int_mohm - 25.0) * 0.9 - max(0.0, batt_temp - 40.0) * 1.5, 1))

        if batt_health > 85.0:
            batt_trend = "STABLE"
            batt_rul_hrs = round(batt_health * 180.0, 1)
            batt_conf = 96.0
            batt_rec = "NOMINAL_MONITORING"
        elif batt_health > 60.0:
            batt_trend = "GRADUAL_DEGRADATION"
            batt_rul_hrs = round(batt_health * 100.0, 1)
            batt_conf = 92.0
            batt_rec = "LIMIT_PEAK_DISCHARGE_DEPTH"
        else:
            batt_trend = "CRITICAL_DEGRADATION"
            batt_rul_hrs = round(batt_health * 40.0, 1)
            batt_conf = 89.0
            batt_rec = "SHED_NON_ESSENTIAL_POWER_LOADS"

        battery_component = {
            "name": "Li-Ion Battery Bank (8-Cell)",
            "health_score_pct": batt_health,
            "degradation_trend": batt_trend,
            "estimated_rul_hours": batt_rul_hrs,
            "estimated_rul_orbits": round(batt_rul_hrs * 60.0 / 95.0, 1),
            "confidence_pct": batt_conf,
            "maintenance_recommendation": batt_rec,
            "telemetry": {
                "soc_pct": soc,
                "battery_voltage_v": voltage,
                "battery_temp_c": batt_temp,
                "internal_resistance_mohm": r_int_mohm,
            }
        }

        # -------------------------------------------------------------------
        # 3. GYROSCOPE SUBSYSTEM
        # -------------------------------------------------------------------
        gyro_readings = aocs.gyro_readings_rads
        gyro_drift_rads = round(sum(abs(g) for g in gyro_readings) / 3.0, 6)
        gyro_health = max(20.0, round(97.8 - (gyro_drift_rads * 1000.0) * 2.5, 1))

        if gyro_health > 85.0:
            gyro_trend = "STABLE"
            gyro_rul_hrs = round(gyro_health * 140.0, 1)
            gyro_conf = 94.0
            gyro_rec = "NOMINAL_MONITORING"
        elif gyro_health > 60.0:
            gyro_trend = "DRIFT_DEGRADATION"
            gyro_rul_hrs = round(gyro_health * 80.0, 1)
            gyro_conf = 90.0
            gyro_rec = "RECALIBRATE_GYRO_BIAS"
        else:
            gyro_trend = "HIGH_BIAS_NOISE"
            gyro_rul_hrs = round(gyro_health * 35.0, 1)
            gyro_conf = 87.0
            gyro_rec = "SWITCH_TO_REDUNDANT_SENSOR"

        gyro_component = {
            "name": "FOG Inertial Gyro Unit",
            "health_score_pct": gyro_health,
            "degradation_trend": gyro_trend,
            "estimated_rul_hours": gyro_rul_hrs,
            "estimated_rul_orbits": round(gyro_rul_hrs * 60.0 / 95.0, 1),
            "confidence_pct": gyro_conf,
            "maintenance_recommendation": gyro_rec,
            "telemetry": {
                "drift_rate_rads": gyro_drift_rads,
                "gyro_x": gyro_readings[0] if len(gyro_readings) > 0 else 0.0,
                "gyro_y": gyro_readings[1] if len(gyro_readings) > 1 else 0.0,
                "gyro_z": gyro_readings[2] if len(gyro_readings) > 2 else 0.0,
            }
        }

        # -------------------------------------------------------------------
        # 4. COMMUNICATION SUBSYSTEM
        # -------------------------------------------------------------------
        rssi = comm.signal_strength_dbm
        snr = comm.snr_db
        comm_health = max(25.0, round(98.0 - max(0.0, -110.0 - rssi) * 1.2 - max(0.0, 12.0 - snr) * 1.5, 1))

        if comm_health > 85.0:
            comm_trend = "STABLE"
            comm_rul_hrs = round(comm_health * 160.0, 1)
            comm_conf = 95.0
            comm_rec = "NOMINAL_MONITORING"
        elif comm_health > 60.0:
            comm_trend = "SIGNAL_DEGRADATION"
            comm_rul_hrs = round(comm_health * 90.0, 1)
            comm_conf = 91.0
            comm_rec = "INCREASE_TRANSPONDER_PA_POWER"
        else:
            comm_trend = "HIGH_NOISE_FLOOR"
            comm_rul_hrs = round(comm_health * 40.0, 1)
            comm_conf = 88.0
            comm_rec = "SWITCH_COMMUNICATION_MODE"

        comm_component = {
            "name": "S-Band RF Transponder & PA",
            "health_score_pct": comm_health,
            "degradation_trend": comm_trend,
            "estimated_rul_hours": comm_rul_hrs,
            "estimated_rul_orbits": round(comm_rul_hrs * 60.0 / 95.0, 1),
            "confidence_pct": comm_conf,
            "maintenance_recommendation": comm_rec,
            "telemetry": {
                "signal_strength_dbm": rssi,
                "snr_db": snr,
                "uplink_ber": comm.uplink_ber,
            }
        }

        return {
            "label": cls.LABEL,
            "timestamp": time.time(),
            "overall_spacecraft_health_pct": twin_state.overall_health_pct,
            "subsystems": {
                "reaction_wheels": {
                    "name": "Reaction Wheel Array (RW 1-4)",
                    "health_score_pct": avg_rw_health,
                    "components": rw_components,
                },
                "battery": battery_component,
                "gyroscope": gyro_component,
                "communication": comm_component,
            }
        }
