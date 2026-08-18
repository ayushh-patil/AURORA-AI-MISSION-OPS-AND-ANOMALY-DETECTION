"""
Keplerian two-body orbital mechanics for ASTRA-01.

Models a circular Sun-Synchronous LEO orbit at 550 km altitude.
All physics uses SI base units internally; outputs in km/km·s⁻¹.

Coordinate frame: Earth-Centered Inertial (ECI), J2000 epoch.
"""
from __future__ import annotations

import math
from typing import Tuple

# Earth physical constants
EARTH_RADIUS_KM = 6371.0          # Mean Earth radius [km]
EARTH_MU_KM3_S2 = 398600.4418    # Earth standard gravitational parameter [km³/s²]

# Cylindrical shadow model: Eclipse when spacecraft is behind Earth cylinder
# aligned with the Sun direction. We simplify: assume Sun is along +X axis
# and the orbit plane is inclined at SSO inclination.
EARTH_SHADOW_HALF_ANGLE_DEG = 69.8  # half-angle of Earth's shadow cone at 550 km

# Ground station: Bangalore ISTRAC (approximate)
GS_LAT_DEG = 13.03
GS_LON_DEG = 77.57
GS_ELEVATION_THRESHOLD_DEG = 5.0  # Minimum elevation for contact


class OrbitalMechanics:
    """
    Static/class-level orbital mechanics helper.

    Propagates a circular Keplerian orbit given semi-major axis and inclination.
    Returns ECI position/velocity and eclipse status.
    """

    @staticmethod
    def orbital_velocity_kms(altitude_km: float) -> float:
        """Circular orbital velocity at given altitude [km/s]."""
        r = EARTH_RADIUS_KM + altitude_km
        return math.sqrt(EARTH_MU_KM3_S2 / r)

    @staticmethod
    def orbital_period_s(altitude_km: float) -> float:
        """Orbital period for circular orbit at given altitude [seconds]."""
        r = EARTH_RADIUS_KM + altitude_km
        return 2.0 * math.pi * math.sqrt(r ** 3 / EARTH_MU_KM3_S2)

    @staticmethod
    def propagate(
        true_anomaly_deg: float,
        altitude_km: float,
        inclination_deg: float
    ) -> Tuple[list, list, float]:
        """
        Compute ECI position and velocity for a circular orbit.

        Args:
            true_anomaly_deg: Current true anomaly in degrees (0-360).
            altitude_km:      Orbit altitude above Earth surface in km.
            inclination_deg:  Orbital inclination in degrees.

        Returns:
            (position_km [x,y,z], velocity_kms [vx,vy,vz], radius_km)
        """
        r = EARTH_RADIUS_KM + altitude_km
        v = OrbitalMechanics.orbital_velocity_kms(altitude_km)
        inc = math.radians(inclination_deg)
        nu  = math.radians(true_anomaly_deg)

        # Perifocal frame → ECI (simplified: RAAN = 0, argument of perigee = 0)
        # Position in orbital plane
        x_orb = r * math.cos(nu)
        y_orb = r * math.sin(nu)

        # Rotate by inclination around X axis (simplified ECI for SSO)
        pos = [
            x_orb,
            y_orb * math.cos(inc),
            y_orb * math.sin(inc),
        ]

        # Velocity in orbital plane (circular orbit)
        vx_orb = -v * math.sin(nu)
        vy_orb =  v * math.cos(nu)

        vel = [
            vx_orb,
            vy_orb * math.cos(inc),
            vy_orb * math.sin(inc),
        ]

        return pos, vel, r

    @staticmethod
    def advance_true_anomaly(
        true_anomaly_deg: float,
        dt_s: float,
        altitude_km: float
    ) -> float:
        """
        Advance true anomaly by time step dt_s [seconds].

        Returns new true anomaly in degrees [0, 360).
        """
        period = OrbitalMechanics.orbital_period_s(altitude_km)
        angular_rate_deg_s = 360.0 / period
        new_anomaly = (true_anomaly_deg + angular_rate_deg_s * dt_s) % 360.0
        return new_anomaly

    @staticmethod
    def is_in_eclipse(true_anomaly_deg: float) -> bool:
        """
        Determine if spacecraft is in Earth's shadow.

        Uses a simplified cylindrical shadow model.
        Eclipse occurs roughly when true anomaly is near 180° (anti-solar direction).
        The shadow half-angle at 550 km altitude is approximately ±69.8°.

        This places eclipse from ~110° to ~250° true anomaly in the simplified model.
        """
        # Sun is fixed in +X direction in our simplified model
        # Eclipse when spacecraft is behind Earth (x component of ECI position < 0)
        # and within the shadow cylinder radius
        pos, _, r = OrbitalMechanics.propagate(true_anomaly_deg, 550.0, 97.4)
        # Shadow criterion: x < 0 and sqrt(y²+z²) < Earth_radius
        x, y, z = pos
        in_shadow_cylinder = math.sqrt(y ** 2 + z ** 2) < EARTH_RADIUS_KM
        return x < 0 and in_shadow_cylinder

    @staticmethod
    def ground_station_elevation_deg(
        position_km: list,
        gs_lat_deg: float = GS_LAT_DEG,
        gs_lon_deg: float = GS_LON_DEG,
        true_anomaly_deg: float = 0.0
    ) -> Tuple[float, float]:
        """
        Compute elevation angle and slant range to the Bangalore ground station.

        Simplified model: projects spacecraft ECI position onto Earth surface
        and computes great-circle angle to ground station, then derives elevation.

        Returns:
            (elevation_deg, range_km)
        """
        x, y, z = position_km
        r = math.sqrt(x**2 + y**2 + z**2)

        # Sub-satellite latitude/longitude from ECI (simplified, RAAN=0)
        sat_lat_deg = math.degrees(math.asin(z / r))
        sat_lon_deg = math.degrees(math.atan2(y, x)) % 360.0

        gs_lat = math.radians(gs_lat_deg)
        gs_lon = math.radians(gs_lon_deg)
        sat_lat = math.radians(sat_lat_deg)
        sat_lon = math.radians(sat_lon_deg % 360.0)

        # Central angle between sub-satellite point and ground station
        delta_lon = sat_lon - gs_lon
        central_angle = math.acos(
            max(-1.0, min(1.0,
                math.sin(gs_lat) * math.sin(sat_lat) +
                math.cos(gs_lat) * math.cos(sat_lat) * math.cos(delta_lon)
            ))
        )

        # Elevation angle
        r_earth = EARTH_RADIUS_KM
        altitude_km = r - r_earth
        if altitude_km <= 0:
            return -90.0, 0.0

        # Nadir angle → elevation using spherical geometry
        rho = math.atan2(math.sin(central_angle),
                         (r / r_earth) - math.cos(central_angle))
        elevation = math.degrees(math.pi / 2.0 - rho - central_angle)

        # Slant range
        range_km = math.sqrt(
            r_earth**2 + r**2 - 2 * r_earth * r * math.cos(central_angle)
        )

        return elevation, range_km

    @staticmethod
    def sun_angle_deg(true_anomaly_deg: float, solar_panel_normal: list) -> float:
        """
        Compute the angle between the solar array normal and the Sun direction.

        Simplified: Sun is fixed at [1, 0, 0] in ECI. Returns angle in degrees.
        """
        sun_dir = [1.0, 0.0, 0.0]
        n = solar_panel_normal
        norm = math.sqrt(n[0]**2 + n[1]**2 + n[2]**2)
        if norm < 1e-9:
            return 90.0
        n_unit = [ni / norm for ni in n]
        dot = sum(sun_dir[i] * n_unit[i] for i in range(3))
        dot = max(-1.0, min(1.0, dot))
        return math.degrees(math.acos(dot))
