"""
On-Board Computer (OBC) subsystem for ASTRA-01.

Models:
  - CPU load based on active subsystem count and mission mode
  - Memory utilisation (base allocation + per-subsystem)
  - Uptime counter
  - Fault flag registry

No random values: CPU load is a deterministic function of operational state.
"""
from __future__ import annotations

from typing import List

from simulation.state.digital_twin_state import OBCState


# CPU load contributions by mission mode [%]
MODE_CPU_BASE = {
    "INITIALIZING":    25.0,
    "NORMAL":          15.0,
    "PAYLOAD":         40.0,   # Image processing pipeline active
    "MANEUVER":        30.0,   # Navigation and guidance intensive
    "CONTINGENCY":     50.0,   # FDIR and diagnostic routines
    "SAFE":            10.0,   # Minimal operations
    "RECOVERY":        35.0,   # Recovery procedure execution
    "DECOMMISSIONING": 5.0,
}

# Memory base usage [%]
MODE_MEMORY_BASE = {
    "INITIALIZING":    35.0,
    "NORMAL":          30.0,
    "PAYLOAD":         60.0,   # Image buffer resident in RAM
    "MANEUVER":        40.0,
    "CONTINGENCY":     55.0,
    "SAFE":            25.0,
    "RECOVERY":        45.0,
    "DECOMMISSIONING": 20.0,
}


class OBCSubsystem:
    """
    On-Board Computer subsystem.

    CPU load and memory are functions of mission mode — deterministic.
    """

    def __init__(self) -> None:
        self._uptime_s: float        = 0.0
        self._fault_flags: List[str] = []
        self._watchdog_healthy: bool = True
        self._mission_mode: str      = "INITIALIZING"

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        self._uptime_s        = 0.0
        self._fault_flags     = []
        self._watchdog_healthy = True
        self._mission_mode    = "INITIALIZING"

    def update(self, dt_s: float, mission_mode: str) -> OBCState:
        """
        Advance OBC state by dt_s seconds.

        Args:
            dt_s:          Time step [s].
            mission_mode:  Current mission mode string.

        Returns:
            Current OBCState snapshot.
        """
        self._uptime_s      += dt_s
        self._mission_mode   = mission_mode

        # Watchdog check (always healthy unless fault flag set)
        self._watchdog_healthy = "OBC_WATCHDOG_TRIP" not in self._fault_flags

        return self.snapshot()

    def set_fault_flag(self, flag: str) -> None:
        """Set a fault flag (for fault injection / testing)."""
        if flag not in self._fault_flags:
            self._fault_flags.append(flag)

    def clear_fault_flag(self, flag: str) -> None:
        """Clear a specific fault flag."""
        self._fault_flags = [f for f in self._fault_flags if f != flag]

    def clear_all_faults(self) -> None:
        """Clear all fault flags."""
        self._fault_flags = []

    def snapshot(self) -> OBCState:
        cpu  = MODE_CPU_BASE.get(self._mission_mode, 15.0)
        mem  = MODE_MEMORY_BASE.get(self._mission_mode, 30.0)
        return OBCState(
            cpu_load_pct=round(cpu, 1),
            memory_used_pct=round(mem, 1),
            uptime_s=round(self._uptime_s, 1),
            fault_flags=list(self._fault_flags),
            watchdog_healthy=self._watchdog_healthy,
        )

    @property
    def uptime_s(self) -> float:
        return self._uptime_s
