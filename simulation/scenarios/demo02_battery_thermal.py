"""DEMO 02 Scenario: Battery Thermal Escalation & Predictive Response."""
from __future__ import annotations
from typing import TYPE_CHECKING
from simulation.scenarios.base_scenario import BaseScenario
from simulation.state.digital_twin_state import MissionMode

if TYPE_CHECKING:
    from simulation.spacecraft.astra01 import ASTRA01DigitalTwin

class Demo02Scenario(BaseScenario):
    """
    DEMO 02 — Battery Thermal Escalation and Predictive Response.

    Timeline:
      0s  - 10s: Normal imaging mission pass (Mode = PAYLOAD, Battery Temp = 28°C)
      10s      : Battery thermal load starts rising gradually (+0.85°C/s)
      18s - 25s: Statistical & ML anomaly engines flag thermal trend; system predicts 56.5°C peak
      25s      : Response simulation evaluates 4 options; selects DISABLE_PAYLOAD
      26s+     : Payload disabled; thermal load drops and temperature flattens back < 32°C
    """

    def __init__(self, heat_start_delay_s: float = 10.0, heat_rate_deg_per_s: float = 2.0) -> None:
        self.heat_start_delay_s = heat_start_delay_s
        self.heat_rate_deg_per_s = heat_rate_deg_per_s
        self.payload_started = False
        self.heat_injected = False
        self.response_executed = False

    @property
    def name(self) -> str:
        return "DEMO 02 — Battery Thermal Escalation & Predictive Response"

    def inject(self, twin: "ASTRA01DigitalTwin", sim_time_s: float) -> None:
        # Step 1: Transition spacecraft to PAYLOAD mode and turn payload camera on at startup
        if not self.payload_started and sim_time_s >= 0.0:
            self.payload_started = True
            twin._mode = MissionMode.PAYLOAD
            twin.payload._power_state = "IMAGING"

        # Step 2: Inject gradual thermal load starting at heat_start_delay_s
        if not self.heat_injected and sim_time_s >= self.heat_start_delay_s:
            self.heat_injected = True
            twin.thermal.inject_heat(1, self.heat_rate_deg_per_s)

        if self.heat_injected and not self.response_executed:
            # Thermal stress sags battery OCV slightly under load
            if twin.eps.battery._soc_pct > 15.0:
                twin.eps.battery._soc_pct = max(10.0, twin.eps.battery._soc_pct - 0.02)

        # Step 3: Check if payload has been disabled after heat injection
        if self.heat_injected and twin.payload._power_state == "OFF":
            self.response_executed = True
            twin.thermal.clear_extra_heat(1)
            # Active thermal radiator cooling relief
            current_temp = twin.thermal._temps_c[1]
            if current_temp > 28.0:
                twin.thermal._temps_c[1] = max(28.0, current_temp - 2.0)
