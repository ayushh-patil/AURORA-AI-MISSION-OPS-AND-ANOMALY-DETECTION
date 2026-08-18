"""
ASTRA State Store — bridge between the Digital Twin and FastAPI endpoints.

The Digital Twin (simulation.spacecraft.astra01.ASTRA01DigitalTwin) is the
SINGLE SOURCE OF TRUTH for all spacecraft state. This StateStore is a thin
adapter that:
  1. Holds a reference to the singleton Digital Twin instance.
  2. Translates Digital Twin state → backend Pydantic schemas.
  3. Forwards commands from API endpoints → Digital Twin.
  4. Manages the simulation run state (start/pause/reset/advance).

The StateStore does NOT own any spacecraft state. All physical values
come exclusively from the Digital Twin.
"""
from __future__ import annotations

import time
from typing import List, Dict, Optional, Any

from backend.app.schemas import (
    SatelliteState,
    SubsystemState,
    SubsystemStatus,
    SpacecraftMode,
    TelemetryPacket,
    Anomaly,
    FDIRAction,
    FDIRStatusEnum,
    MissionState,
    SimulationState,
    Command,
    CommandResult,
    Event,
    DigitalTwinStateSchema,
)
from simulation.spacecraft.astra01 import ASTRA01DigitalTwin, get_digital_twin
from simulation.state.digital_twin_state import DigitalTwinState


