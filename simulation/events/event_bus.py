"""
In-process event bus for the ASTRA simulation engine.

Subsystems post events during each tick. The digital twin collects them
and exposes the list as part of DigitalTwinState.active_events.

Events are ephemeral — they represent what happened *this tick*.
Persistent event history is managed by the FastAPI backend/database layer.

Design: deliberately simple. No threads, no queues, no locking.
The simulation runs single-threaded; the backend reads state snapshots.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional


class EventType(str, Enum):
    """Well-known simulation event types."""
    # Orbital events
    ECLIPSE_ENTRY    = "ECLIPSE_ENTRY"
    ECLIPSE_EXIT     = "ECLIPSE_EXIT"
    GROUND_CONTACT   = "GROUND_CONTACT"
    GROUND_LOS       = "GROUND_LOS"        # Loss of Signal

    # Power events
    BATTERY_LOW      = "BATTERY_LOW"        # SOC < 30%
    BATTERY_CRITICAL = "BATTERY_CRITICAL"   # SOC < 15%
    BATTERY_FULL     = "BATTERY_FULL"       # SOC > 98%
    SOLAR_RESTORED   = "SOLAR_RESTORED"     # Eclipse → daylight
    POWER_SURPLUS    = "POWER_SURPLUS"

    # Thermal events
    THERMAL_WARNING  = "THERMAL_WARNING"    # Any node > 55°C
    THERMAL_CRITICAL = "THERMAL_CRITICAL"   # Any node > 65°C
    THERMAL_COLD     = "THERMAL_COLD"       # Any node < -20°C

    # AOCS events
    RW_DEGRADED      = "RW_DEGRADED"
    RW_FAILED        = "RW_FAILED"
    RW_ISOLATED      = "RW_ISOLATED"
    ATTITUDE_ERROR   = "ATTITUDE_ERROR"     # Error > 5°

    # Propulsion events
    THRUSTER_FIRED   = "THRUSTER_FIRED"
    FUEL_LOW         = "FUEL_LOW"           # < 20% remaining

    # Mission mode events
    MODE_CHANGE      = "MODE_CHANGE"
    SAFE_MODE_ENTRY  = "SAFE_MODE_ENTRY"

    # Comm events
    COMM_LINK_UP     = "COMM_LINK_UP"
    COMM_LINK_DOWN   = "COMM_LINK_DOWN"

    # Payload events
    PAYLOAD_ON       = "PAYLOAD_ON"
    PAYLOAD_OFF      = "PAYLOAD_OFF"
    BUFFER_FULL      = "BUFFER_FULL"

    # Generic
    INFO             = "INFO"
    WARNING          = "WARNING"
    FAULT            = "FAULT"


@dataclass
class SimEvent:
    """A discrete simulation event generated during one tick."""
    event_type: EventType
    source: str                              # Subsystem or component name
    sim_time_s: float                        # Simulation time when event occurred
    message: str = ""                        # Human-readable description
    payload: Dict[str, Any] = field(default_factory=dict)  # Structured data

    @property
    def code(self) -> str:
        """Short string code for inclusion in DigitalTwinState.active_events."""
        return f"{self.event_type.value}:{self.source}"


class EventBus:
    """
    Single-tick event accumulator.

    Subsystems call post() during their update(). After all subsystems
    have updated, the twin calls drain() to get all events from this tick
    and clears the buffer for the next tick.
    """

    def __init__(self) -> None:
        self._events: List[SimEvent] = []

    def post(
        self,
        event_type: EventType,
        source: str,
        sim_time_s: float,
        message: str = "",
        payload: Optional[Dict[str, Any]] = None
    ) -> None:
        """Post an event to the bus."""
        self._events.append(SimEvent(
            event_type=event_type,
            source=source,
            sim_time_s=sim_time_s,
            message=message,
            payload=payload or {}
        ))

    def drain(self) -> List[SimEvent]:
        """Return all events from this tick and clear the buffer."""
        events = list(self._events)
        self._events.clear()
        return events

    def peek(self) -> List[SimEvent]:
        """Return current events without clearing."""
        return list(self._events)

    def clear(self) -> None:
        """Clear all pending events."""
        self._events.clear()

    def has_event(self, event_type: EventType) -> bool:
        """True if any event of the given type is pending."""
        return any(e.event_type == event_type for e in self._events)

    def __len__(self) -> int:
        return len(self._events)
