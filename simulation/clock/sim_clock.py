"""
Simulation clock for ASTRA-01 digital twin.

Tracks simulation time independently of wall-clock time.
Provides deterministic tick and advance operations.
"""
from __future__ import annotations


class SimClock:
    """
    Deterministic simulation time tracker.

    sim_time_s: elapsed simulation time in seconds (starts at 0.0 on init/reset).
    sequence_id: monotonically increasing counter incremented on every tick.

    The clock is deliberately simple — it owns only time tracking.
    The digital twin drives ticks; the clock records them.
    """

    def __init__(self, tick_dt_s: float = 0.1):
        """
        Args:
            tick_dt_s: Default physics integration time step in seconds.
                       At 10 Hz tick rate, this is 0.1 s.
        """
        self._tick_dt_s: float = tick_dt_s
        self._sim_time_s: float = 0.0
        self._sequence_id: int = 0

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def sim_time_s(self) -> float:
        """Current simulation time in seconds."""
        return self._sim_time_s

    @property
    def sequence_id(self) -> int:
        """Current tick sequence counter."""
        return self._sequence_id

    @property
    def tick_dt_s(self) -> float:
        """Physics integration time step in seconds."""
        return self._tick_dt_s

    # -----------------------------------------------------------------------
    # Operations
    # -----------------------------------------------------------------------

    def tick(self) -> float:
        """
        Advance simulation time by one tick (tick_dt_s).

        Returns:
            The dt used for this tick (useful for callers that need it).
        """
        self._sim_time_s += self._tick_dt_s
        self._sequence_id += 1
        return self._tick_dt_s

    def advance(self, seconds: float) -> int:
        """
        Advance simulation time by the given number of seconds.

        This fast-forwards by calling tick() repeatedly.
        Returns the number of ticks consumed.

        Note: caller must call digital_twin.tick() for each tick to
        update physics state, not just advance the clock.
        """
        if seconds <= 0.0:
            return 0
        n_ticks = max(1, round(seconds / self._tick_dt_s))
        # The twin will call tick() n_ticks times; we don't double-advance here.
        # This method only provides the tick count to the caller.
        return n_ticks

    def reset(self) -> None:
        """Reset clock to t=0, sequence=0."""
        self._sim_time_s = 0.0
        self._sequence_id = 0

    def met_formatted(self) -> str:
        """Return Mission Elapsed Time as human-readable string T+ DDd HHh MMm SSs."""
        total_s = int(self._sim_time_s)
        days    = total_s // 86400
        hours   = (total_s % 86400) // 3600
        minutes = (total_s % 3600) // 60
        seconds = total_s % 60
        return f"T+ {days:02d}d {hours:02d}h {minutes:02d}m {seconds:02d}s"