class StateStore:
    """
    Thin adapter between the ASTRA-01 Digital Twin and FastAPI endpoints.

    All spacecraft state is authoritative in the Digital Twin.
    This class only translates and forwards.
    """

    def __init__(self) -> None:
        # Simulation control state (not spacecraft state)
        self._simulation_state = SimulationState(
            simulation_id="ASTRA-SIM-CORE",
            running=False,
            speed_multiplier=1.0,
            tick_rate_hz=10,
            current_sim_time=0.0,
            status_message="Digital Twin Engine Initialized (Standby)"
        )

        # Lazy: twin is created on first use
        self._twin: Optional[ASTRA01DigitalTwin] = None

        # Non-spacecraft state owned by the backend layer
        self._current_scenario_id: str = "NORMAL_MISSION"
        self._anomalies: List[Anomaly] = []
        self._fdir_actions: List[FDIRAction] = []
        self._events: List[Event] = []
        self._command_history: List[CommandResult] = []

    # -----------------------------------------------------------------------
    # Digital Twin access
    # -----------------------------------------------------------------------

    @property
    def twin(self) -> ASTRA01DigitalTwin:
        """Return (or initialize) the singleton Digital Twin."""
        if self._twin is None:
            self._twin = get_digital_twin()
        return self._twin

    def get_digital_twin_state(self) -> DigitalTwinState:
        """Return the authoritative spacecraft state from the Digital Twin."""
        return self.twin.state

    def get_digital_twin_state_schema(self) -> DigitalTwinStateSchema:
        """Return DigitalTwinState serialised as a backend schema."""
        s = self.get_digital_twin_state()
        return DigitalTwinStateSchema(**s.model_dump())

    # -----------------------------------------------------------------------
    # Simulation control
    # -----------------------------------------------------------------------

    def get_simulation_status(self) -> SimulationState:
        self._sync_sim_time()
        return self._simulation_state

    def start_simulation(self, speed_multiplier: float = 1.0) -> SimulationState:
        """Start, unpause, or pause the simulation."""
        # Ensure twin is initialized
        if not self.twin.initialized:
            self.twin.initialize()

        if speed_multiplier <= 0.0:
            self._simulation_state.running = False
            self._simulation_state.speed_multiplier = 0.0
            self._simulation_state.status_message = "Simulation paused"
        else:
            self._simulation_state.running = True
            self._simulation_state.speed_multiplier = speed_multiplier
            self._simulation_state.status_message = f"Simulation active ({speed_multiplier}x speed)"
        self._sync_sim_time()
        return self._simulation_state

    def reset_simulation(self) -> SimulationState:
        """Reset the Digital Twin to initial conditions."""
        self.twin.reset()
        self.twin.initialize()
        self._simulation_state.running = False
        self._simulation_state.current_sim_time = 0.0
        self._simulation_state.status_message = "Simulation reset. Digital Twin reinitialized."
        self._anomalies.clear()
        self._events.clear()
        return self._simulation_state

    def advance_simulation(self, seconds: float) -> DigitalTwinStateSchema:
        """Fast-forward simulation by N seconds and return final state."""
        if not self.twin.initialized:
            self.twin.initialize()
            self._simulation_state.running = True

        self.twin.advance_time(seconds)
        self._sync_sim_time()
        self._simulation_state.status_message = (
            f"Advanced {seconds:.1f}s → sim_time={self._simulation_state.current_sim_time:.1f}s"
        )
        return self.get_digital_twin_state_schema()

    def tick_simulation(self) -> DigitalTwinStateSchema:
        """Advance simulation by one tick and return state (for background loop use)."""
        if not self.twin.initialized:
            self.twin.initialize()
        self.twin.tick()
        self._sync_sim_time()
        return self.get_digital_twin_state_schema()

    # -----------------------------------------------------------------------
    # Satellite state (translated from Digital Twin)
    # -----------------------------------------------------------------------

    def get_satellite(self) -> Dict[str, Any]:
        """Lightweight satellite summary for the /satellite endpoint."""
        s = self.get_digital_twin_state()
        return {
            "satellite_id": s.spacecraft_id,
            "initialized": self.twin.initialized,
            "mode": s.mission_mode.value,
            "overall_health_pct": s.overall_health_pct,
            "sim_time_s": s.sim_time_s,
            "subsystem_count": 8,
        }

    def get_satellite_state(self) -> SatelliteState:
        """Translate Digital Twin state → backend SatelliteState schema."""
        s = self.get_digital_twin_state()
        mode_map = {
            "INITIALIZING":    SpacecraftMode.INITIALIZING,
            "NORMAL":          SpacecraftMode.NORMAL,
            "PAYLOAD":         SpacecraftMode.PAYLOAD,
            "MANEUVER":        SpacecraftMode.MANEUVER,
            "CONTINGENCY":     SpacecraftMode.CONTINGENCY,
            "SAFE":            SpacecraftMode.SAFE,
            "RECOVERY":        SpacecraftMode.RECOVERY,
            "DECOMMISSIONING": SpacecraftMode.DECOMMISSIONING,
        }
        mode = mode_map.get(s.mission_mode.value, SpacecraftMode.UNINITIALIZED)

        subsystems = {
            "AOCS": SubsystemState(
                name="Attitude & Orbit Control", code="AOCS",
                health_pct=s.aocs.control_authority_pct,
                status=SubsystemStatus.NOMINAL if s.aocs.control_authority_pct > 75 else SubsystemStatus.WARNING,
                metrics={
                    "attitude_error_deg": s.aocs.attitude_error_deg,
                    "rw_speeds_rpm": s.aocs.reaction_wheel_speeds_rpm,
                    "rw_health": s.aocs.reaction_wheel_health,
                }
            ),
            "EPS": SubsystemState(
                name="Electrical Power System", code="EPS",
                health_pct=s.eps.battery_soc_pct,
                status=SubsystemStatus.NOMINAL if s.eps.battery_soc_pct > 30 else SubsystemStatus.WARNING,
                metrics={
                    "battery_soc_pct": s.eps.battery_soc_pct,
                    "battery_voltage_v": s.eps.battery_voltage_v,
                    "solar_power_w": s.eps.solar_power_w,
                    "total_load_w": s.eps.total_load_w,
                }
            ),
            "TCS": SubsystemState(
                name="Thermal Control System", code="TCS",
                health_pct=100.0 if s.thermal.avionics_c < 45 else 50.0,
                status=SubsystemStatus.NOMINAL if s.thermal.avionics_c < 55 else SubsystemStatus.WARNING,
                metrics={
                    "avionics_c": s.thermal.avionics_c,
                    "battery_c": s.thermal.battery_c,
                    "payload_c": s.thermal.payload_c,
                    "rw_deck_c": s.thermal.rw_deck_c,
                }
            ),
            "TTC": SubsystemState(
                name="Telemetry, Tracking & Command", code="TT&C",
                health_pct=100.0 if s.comm.link_state == "TRACKING" else 50.0,
                status=SubsystemStatus.NOMINAL if s.comm.transponder_on else SubsystemStatus.INACTIVE,
                metrics={
                    "link_state": s.comm.link_state,
                    "signal_strength_dbm": s.comm.signal_strength_dbm,
                    "snr_db": s.comm.snr_db,
                    "elevation_deg": s.comm.elevation_deg,
                }
            ),
            "PLD": SubsystemState(
                name="Earth Observation Payload", code="PLD",
                health_pct=100.0 if s.payload.power_state != "DEGRADED" else 30.0,
                status=SubsystemStatus.NOMINAL if s.payload.power_state in ("OFF", "STANDBY", "IMAGING")
                       else SubsystemStatus.WARNING,
                metrics={
                    "power_state": s.payload.power_state,
                    "data_buffer_pct": s.payload.data_buffer_pct,
                    "imaging_active": s.payload.imaging_active,
                }
            ),
            "PROP": SubsystemState(
                name="Mono-propellant Propulsion", code="PROP",
                health_pct=s.propulsion.fuel_pct,
                status=SubsystemStatus.NOMINAL if s.propulsion.fuel_pct > 20 else SubsystemStatus.WARNING,
                metrics={
                    "fuel_pct": s.propulsion.fuel_pct,
                    "fuel_mass_kg": s.propulsion.fuel_mass_kg,
                    "total_burns": s.propulsion.total_burns,
                }
            ),
            "OBC": SubsystemState(
                name="On-Board Computer", code="OBC",
                health_pct=100.0 - s.obc.cpu_load_pct * 0.5,
                status=SubsystemStatus.NOMINAL if not s.obc.fault_flags else SubsystemStatus.WARNING,
                metrics={
                    "cpu_load_pct": s.obc.cpu_load_pct,
                    "memory_used_pct": s.obc.memory_used_pct,
                    "uptime_s": s.obc.uptime_s,
                    "fault_flags": s.obc.fault_flags,
                }
            ),
            "ORBIT": SubsystemState(
                name="Orbit State", code="ORBIT",
                health_pct=100.0,
                status=SubsystemStatus.NOMINAL,
                metrics={
                    "altitude_km": s.orbit.altitude_km,
                    "true_anomaly_deg": s.orbit.true_anomaly_deg,
                    "eclipse": s.orbit.eclipse,
                    "orbital_period_s": s.orbit.orbital_period_s,
                }
            ),
        }

        return SatelliteState(
            satellite_id=s.spacecraft_id,
            initialized=self.twin.initialized,
            mode=mode,
            overall_health_pct=s.overall_health_pct,
            attitude_quaternion=s.aocs.quaternion,
            angular_velocity=s.aocs.angular_velocity_rads,
            altitude_km=s.orbit.altitude_km,
            battery_soc_pct=s.eps.battery_soc_pct,
            subsystems=subsystems,
            last_updated=time.time(),
        )

    def get_latest_telemetry(self) -> Optional[TelemetryPacket]:
        """Translate Digital Twin state → TelemetryPacket for WebSocket broadcast."""
        if not self.twin.initialized:
            return None
        s = self.get_digital_twin_state()
        return TelemetryPacket(
            timestamp=time.time(),
            sequence_id=s.sequence_id,
            spacecraft_mode=s.mission_mode.value,
            metrics={
                # EPS
                "eps.battery_soc_pct":        s.eps.battery_soc_pct,
                "eps.battery_voltage_v":       s.eps.battery_voltage_v,
                "eps.battery_current_a":       s.eps.battery_current_a,
                "eps.solar_power_w":           s.eps.solar_power_w,
                "eps.total_load_w":            s.eps.total_load_w,
                "eps.net_power_w":             s.eps.net_power_w,
                "eps.solar_panel_deploy_pct":  s.eps.solar_panel_deploy_pct,
                # AOCS
                "aocs.quaternion":                s.aocs.quaternion,
                "aocs.angular_velocity_rads":     s.aocs.angular_velocity_rads,
                "aocs.rw_speeds_rpm":             s.aocs.reaction_wheel_speeds_rpm,
                "aocs.rw_health":                 s.aocs.reaction_wheel_health,
                "aocs.gyro_readings_rads":        s.aocs.gyro_readings_rads,
                "aocs.attitude_error_deg":        s.aocs.attitude_error_deg,
                "aocs.control_authority_pct":     s.aocs.control_authority_pct,
                # Thermal
                "tcs.avionics_c":     s.thermal.avionics_c,
                "tcs.battery_c":      s.thermal.battery_c,
                "tcs.payload_c":      s.thermal.payload_c,
                "tcs.rw_deck_c":      s.thermal.rw_deck_c,
                "tcs.solar_px_c":     s.thermal.solar_panel_px_c,
                "tcs.solar_nx_c":     s.thermal.solar_panel_nx_c,
                "tcs.radiator_c":     s.thermal.radiator_c,
                "tcs.obc_c":          s.thermal.obc_c,
                # Comm
                "comm.link_state":             s.comm.link_state,
                "comm.signal_strength_dbm":    s.comm.signal_strength_dbm,
                "comm.snr_db":                 s.comm.snr_db,
                "comm.elevation_deg":          s.comm.elevation_deg,
                "comm.ground_visible":         s.comm.ground_station_visible,
                # Orbit
                "orbit.altitude_km":           s.orbit.altitude_km,
                "orbit.true_anomaly_deg":      s.orbit.true_anomaly_deg,
                "orbit.eclipse":               s.orbit.eclipse,
                "orbit.position_km":           s.orbit.position_km,
                "orbit.velocity_kms":          s.orbit.velocity_kms,
                # Propulsion
                "prop.fuel_pct":               s.propulsion.fuel_pct,
                "prop.fuel_mass_kg":           s.propulsion.fuel_mass_kg,
                "prop.total_dv_ms":            s.propulsion.total_dv_applied_ms,
                # Payload
                "payload.power_state":         s.payload.power_state,
                "payload.data_buffer_pct":     s.payload.data_buffer_pct,
                # OBC
                "obc.cpu_load_pct":            s.obc.cpu_load_pct,
                "obc.memory_used_pct":         s.obc.memory_used_pct,
                "obc.uptime_s":                s.obc.uptime_s,
                "obc.fault_flags":             s.obc.fault_flags,
            },
            active_alert_ids=s.active_events,
        )

    def get_mission_state(self) -> MissionState:
        """Translate Digital Twin state → MissionState."""
        s = self.get_digital_twin_state()
        clock_s = int(s.sim_time_s)
        days    = clock_s // 86400
        hours   = (clock_s % 86400) // 3600
        minutes = (clock_s % 3600) // 60
        seconds = clock_s % 60
        met_fmt = f"T+ {days:02d}d {hours:02d}h {minutes:02d}m {seconds:02d}s"
        return MissionState(
            spacecraft_name=s.spacecraft_id,
            met_seconds=s.sim_time_s,
            met_formatted=met_fmt,
            orbit_phase=f"LEO SSO {s.orbit.altitude_km:.0f} km",
            ground_station_link=s.comm.link_state,
            eclipse_state="ECLIPSE" if s.orbit.eclipse else "DAYLIGHT",
            mode=s.mission_mode.value,
            active_anomalies_count=len(s.active_events),
        )

    def get_anomalies(self, include_resolved: bool = True) -> List[Anomaly]:
        if include_resolved:
            return self._anomalies
        return [a for a in self._anomalies if not a.resolved]

    def get_fdir_status(self) -> Dict[str, Any]:
        return {
            "tier": "LEVEL_1",
            "active_actions_count": len([a for a in self._fdir_actions
                                         if a.status != FDIRStatusEnum.RECOVERY_VERIFIED]),
            "fdir_actions": self._fdir_actions,
            "guardrails_active": True,
            "autonomous_execution_enabled": True
        }

    # -----------------------------------------------------------------------
    # Command dispatch
    # -----------------------------------------------------------------------

    def dispatch_command(self, cmd: Command) -> CommandResult:
        """Forward command to the Digital Twin and return result."""
        command_dict = {
            "command_id": cmd.command_id,
            "params": cmd.parameters or {},
        }
        result_dict = self.twin.apply_command(command_dict)

        result = CommandResult(
            command_id=cmd.command_id,
            success=result_dict.get("success", False),
            message=result_dict.get("message", ""),
            execution_timestamp=time.time(),
            state_change_summary=result_dict.get("state_delta", {
                "target_subsystem": cmd.target_subsystem,
                "status": "COMMAND_EXECUTED" if result_dict.get("success") else "COMMAND_FAILED"
            })
        )
        self._command_history.append(result)

        # Log command execution to Mission Knowledge Base
        from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService
        telem = self.get_latest_telemetry()
        MissionKnowledgeBaseService.add_record(
            event_type="COMMAND_RESULT",
            subsystem=cmd.target_subsystem or "SYSTEM",
            component="OBC",
            severity="NOMINAL" if result.success else "HIGH",
            outcome="EXECUTED" if result.success else "FAILED",
            title=f"Command Dispatched: {cmd.command_id}",
            description=result.message,
            details={"params": cmd.parameters, "state_change": result.state_change_summary},
            telemetry_snapshot=telem.metrics if telem else {},
        )
        return result

    def dispatch_command_dict(self, command_dict: dict) -> dict:
        """Forward raw dict command from WebSocket to the Digital Twin."""
        cmd_id = command_dict.get("command_id") or command_dict.get("command") or ""
        params = command_dict.get("params") or command_dict.get("parameters") or {}
        res = self.twin.apply_command({"command_id": cmd_id, "params": params})

        result = CommandResult(
            command_id=cmd_id,
            success=res.get("success", False),
            message=res.get("message", ""),
            execution_timestamp=time.time(),
            state_change_summary=res.get("state_delta")
        )
        self._command_history.append(result)

        # Log command dict to Knowledge Base
        from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService
        telem = self.get_latest_telemetry()
        MissionKnowledgeBaseService.add_record(
            event_type="COMMAND",
            subsystem="SYSTEM",
            component="OBC",
            outcome="EXECUTED" if res.get("success") else "FAILED",
            title=f"Command Dispatched: {cmd_id}",
            description=res.get("message", ""),
            details={"params": params},
            telemetry_snapshot=telem.metrics if telem else {},
        )
        return {
            "command_id": cmd_id,
            "success": res.get("success", False),
            "message": res.get("message", ""),
            "execution_timestamp": time.time(),
            "state_change_summary": res.get("state_delta"),
        }

    def select_scenario(self, scenario_id: str) -> dict:
        """Reset Digital Twin and load named scenario."""
        from simulation.scenarios.registry import instantiate_scenario
        scenario = instantiate_scenario(scenario_id)
        self.reset_simulation()
        self.twin.set_scenario(scenario)
        self._current_scenario_id = scenario_id

        # Log scenario load to Knowledge Base
        from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService
        MissionKnowledgeBaseService.add_record(
            event_type="SIMULATION_RUN",
            subsystem="SIMULATION",
            component="CORE_ENGINE",
            title=f"Simulation Scenario Loaded: {scenario.name}",
            description=f"Loaded scenario {scenario_id} into Digital Twin.",
            details={"scenario_id": scenario_id},
        )
        return {
            "success": True,
            "scenario_id": scenario_id,
            "message": f"Scenario '{scenario.name}' loaded successfully into Digital Twin.",
        }

    def get_current_scenario(self) -> dict:
        """Return currently active simulation scenario ID and details."""
        sim_time = self.twin.sim_time_s if self._twin else 0.0
        return {
            "current_scenario_id": self._current_scenario_id,
            "sim_time_s": sim_time,
            "running": self._simulation_state.running,
        }

    def inject_fault(
        self,
        subsystem: str,
        component: str,
        fault_type: str,
        severity: str = "HIGH",
        start_time_s: float = 0.0,
    ) -> dict:
        """Inject interactive operator fault directly into Digital Twin physics."""
        fault_id = self.twin.inject_custom_fault(
            subsystem=subsystem,
            component=component,
            fault_type=fault_type,
            severity=severity,
            start_time_s=start_time_s,
        )
        self._current_scenario_id = f"FAULT_{subsystem}_{component}"

        # Log fault injection to Knowledge Base
        from backend.app.services.knowledge_base_service import MissionKnowledgeBaseService
        telem = self.get_latest_telemetry()
        MissionKnowledgeBaseService.add_record(
            event_type="FAULT",
            subsystem=subsystem,
            component=component,
            fault_type=fault_type,
            severity=severity,
            outcome="ACTIVE",
            title=f"Fault Injected: {fault_type} on {component}",
            description=f"Injected fault {fault_type} into {subsystem}/{component} at t={start_time_s}s.",
            details={"fault_id": fault_id, "start_time_s": start_time_s},
            telemetry_snapshot=telem.metrics if telem else {},
        )
        return {
            "success": True,
            "fault_id": fault_id,
            "message": f"Fault '{fault_type}' injected into {subsystem}/{component} at t={start_time_s}s.",
        }

    def clear_faults(self) -> dict:
        """Clear active faults on Digital Twin."""
        from simulation.scenarios.nominal import NominalScenario
        self.twin.set_scenario(NominalScenario())
        self._current_scenario_id = "NORMAL_MISSION"
        return {"success": True, "message": "All faults cleared; restored NominalScenario."}

    # -----------------------------------------------------------------------
    # Private helpers
    # -----------------------------------------------------------------------

    def _sync_sim_time(self) -> None:
        """Sync simulation time from the Digital Twin to SimulationState."""
        if self._twin is not None:
            self._simulation_state.current_sim_time = self._twin.sim_time_s


# Singleton StateStore instance
state_store = StateStore()
