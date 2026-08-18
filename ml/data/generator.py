"""
Ground-truth synthetic telemetry generator built on the ASTRA-01 Digital Twin.

All telemetry features are generated from physically meaningful Digital Twin
subsystem simulations (not arbitrary random columns).

Fault classes generated (11 categories):
  1. NORMAL
  2. POWER_FAULT
  3. THERMAL_FAULT
  4. REACTION_WHEEL_FAULT
  5. GYRO_FAULT
  6. COMMUNICATION_FAULT
  7. PROPULSION_FAULT
  8. PAYLOAD_FAULT
  9. SENSOR_BIAS
 10. SENSOR_DRIFT
 11. GRADUAL_DEGRADATION

RESEARCH PROTOTYPE / SIMULATION SYSTEM — NOT FLIGHT CERTIFIED.
"""
from __future__ import annotations

import math
from typing import List, Dict, Any, Tuple
import pandas as pd

from simulation.spacecraft.astra01 import ASTRA01DigitalTwin
from simulation.telemetry.packet import TelemetryPacket


FAULT_CATEGORIES = [
    "NORMAL",
    "POWER_FAULT",
    "THERMAL_FAULT",
    "REACTION_WHEEL_FAULT",
    "GYRO_FAULT",
    "COMMUNICATION_FAULT",
    "PROPULSION_FAULT",
    "PAYLOAD_FAULT",
    "SENSOR_BIAS",
    "SENSOR_DRIFT",
    "GRADUAL_DEGRADATION",
]


class DigitalTwinDatasetGenerator:
    """
    Generates time-series telemetry data with ground-truth fault labels
    using the ASTRA-01 Digital Twin engine.
    """

    def __init__(self, tick_dt_s: float = 1.0) -> None:
        self.tick_dt_s = tick_dt_s

    def generate_scenario(
        self,
        fault_type: str,
        duration_steps: int = 200,
        start_step: int = 0
    ) -> List[Dict[str, Any]]:
        """
        Generate a single telemetry sequence for a given fault condition.

        Args:
            fault_type: One of FAULT_CATEGORIES.
            duration_steps: Number of steps to simulate.
            start_step: Global step counter offset.

        Returns:
            List of telemetry dictionaries with ground_truth_label field.
        """
        twin = ASTRA01DigitalTwin(tick_dt_s=self.tick_dt_s)
        twin.initialize()

        records: List[Dict[str, Any]] = []

        # Fault onset parameters
        fault_onset = duration_steps // 3  # Fault starts 1/3 into sequence

        for step in range(duration_steps):
            global_step = start_step + step

            # Inject fault at onset
            is_fault_active = (step >= fault_onset) and (fault_type != "NORMAL")
            current_label = fault_type if is_fault_active else "NORMAL"

            if is_fault_active:
                self._apply_fault_injection(twin, fault_type, step - fault_onset)

            # Advance twin physics by one tick
            twin.tick()

            # Build telemetry packet
            packet = TelemetryPacket.from_digital_twin_state(twin.state)
            record = packet.model_dump()

            # Add sensor bias / drift if specified
            if is_fault_active:
                self._apply_sensor_fault_effects(record, fault_type, step - fault_onset)

            # Add metadata and ground truth labels
            record["step"] = global_step
            record["ground_truth_label"] = current_label
            record["is_anomaly_ground_truth"] = (current_label != "NORMAL")

            records.append(record)

        return records

    def generate_full_dataset(
        self, steps_per_class: int = 150
    ) -> pd.DataFrame:
        """
        Generate a comprehensive multi-orbit dataset containing all 11 fault classes.

        Returns:
            Pandas DataFrame of time-ordered telemetry data with ground-truth labels.
        """
        all_records: List[Dict[str, Any]] = []
        current_step = 0

        for fault_type in FAULT_CATEGORIES:
            scenario_records = self.generate_scenario(
                fault_type=fault_type,
                duration_steps=steps_per_class,
                start_step=current_step
            )
            all_records.extend(scenario_records)
            current_step += len(scenario_records)

        df = pd.DataFrame(all_records)
        return df

    # -----------------------------------------------------------------------
    # Fault Injection Physics
    # -----------------------------------------------------------------------

    def _apply_fault_injection(
        self, twin: ASTRA01DigitalTwin, fault_type: str, elapsed_fault_steps: int
    ) -> None:
        """Inject physical perturbations into twin subsystem states."""
        if fault_type == "POWER_FAULT":
            # Solar panel partial deployment loss / sudden degradation
            twin._eps.solar.set_deployment(25.0)  # Drop to 25% deployment

        elif fault_type == "THERMAL_FAULT":
            # Elevated load & radiator thermal inefficiency
            twin._thermal._temps_c[0] += 0.2  # Heat up avionics
            twin._thermal._temps_c[3] += 0.4  # Heat up RW deck

        elif fault_type == "REACTION_WHEEL_FAULT":
            # Severe bearing friction on Reaction Wheel 3 (index 2)
            twin._aocs.reaction_wheels.inject_bearing_friction(2, 8.0)  # 8x friction

        elif fault_type == "GYRO_FAULT":
            # Apply large disturbance torque impulse disrupting angular velocity
            twin._aocs.apply_torque_impulse([0.08, -0.05, 0.06], self.tick_dt_s)

        elif fault_type == "COMMUNICATION_FAULT":
            # Transponder power drop / link failure
            twin._comm.power_transponder(False)

        elif fault_type == "PROPULSION_FAULT":
            # Monopropellant thruster leak (constant small fuel drain)
            twin._prop._fuel_kg = max(0.0, twin._prop._fuel_kg - 0.05)

        elif fault_type == "PAYLOAD_FAULT":
            # Payload state set to DEGRADED with buffer overload
            twin._payload.set_degraded()
            twin._payload._data_buffer_pct = min(100.0, twin._payload._data_buffer_pct + 1.5)

        elif fault_type == "GRADUAL_DEGRADATION":
            # Exponential bearing friction growth over time
            friction_mult = 1.0 + 0.1 * math.exp(elapsed_fault_steps * 0.05)
            twin._aocs.reaction_wheels.inject_bearing_friction(1, friction_mult)

    def _apply_sensor_fault_effects(
        self, record: Dict[str, Any], fault_type: str, elapsed_fault_steps: int
    ) -> None:
        """Apply sensor-level anomalies (bias / drift) to serialised record."""
        if fault_type == "SENSOR_BIAS":
            # Constant +5.5°C step offset on electronics_temperature sensor
            record["electronics_temperature"] += 5.5
            record["battery_voltage"] -= 1.8

        elif fault_type == "SENSOR_DRIFT":
            # Linear ramp drift: +0.08°C per step
            record["electronics_temperature"] += 0.08 * elapsed_fault_steps
            record["rw_deck_temperature"] += 0.10 * elapsed_fault_steps
