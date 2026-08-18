"""
Pydantic schemas for the ASTRA-01 DigitalTwinState as FastAPI response models.

These mirror the simulation.state.digital_twin_state models but live in the
backend layer for proper FastAPI serialisation. They are kept in sync with
the simulation layer manually (no circular import).
"""
from __future__ import annotations

from typing import List
from pydantic import BaseModel, Field


class OrbitStateSchema(BaseModel):
    position_km: List[float]
    velocity_kms: List[float]
    altitude_km: float
    inclination_deg: float
    true_anomaly_deg: float
    eclipse: bool
    eclipse_fraction: float
    orbital_period_s: float


class AOCSStateSchema(BaseModel):
    quaternion: List[float]
    angular_velocity_rads: List[float]
    reaction_wheel_speeds_rpm: List[float]
    reaction_wheel_health: List[str]
    gyro_readings_rads: List[float]
    attitude_error_deg: float
    control_authority_pct: float


class EPSStateSchema(BaseModel):
    battery_soc_pct: float
    battery_voltage_v: float
    battery_current_a: float
    battery_temperature_c: float
    solar_power_w: float
    total_load_w: float
    net_power_w: float
    bus_voltage_v: float
    solar_panel_deploy_pct: float
    charging: bool


class ThermalStateSchema(BaseModel):
    avionics_c: float
    battery_c: float
    payload_c: float
    rw_deck_c: float
    solar_panel_px_c: float
    solar_panel_nx_c: float
    radiator_c: float
    obc_c: float


class CommStateSchema(BaseModel):
    link_state: str
    ground_station_visible: bool
    signal_strength_dbm: float
    snr_db: float
    uplink_ber: float
    transponder_on: bool
    elevation_deg: float
    range_km: float


class PropulsionStateSchema(BaseModel):
    fuel_mass_kg: float
    fuel_capacity_kg: float
    fuel_pct: float
    thruster_states: List[str]
    total_dv_applied_ms: float
    total_burns: int


class PayloadStateSchema(BaseModel):
    power_state: str
    data_buffer_pct: float
    imaging_active: bool
    imaging_duration_s: float
    downlink_active: bool
    power_draw_w: float


class OBCStateSchema(BaseModel):
    cpu_load_pct: float
    memory_used_pct: float
    uptime_s: float
    fault_flags: List[str]
    watchdog_healthy: bool


class DigitalTwinStateSchema(BaseModel):
    """Full spacecraft digital twin state — the primary API response model."""
    spacecraft_id: str
    sim_time_s: float
    sequence_id: int
    mission_mode: str
    orbit: OrbitStateSchema
    aocs: AOCSStateSchema
    eps: EPSStateSchema
    thermal: ThermalStateSchema
    comm: CommStateSchema
    propulsion: PropulsionStateSchema
    payload: PayloadStateSchema
    obc: OBCStateSchema
    overall_health_pct: float
    active_events: List[str]
