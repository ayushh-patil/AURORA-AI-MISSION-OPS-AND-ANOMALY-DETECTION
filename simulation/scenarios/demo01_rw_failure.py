"""DEMO 01 Scenario: Reaction Wheel Failure & Autonomous Recovery."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario
from simulation.physics.attitude import QuaternionMath
from simulation.state.digital_twin_state import MissionMode

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class Demo01Scenario(BaseScenario):
    """
    DEMO 01 — Reaction Wheel Failure and Autonomous Recovery.

    Timeline:
      0s  - 15s: Normal imaging mission pass (Mode = PAYLOAD)
      15s      : RW-02 develops abnormal behavior (friction 8.0x, attitude error > 3.5°)
      15s - 30s: Anomaly flag raised; FDIR recommends ISOLATE_RW_02
      30s+     : RW-02 isolated (0 RPM); 3-wheel control authority restores attitude error < 0.5°
                 Status: RECOVERY VERIFIED & MISSION RESUMED
    """

    def __init__(self, fault_delay_s: float = 15.0) -> None:
        self.fault_delay_s = fault_delay_s
        self.fault_injected = False
        self.recovery_executed = False

    @property
    def name(self) -> str:
        return "DEMO 01 — Reaction Wheel Failure & Recovery"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        # Step 1: Ensure initial mode is PAYLOAD for optical imaging task
        if sim_time_s >= 0.0 and twin._mode.value == "NORMAL":
            twin._mode = MissionMode.PAYLOAD

        # Step 2: Inject RW-02 friction & attitude drift at fault_delay_s
        if not self.fault_injected and sim_time_s >= self.fault_delay_s:
            twin.aocs.reaction_wheels.set_friction_multiplier(1, 8.0)
            twin.aocs._omega_rads[1] = 0.05  # Perturb yaw angular velocity
            self.fault_injected = True

        # Step 3: Check if RW-02 has been isolated by operator / FDIR
        rw2_health = twin.aocs.reaction_wheels.health[1]
        if rw2_health == "ISOLATED":
            self.recovery_executed = True
            att_err = QuaternionMath.attitude_error_deg(twin.aocs._quaternion, twin.aocs._target_q)
            # Attitude control recovers via remaining 3 wheels
            if att_err < 0.8 and twin._mode.value in ("RECOVERY", "SAFE"):
                twin._mode = MissionMode.PAYLOAD
