"""
Orbit propagator subsystem for ASTRA-01.

Wraps OrbitalMechanics physics to maintain the orbit state across ticks.
ASTRA-01 nominal orbit: 550 km Sun-Synchronous LEO, i=97.4°.
"""
from __future__ import annotations

from simulation.physics.orbit import OrbitalMechanics
from simulation.state.digital_twin_state import OrbitState
from simulation.events.event_bus import EventBus, EventType

# ASTRA-01 nominal orbital parameters
NOMINAL_ALTITUDE_KM   = 550.0
NOMINAL_INCLINATION_DEG = 97.4


class OrbitPropagator:
    """
    Propagates ASTRA-01 orbital state tick by tick.

    Maintains true anomaly and derives ECI position/velocity, altitude,
    and eclipse state using simple Keplerian mechanics.
    """

    def __init__(self) -> None:
        self._altitude_km     = NOMINAL_ALTITUDE_KM
        self._inclination_deg = NOMINAL_INCLINATION_DEG
        self._true_anomaly_deg = 0.0
        self._eclipse          = False
        self._orbital_period_s = OrbitalMechanics.orbital_period_s(NOMINAL_ALTITUDE_KM)

    # -----------------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------------

    def reset(self) -> None:
        """Restore nominal initial conditions."""
        self._true_anomaly_deg = 0.0
        self._eclipse = False

    def update(self, dt_s: float, event_bus: EventBus, sim_time_s: float) -> OrbitState:
        """
        Advance orbit by dt_s seconds.

        Posts ECLIPSE_ENTRY / ECLIPSE_EXIT events on transitions.

        Returns:
            Current OrbitState snapshot.
        """
        prev_eclipse = self._eclipse

        # Advance true anomaly
        self._true_anomaly_deg = OrbitalMechanics.advance_true_anomaly(
            self._true_anomaly_deg, dt_s, self._altitude_km
        )

        # Recompute ECI state
        pos, vel, _ = OrbitalMechanics.propagate(
            self._true_anomaly_deg, self._altitude_km, self._inclination_deg
        )

        # Eclipse check
        self._eclipse = OrbitalMechanics.is_in_eclipse(self._true_anomaly_deg)

        # Event posting on transitions
        if self._eclipse and not prev_eclipse:
            event_bus.post(EventType.ECLIPSE_ENTRY, "ORBIT", sim_time_s,
                           f"Eclipse entry at ν={self._true_anomaly_deg:.1f}°")
        elif not self._eclipse and prev_eclipse:
            event_bus.post(EventType.ECLIPSE_EXIT, "ORBIT", sim_time_s,
                           f"Eclipse exit at ν={self._true_anomaly_deg:.1f}°")
            event_bus.post(EventType.SOLAR_RESTORED, "ORBIT", sim_time_s)

        return self.snapshot(pos, vel)

    def snapshot(self, pos: list | None = None, vel: list | None = None) -> OrbitState:
        """Return the current OrbitState snapshot without advancing time."""
        if pos is None or vel is None:
            pos, vel, _ = OrbitalMechanics.propagate(
                self._true_anomaly_deg, self._altitude_km, self._inclination_deg
            )
        return OrbitState(
            position_km=pos,
            velocity_kms=vel,
            altitude_km=self._altitude_km,
            inclination_deg=self._inclination_deg,
            true_anomaly_deg=self._true_anomaly_deg,
            eclipse=self._eclipse,
            eclipse_fraction=0.35,   # Typical LEO eclipse fraction (~35% of orbit)
            orbital_period_s=self._orbital_period_s,
        )

    # -----------------------------------------------------------------------
    # Accessors for other subsystems
    # -----------------------------------------------------------------------

    @property
    def eclipse(self) -> bool:
        return self._eclipse

    @property
    def true_anomaly_deg(self) -> float:
        return self._true_anomaly_deg

    @property
    def altitude_km(self) -> float:
        return self._altitude_km

    def apply_delta_v(self, dv_kms: list) -> None:
        """
        Apply a delta-V impulse [km/s] to the orbit.

        Simplified model: adjusts altitude proportionally.
        Full Hohmann transfer not modelled here; orbit state shows
        correct velocity immediately; altitude adjustment is simplified.
        """
        # Radial ΔV component affects altitude (simplified prograde burn)
        dv_mag = (dv_kms[0]**2 + dv_kms[1]**2 + dv_kms[2]**2) ** 0.5
        # Prograde burn increases altitude (simplified linear approximation)
        self._altitude_km = max(200.0, self._altitude_km + dv_mag * 100.0)
        self._orbital_period_s = OrbitalMechanics.orbital_period_s(self._altitude_km)
