"""
DigitalTwinState — Immutable Pydantic snapshot of the full ASTRA-01 spacecraft state.

This is the public contract between the simulation engine and all consumers
(FastAPI backend, WebSocket broadcaster, unit tests). All fields are read-only
from outside the simulation engine.
"""
from __future__ import annotations

from typing import List, Literal
from pydantic import BaseModel, Field

from simulation.state.mission_mode import MissionMode


# ---------------------------------------------------------------------------
# Subsystem state snapshots
# ---------------------------------------------------------------------------

class OrbitState(BaseModel):
    """Two-body Keplerian orbit state in Earth-Centered Inertial (ECI) frame."""
    position_km: List[float] = Field(
        default_factory=lambda: [0.0, 0.0, 0.0],
        description="ECI position vector [x, y, z] in km"
    )
    velocity_kms: List[float] = Field(
        default_factory=lambda: [0.0, 0.0, 0.0],
        description="ECI velocity vector [vx, vy, vz] in km/s"
    )
    altitude_km: float = Field(550.0, description="Geodetic altitude above Earth surface in km")
    inclination_deg: float = Field(97.4, description="Orbital inclination in degrees")
    true_anomaly_deg: float = Field(0.0, description="True anomaly in degrees (0-360)")
    eclipse: bool = Field(False, description="True when spacecraft is in Earth's shadow")
    eclipse_fraction: float = Field(
        0.0, ge=0.0, le=1.0,
        description="Fraction of orbit currently in eclipse (0=full daylight, 1=full eclipse)"
    )
    orbital_period_s: float = Field(5677.0, description="Orbital period in seconds (~94.6 min for 550 km LEO)")


class AOCSState(BaseModel):
    """Attitude & Orbit Control Subsystem state."""
    quaternion: List[float] = Field(
        default_factory=lambda: [1.0, 0.0, 0.0, 0.0],
        description="Attitude quaternion [q0, q1, q2, q3] (scalar first, unit quaternion)"
    )
    angular_velocity_rads: List[float] = Field(
        default_factory=lambda: [0.0, 0.0, 0.0],
        description="Body angular velocity [ωx, ωy, ωz] in rad/s"
    )
    reaction_wheel_speeds_rpm: List[float] = Field(
        default_factory=lambda: [1500.0, 1500.0, 1500.0, 1500.0],
        description="Reaction wheel speeds [RW1, RW2, RW3, RW4] in RPM"
    )
    reaction_wheel_health: List[str] = Field(
        default_factory=lambda: ["HEALTHY", "HEALTHY", "HEALTHY", "HEALTHY"],
        description="Health state per wheel: HEALTHY | DEGRADED | FAILED | ISOLATED"
    )
    gyro_readings_rads: List[float] = Field(
        default_factory=lambda: [0.0, 0.0, 0.0],
        description="Gyroscope body-rate measurements [ωx, ωy, ωz] in rad/s (with bias)"
    )
    attitude_error_deg: float = Field(
        0.0, description="Pointing error magnitude relative to target attitude in degrees"
    )
    control_authority_pct: float = Field(
        100.0, ge=0.0, le=100.0,
        description="Effective control authority (0=no control, 100=full)"
    )


class EPSState(BaseModel):
    """Electrical Power Subsystem state."""
    battery_soc_pct: float = Field(
        85.0, ge=0.0, le=100.0,
        description="Battery state-of-charge in percent"
    )
    battery_voltage_v: float = Field(
        28.0, description="Battery terminal voltage in volts"
    )
    battery_current_a: float = Field(
        0.0, description="Battery current: positive = charging, negative = discharging"
    )
    battery_temperature_c: float = Field(
        20.0, description="Battery cell temperature in Celsius"
    )
    solar_power_w: float = Field(
        0.0, ge=0.0, description="Total solar array generated power in watts"
    )
    total_load_w: float = Field(
        0.0, ge=0.0, description="Total spacecraft power load in watts"
    )
    net_power_w: float = Field(
        0.0, description="Net power balance: solar - load (positive = surplus)"
    )
    bus_voltage_v: float = Field(
        28.0, description="Main power bus regulated voltage in volts"
    )
    solar_panel_deploy_pct: float = Field(
        100.0, ge=0.0, le=100.0,
        description="Solar panel deployment percentage (0=stowed, 100=fully deployed)"
    )
    charging: bool = Field(True, description="True when battery is net charging")


class ThermalState(BaseModel):
    """Thermal Control System — 8-node lumped parameter model temperatures in °C."""
    avionics_c: float = Field(25.0, description="Avionics bay temperature in °C")
    battery_c: float = Field(20.0, description="Battery bay temperature in °C")
    payload_c: float = Field(22.0, description="Payload bay temperature in °C")
    rw_deck_c: float = Field(30.0, description="Reaction wheel mounting deck temperature in °C")
    solar_panel_px_c: float = Field(40.0, description="+X solar panel temperature in °C")
    solar_panel_nx_c: float = Field(40.0, description="-X solar panel temperature in °C")
    radiator_c: float = Field(10.0, description="Radiator panel temperature in °C")
    obc_c: float = Field(28.0, description="On-board computer temperature in °C")

    def as_dict(self) -> dict:
        return {
            "avionics": self.avionics_c,
            "battery": self.battery_c,
            "payload": self.payload_c,
            "rw_deck": self.rw_deck_c,
            "solar_panel_px": self.solar_panel_px_c,
            "solar_panel_nx": self.solar_panel_nx_c,
            "radiator": self.radiator_c,
            "obc": self.obc_c,
        }


