"""
ASTRA-01 Telemetry Packet — generated exclusively from Digital Twin state.

The TelemetryPacket is the serialised wire format broadcast over WebSocket
to all connected frontend clients. Every field is derived from DigitalTwinState —
no made-up or random values.

Fields:
  timestamp           Wall-clock UTC timestamp (ISO-8601)
  satellite_id        Spacecraft identifier
  mission_mode        Current operating mode string
  sim_time_s          Simulation elapsed time

  Power (EPS):
    battery_voltage   Terminal voltage [V]
    battery_current   Charge(+)/discharge(-) current [A]
    battery_soc       State-of-charge [%]
    solar_voltage     Solar array open-circuit voltage (approx bus voltage) [V]
    solar_current     Solar generated current = P_solar / bus_voltage [A]
    bus_voltage       Main power bus voltage [V]
    bus_current       Total bus current draw = P_load / bus_voltage [A]

  Thermal (TCS):
    battery_temperature     Battery cell temperature [°C]
    obc_temperature         OBC temperature [°C]
    payload_temperature     Payload bay temperature [°C]
    electronics_temperature Avionics bay temperature [°C]

  AOCS:
    gyro_x/y/z        Gyroscope body-rate readings [rad/s]
    attitude_error    Pointing error [deg]
    angular_velocity  Magnitude of body angular velocity [rad/s]

  Reaction wheels:
    rw1/2/3/4_speed   Wheel speed [RPM]
    rw1/2/3/4_current Wheel current (derived from speed) [A]

  Communication:
    signal_strength   RSSI [dBm]
    snr               Signal-to-noise ratio [dB]
    packet_loss       Uplink BER mapped to packet loss rate [%]
    uplink_status     "LOCKED" | "ACQUIRING" | "NO_SIGNAL"
    downlink_status   "ACTIVE" | "STANDBY" | "NO_LINK"

  Propulsion:
    fuel_pressure     Tank pressure (derived from remaining fuel) [bar]
    fuel_remaining    Remaining propellant [kg]
    thruster_status   Combined thruster status string
    valve_status      "CLOSED" | "OPEN" | "FAULT"

  Orbit:
    altitude          Geodetic altitude [km]
    velocity          Orbital speed magnitude [km/s]
    latitude          Sub-satellite latitude [deg] (approximated from ECI)
    longitude         Sub-satellite longitude [deg] (approximated from ECI)
    inclination       Orbital inclination [deg]

  Payload:
    payload_power       Current payload power draw [W]
    payload_temperature Payload bay temperature [°C]
    payload_status      Power state string
    data_generated      Cumulative imaging time [s]
    data_stored         Data buffer fill [%]
"""
from __future__ import annotations

import math
import time
from datetime import datetime, timezone
from typing import Optional

from pydantic import BaseModel, Field
from simulation.state.digital_twin_state import DigitalTwinState


# Reaction wheel current coefficient (A per RPM) — deterministic physics approximation.
# For a small reaction wheel motor: at 1500 RPM nominal, typical current ≈ 0.3A.
# Current scales linearly with speed (back-EMF dominant regime).
RW_CURRENT_PER_RPM = 0.3 / 1500.0   # [A/RPM]

# Fuel tank pressure model: linear between 5 bar (empty) and 30 bar (full)
FUEL_PRESSURE_FULL_BAR  = 30.0
FUEL_PRESSURE_EMPTY_BAR = 5.0


