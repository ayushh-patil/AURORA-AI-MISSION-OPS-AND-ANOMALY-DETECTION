"""
Earth Observation Payload subsystem for ASTRA-01.

State machine: OFF → STANDBY → IMAGING → OFF
              OFF → STANDBY → DEGRADED (if thermal/power anomaly)
              IMAGING → OFF (when buffer full or commanded off)

Power consumption varies with state.
Data buffer fills during IMAGING based on imaging rate.
"""
from __future__ import annotations

from simulation.state.digital_twin_state import PayloadState
from simulation.events.event_bus import EventBus, EventType

# Payload specs
IMAGING_RATE_PCT_PER_S = 0.05  # Buffer fill rate during imaging [% per second]
MAX_BUFFER_PCT         = 100.0
BUFFER_FULL_THRESHOLD  = 95.0  # Post event when buffer nearly full

# Power draws by state [W]
POWER_BY_STATE = {
    "OFF":      0.0,
    "STANDBY":  8.0,
    "IMAGING":  45.0,
    "DEGRADED": 15.0,
}


class PayloadSubsystem:
    """
    Earth Observation Camera / SAR payload subsystem.
    """

    def __init__(self) -> None:
        self._power_state: str      = "OFF"
        self._data_buffer_pct: float = 0.0
        self._imaging_duration_s: float = 0.0
        self._downlink_active: bool = False
        self._buffer_full_event_posted: bool = False

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._power_state = "OFF"
        self._data_buffer_pct = 0.0
        self._imaging_duration_s = 0.0
        self._downlink_active = False
        self._buffer_full_event_posted = False

    def update(
        self,
        dt_s: float,
        event_bus: EventBus,
        sim_time_s: float,
    ) -> PayloadState:
        """
        Advance payload state by dt_s seconds.

        Fills data buffer during IMAGING mode.
        Auto-stops imaging when buffer is full.

        Returns:
            Current PayloadState snapshot.
        """
        if self._power_state == "IMAGING":
            self._imaging_duration_s += dt_s
            # Fill buffer
            self._data_buffer_pct = min(
                MAX_BUFFER_PCT,
                self._data_buffer_pct + IMAGING_RATE_PCT_PER_S * dt_s
            )
            # Post event when buffer nearly full
            if (self._data_buffer_pct >= BUFFER_FULL_THRESHOLD
                    and not self._buffer_full_event_posted):
                event_bus.post(EventType.BUFFER_FULL, "PAYLOAD", sim_time_s,
                               f"Data buffer at {self._data_buffer_pct:.1f}%")
                self._buffer_full_event_posted = True

            # Auto-stop when buffer full
            if self._data_buffer_pct >= MAX_BUFFER_PCT:
                self.power_off(event_bus, sim_time_s)

        elif self._power_state == "OFF":
            self._buffer_full_event_posted = False

        # Downlink drains buffer
        if self._downlink_active and self._data_buffer_pct > 0:
            self._data_buffer_pct = max(0.0, self._data_buffer_pct - 0.2 * dt_s)

        return self.snapshot()

    def power_on(self, event_bus: EventBus, sim_time_s: float) -> None:
        """Command payload to STANDBY."""
        if self._power_state == "OFF":
            self._power_state = "STANDBY"
            event_bus.post(EventType.PAYLOAD_ON, "PAYLOAD", sim_time_s,
                           "Payload powered to STANDBY")

    def start_imaging(self, event_bus: EventBus, sim_time_s: float) -> None:
        """Command payload to IMAGING (must be in STANDBY)."""
        if self._power_state == "STANDBY":
            self._power_state = "IMAGING"
            self._buffer_full_event_posted = False
            event_bus.post(EventType.PAYLOAD_ON, "PAYLOAD", sim_time_s, "Imaging started")

    def power_off(self, event_bus: EventBus, sim_time_s: float) -> None:
        """Command payload to OFF."""
        if self._power_state != "OFF":
            event_bus.post(EventType.PAYLOAD_OFF, "PAYLOAD", sim_time_s,
                           f"Payload powered off from {self._power_state}")
            self._power_state = "OFF"
            self._downlink_active = False

    def set_degraded(self) -> None:
        """Mark payload as DEGRADED (fault injection)."""
        if self._power_state != "OFF":
            self._power_state = "DEGRADED"

    def snapshot(self) -> PayloadState:
        return PayloadState(
            power_state=self._power_state,
            data_buffer_pct=round(self._data_buffer_pct, 2),
            imaging_active=(self._power_state == "IMAGING"),
            imaging_duration_s=round(self._imaging_duration_s, 1),
            downlink_active=self._downlink_active,
            power_draw_w=POWER_BY_STATE.get(self._power_state, 0.0),
        )

    @property
    def power_state(self) -> str:
        return self._power_state

    @property
    def power_draw_w(self) -> float:
        return POWER_BY_STATE.get(self._power_state, 0.0)