class CommState(BaseModel):
    """Telemetry, Tracking & Command (TT&C) subsystem state."""
    link_state: str = Field(
        "NO_LINK", description="Link state: NO_LINK | ACQUIRING | TRACKING | DEGRADED"
    )
    ground_station_visible: bool = Field(
        False, description="True when spacecraft is above elevation threshold for the primary ground station"
    )
    signal_strength_dbm: float = Field(
        -120.0, description="Received signal strength indicator (RSSI) in dBm"
    )
    snr_db: float = Field(0.0, description="Signal-to-noise ratio in dB")
    uplink_ber: float = Field(
        0.0, ge=0.0, le=1.0,
        description="Uplink bit error rate (0=perfect, 1=unusable)"
    )
    transponder_on: bool = Field(True, description="Transponder power state")
    elevation_deg: float = Field(
        -90.0, description="Current elevation angle to primary ground station in degrees"
    )
    range_km: float = Field(
        0.0, description="Slant range to ground station in km"
    )


class PropulsionState(BaseModel):
    """Mono-propellant propulsion subsystem state."""
    fuel_mass_kg: float = Field(
        12.0, ge=0.0, description="Remaining hydrazine propellant mass in kg"
    )
    fuel_capacity_kg: float = Field(
        12.0, description="Total propellant tank capacity in kg"
    )
    fuel_pct: float = Field(
        100.0, ge=0.0, le=100.0, description="Remaining fuel as percentage of capacity"
    )
    thruster_states: List[str] = Field(
        default_factory=lambda: ["OFF", "OFF", "OFF", "OFF"],
        description="Per-thruster state: OFF | ARMED | FIRING | FAULT"
    )
    total_dv_applied_ms: float = Field(
        0.0, description="Cumulative delta-V applied in m/s"
    )
    total_burns: int = Field(0, description="Total number of thruster burn events")


class PayloadState(BaseModel):
    """Earth Observation Camera / SAR payload state."""
    power_state: str = Field(
        "OFF", description="Payload power state: OFF | STANDBY | IMAGING | DEGRADED"
    )
    data_buffer_pct: float = Field(
        0.0, ge=0.0, le=100.0, description="Onboard data recorder fill level in percent"
    )
    imaging_active: bool = Field(False, description="True when imaging is in progress")
    imaging_duration_s: float = Field(
        0.0, description="Cumulative imaging time in seconds"
    )
    downlink_active: bool = Field(False, description="True when data downlink is active")
    power_draw_w: float = Field(0.0, description="Current payload power consumption in watts")


class OBCState(BaseModel):
    """On-Board Computer subsystem state."""
    cpu_load_pct: float = Field(
        15.0, ge=0.0, le=100.0, description="CPU utilisation in percent"
    )
    memory_used_pct: float = Field(
        30.0, ge=0.0, le=100.0, description="RAM utilisation in percent"
    )
    uptime_s: float = Field(0.0, description="OBC uptime since last boot in seconds")
    fault_flags: List[str] = Field(
        default_factory=list,
        description="Active fault flag codes (empty = nominal)"
    )
    watchdog_healthy: bool = Field(True, description="OBC watchdog timer healthy")


# ---------------------------------------------------------------------------
# Top-level Digital Twin State
# ---------------------------------------------------------------------------

class DigitalTwinState(BaseModel):
    """
    Complete spacecraft state snapshot.

    This is the single source of truth for ASTRA-01 state at any simulation
    tick. The FastAPI backend serialises this to JSON for WebSocket broadcast
    and REST endpoints. All fields are deterministically derived from physics.
    """
    spacecraft_id: str = Field("ASTRA-01", description="Spacecraft identifier")
    sim_time_s: float = Field(0.0, description="Elapsed simulation time in seconds")
    sequence_id: int = Field(0, description="Monotonically increasing state sequence counter")
    mission_mode: MissionMode = Field(MissionMode.INITIALIZING, description="Current mission operating mode")

    # Subsystem states
    orbit: OrbitState = Field(default_factory=OrbitState)
    aocs: AOCSState = Field(default_factory=AOCSState)
    eps: EPSState = Field(default_factory=EPSState)
    thermal: ThermalState = Field(default_factory=ThermalState)
    comm: CommState = Field(default_factory=CommState)
    propulsion: PropulsionState = Field(default_factory=PropulsionState)
    payload: PayloadState = Field(default_factory=PayloadState)
    obc: OBCState = Field(default_factory=OBCState)

    # Health summary
    overall_health_pct: float = Field(
        100.0, ge=0.0, le=100.0,
        description="Aggregated spacecraft health index (100 = fully nominal)"
    )
    active_events: List[str] = Field(
        default_factory=list,
        description="Active event codes from this tick (e.g. ECLIPSE_ENTRY, BATTERY_LOW)"
    )

    model_config = {"frozen": False}  # Allow in-place updates by the twin engine