class TelemetryPacket(BaseModel):
    """
    Full spacecraft telemetry packet — wire format for WebSocket broadcast.

    All values are derived from the ASTRA-01 Digital Twin state.
    """

    # Header
    timestamp: str = Field(..., description="Wall-clock UTC timestamp (ISO-8601)")
    satellite_id: str = Field(..., description="Spacecraft identifier")
    mission_mode: str = Field(..., description="Current mission mode")
    sim_time_s: float = Field(..., description="Simulation elapsed time [s]")
    sequence_id: int = Field(..., description="State sequence counter")

    # Power (EPS)
    battery_voltage: float = Field(..., description="Battery terminal voltage [V]")
    battery_current: float = Field(..., description="Battery current [A] (+charge / -discharge)")
    battery_soc: float = Field(..., description="Battery state-of-charge [%]")
    solar_voltage: float = Field(..., description="Solar array voltage (≈ bus voltage) [V]")
    solar_current: float = Field(..., description="Solar generated current [A]")
    bus_voltage: float = Field(..., description="Main power bus voltage [V]")
    bus_current: float = Field(..., description="Bus current draw [A]")
    solar_power_w: float = Field(..., description="Solar power generated [W]")
    solar_panel_deploy_pct: float = Field(100.0, description="Solar panel deployment [%]")
    total_load_w: float = Field(..., description="Total spacecraft power load [W]")
    net_power_w: float = Field(..., description="Net power balance [W]")
    eclipse: bool = Field(..., description="In Earth shadow")

    # Thermal (TCS)
    battery_temperature: float = Field(..., description="Battery temperature [°C]")
    obc_temperature: float = Field(..., description="OBC temperature [°C]")
    payload_temperature: float = Field(..., description="Payload bay temperature [°C]")
    electronics_temperature: float = Field(..., description="Avionics temperature [°C]")
    rw_deck_temperature: float = Field(..., description="RW deck temperature [°C]")
    radiator_temperature: float = Field(..., description="Radiator temperature [°C]")

    # AOCS
    gyro_x: float = Field(..., description="Gyro X body rate [rad/s]")
    gyro_y: float = Field(..., description="Gyro Y body rate [rad/s]")
    gyro_z: float = Field(..., description="Gyro Z body rate [rad/s]")
    attitude_error: float = Field(..., description="Pointing error [deg]")
    angular_velocity: float = Field(..., description="Angular velocity magnitude [rad/s]")
    quaternion_w: float = Field(..., description="Attitude quaternion q0 (scalar)")
    quaternion_x: float = Field(..., description="Attitude quaternion q1")
    quaternion_y: float = Field(..., description="Attitude quaternion q2")
    quaternion_z: float = Field(..., description="Attitude quaternion q3")
    control_authority_pct: float = Field(..., description="Control authority [%]")

    # Reaction wheels
    rw1_speed: float = Field(..., description="RW1 speed [RPM]")
    rw2_speed: float = Field(..., description="RW2 speed [RPM]")
    rw3_speed: float = Field(..., description="RW3 speed [RPM]")
    rw4_speed: float = Field(..., description="RW4 speed [RPM]")
    rw1_current: float = Field(..., description="RW1 current [A]")
    rw2_current: float = Field(..., description="RW2 current [A]")
    rw3_current: float = Field(..., description="RW3 current [A]")
    rw4_current: float = Field(..., description="RW4 current [A]")
    rw1_health: str = Field(..., description="RW1 health state")
    rw2_health: str = Field(..., description="RW2 health state")
    rw3_health: str = Field(..., description="RW3 health state")
    rw4_health: str = Field(..., description="RW4 health state")

    # Communication
    signal_strength: float = Field(..., description="RSSI [dBm]")
    snr: float = Field(..., description="Signal-to-noise ratio [dB]")
    packet_loss: float = Field(..., description="Packet loss rate [%]")
    uplink_status: str = Field(..., description="LOCKED | ACQUIRING | NO_SIGNAL")
    downlink_status: str = Field(..., description="ACTIVE | STANDBY | NO_LINK")
    ground_station_visible: bool = Field(..., description="GS above horizon")
    elevation_deg: float = Field(..., description="GS elevation angle [deg]")
    range_km: float = Field(..., description="Slant range to GS [km]")

    # Propulsion
    fuel_pressure: float = Field(..., description="Tank pressure [bar]")
    fuel_remaining: float = Field(..., description="Remaining propellant [kg]")
    fuel_pct: float = Field(..., description="Fuel remaining [%]")
    thruster_status: str = Field(..., description="Combined thruster state")
    valve_status: str = Field(..., description="CLOSED | OPEN | FAULT")
    total_dv_ms: float = Field(..., description="Cumulative ΔV applied [m/s]")

    # Orbit
    altitude: float = Field(..., description="Geodetic altitude [km]")
    velocity: float = Field(..., description="Orbital speed magnitude [km/s]")
    latitude: float = Field(..., description="Sub-satellite latitude [deg]")
    longitude: float = Field(..., description="Sub-satellite longitude [deg]")
    inclination: float = Field(..., description="Orbital inclination [deg]")
    true_anomaly: float = Field(..., description="True anomaly [deg]")

    # Payload
    payload_power: float = Field(..., description="Payload power draw [W]")
    payload_temperature: float = Field(..., description="Payload bay temperature [°C]")
    payload_status: str = Field(..., description="Payload power state")
    data_generated: float = Field(..., description="Cumulative imaging time [s]")
    data_stored: float = Field(..., description="Data buffer fill [%]")

    # OBC
    cpu_load_pct: float = Field(..., description="CPU load [%]")
    memory_used_pct: float = Field(..., description="Memory utilisation [%]")
    uptime_s: float = Field(..., description="OBC uptime [s]")
    fault_flags: list = Field(default_factory=list, description="Active fault codes")
    overall_health_pct: float = Field(..., description="Overall health index [%]")
    active_events: list = Field(default_factory=list, description="Active event codes")

    # Connection metadata
    event_type: str = Field("telemetry_packet", description="WebSocket event type")

    @classmethod
    def from_digital_twin_state(cls, state: DigitalTwinState) -> "TelemetryPacket":
        """
        Build a TelemetryPacket from a DigitalTwinState snapshot.

        Every field is derived from state — no random or made-up values.
        """
        now_utc = datetime.now(timezone.utc).isoformat()

        eps    = state.eps
        tcs    = state.thermal
        aocs   = state.aocs
        comm   = state.comm
        prop   = state.propulsion
        orbit  = state.orbit
        pl     = state.payload
        obc    = state.obc

        # --- Power calculations ---
        bus_v = max(eps.bus_voltage_v, 20.0)
        solar_current = eps.solar_power_w / bus_v if bus_v > 0 else 0.0
        bus_current   = eps.total_load_w  / bus_v if bus_v > 0 else 0.0

        # --- Angular velocity magnitude ---
        omega = aocs.angular_velocity_rads
        omega_mag = math.sqrt(omega[0]**2 + omega[1]**2 + omega[2]**2)

        # --- Reaction wheel currents (deterministic: I = k * |speed|) ---
        speeds = aocs.reaction_wheel_speeds_rpm
        rw_currents = [abs(s) * RW_CURRENT_PER_RPM for s in speeds]

        # --- Comm status mapping ---
        link = comm.link_state
        if link == "TRACKING":
            uplink_status   = "LOCKED"
            downlink_status = "ACTIVE"
        elif link == "ACQUIRING":
            uplink_status   = "ACQUIRING"
            downlink_status = "STANDBY"
        elif link == "DEGRADED":
            uplink_status   = "ACQUIRING"
            downlink_status = "STANDBY"
        else:
            uplink_status   = "NO_SIGNAL"
            downlink_status = "NO_LINK"

        # BER → packet loss %  (BER * 1000 bits/packet, approx)
        packet_loss = min(100.0, comm.uplink_ber * 100_000.0 * 0.01)

        # --- Fuel pressure model ---
        fuel_pct_frac = prop.fuel_pct / 100.0
        fuel_pressure = FUEL_PRESSURE_EMPTY_BAR + fuel_pct_frac * (
            FUEL_PRESSURE_FULL_BAR - FUEL_PRESSURE_EMPTY_BAR
        )

        # Thruster + valve status
        any_firing = any(t == "FIRING" for t in prop.thruster_states)
        any_fault  = any(t == "FAULT"  for t in prop.thruster_states)
        if any_fault:
            thruster_status = "FAULT"
            valve_status    = "FAULT"
        elif any_firing:
            thruster_status = "FIRING"
            valve_status    = "OPEN"
        else:
            thruster_status = "STANDBY"
            valve_status    = "CLOSED"

        # --- Orbit: ECI → lat/lon (simplified ECEF approximation) ---
        # Earth rotation offset: approx sim_time * 360 / 86400 degrees
        earth_rot_deg = (state.sim_time_s * 360.0 / 86164.0) % 360.0
        pos = orbit.position_km
        r   = math.sqrt(sum(x**2 for x in pos))
        if r > 0:
            lat_rad = math.asin(pos[2] / r)
            lon_rad = math.atan2(pos[1], pos[0])
            latitude  = math.degrees(lat_rad)
            longitude = (math.degrees(lon_rad) - earth_rot_deg + 180.0) % 360.0 - 180.0
        else:
            latitude  = 0.0
            longitude = 0.0

        # Orbital speed magnitude
        vel = orbit.velocity_kms
        velocity_kms = math.sqrt(vel[0]**2 + vel[1]**2 + vel[2]**2)

        # Quaternion components
        q = aocs.quaternion
        gyro = aocs.gyro_readings_rads

        return cls(
            # Header
            timestamp=now_utc,
            satellite_id=state.spacecraft_id,
            mission_mode=state.mission_mode.value,
            sim_time_s=state.sim_time_s,
            sequence_id=state.sequence_id,

            # Power
            battery_voltage=eps.battery_voltage_v,
            battery_current=eps.battery_current_a,
            battery_soc=eps.battery_soc_pct,
            solar_voltage=eps.bus_voltage_v,
            solar_current=round(solar_current, 3),
            bus_voltage=eps.bus_voltage_v,
            bus_current=round(bus_current, 3),
            solar_power_w=eps.solar_power_w,
            solar_panel_deploy_pct=eps.solar_panel_deploy_pct,
            total_load_w=eps.total_load_w,
            net_power_w=eps.net_power_w,
            eclipse=orbit.eclipse,

            # Thermal
            battery_temperature=tcs.battery_c,
            obc_temperature=tcs.obc_c,
            payload_temperature=tcs.payload_c,
            electronics_temperature=tcs.avionics_c,
            rw_deck_temperature=tcs.rw_deck_c,
            radiator_temperature=tcs.radiator_c,

            # AOCS
            gyro_x=gyro[0],
            gyro_y=gyro[1],
            gyro_z=gyro[2],
            attitude_error=aocs.attitude_error_deg,
            angular_velocity=round(omega_mag, 6),
            quaternion_w=q[0],
            quaternion_x=q[1],
            quaternion_y=q[2],
            quaternion_z=q[3],
            control_authority_pct=aocs.control_authority_pct,

            # Reaction wheels
            rw1_speed=speeds[0],
            rw2_speed=speeds[1],
            rw3_speed=speeds[2],
            rw4_speed=speeds[3],
            rw1_current=round(rw_currents[0], 4),
            rw2_current=round(rw_currents[1], 4),
            rw3_current=round(rw_currents[2], 4),
            rw4_current=round(rw_currents[3], 4),
            rw1_health=aocs.reaction_wheel_health[0],
            rw2_health=aocs.reaction_wheel_health[1],
            rw3_health=aocs.reaction_wheel_health[2],
            rw4_health=aocs.reaction_wheel_health[3],

            # Communication
            signal_strength=comm.signal_strength_dbm,
            snr=comm.snr_db,
            packet_loss=round(packet_loss, 4),
            uplink_status=uplink_status,
            downlink_status=downlink_status,
            ground_station_visible=comm.ground_station_visible,
            elevation_deg=comm.elevation_deg,
            range_km=comm.range_km,

            # Propulsion
            fuel_pressure=round(fuel_pressure, 2),
            fuel_remaining=prop.fuel_mass_kg,
            fuel_pct=prop.fuel_pct,
            thruster_status=thruster_status,
            valve_status=valve_status,
            total_dv_ms=prop.total_dv_applied_ms,

            # Orbit
            altitude=orbit.altitude_km,
            velocity=round(velocity_kms, 4),
            latitude=round(latitude, 4),
            longitude=round(longitude, 4),
            inclination=orbit.inclination_deg,
            true_anomaly=orbit.true_anomaly_deg,

            # Payload
            payload_power=pl.power_draw_w,
            payload_status=pl.power_state,
            data_generated=pl.imaging_duration_s,
            data_stored=pl.data_buffer_pct,

            # OBC
            cpu_load_pct=obc.cpu_load_pct,
            memory_used_pct=obc.memory_used_pct,
            uptime_s=obc.uptime_s,
            fault_flags=obc.fault_flags,
            overall_health_pct=state.overall_health_pct,
            active_events=state.active_events,
        )
