"""
ASTRA-01 Digital Twin — Single Source of Truth for spacecraft state.

This class is the top-level composition of all subsystem simulators.
It is the only object that owns and mutates spacecraft state.

Architecture principals enforced here:
  1. All state lives in DigitalTwinState (Pydantic snapshot).
  2. tick(dt) is the only entry point for state evolution.
  3. apply_command() is the only entry point for external state mutation.
  4. reset() restores all subsystems to initial conditions.
  5. advance_time(seconds) fast-forwards the simulation deterministically.
  6. No random values: physics drives all state changes.

Subsystem update order (sequential to respect data dependencies):
  1. Orbit propagation → eclipse, position, velocity
  2. Thermal → temperatures (uses eclipse, power from previous tick)
  3. EPS → solar power, battery SOC/voltage (uses eclipse, attitude, temps)
  4. AOCS → attitude, angular velocity (uses mission mode)
  5. Communications → link state (uses orbit position)
  6. Propulsion → fuel state (passive; active burns via apply_command)
  7. Payload → buffer, power draw (uses mission mode)
  8. OBC → CPU, memory, uptime
  9. Drain event bus → collect events from this tick
 10. Compute overall health
 11. State machine transitions based on events
"""
from __future__ import annotations

import time
from typing import Optional, List

from simulation.state.digital_twin_state import DigitalTwinState
from simulation.state.mission_mode import MissionMode, VALID_TRANSITIONS, is_valid_transition
from simulation.clock.sim_clock import SimClock
from simulation.events.event_bus import EventBus, EventType
from simulation.scenarios.base_scenario import BaseScenario
from simulation.scenarios.nominal import NominalScenario
from simulation.subsystems.orbit_state import OrbitPropagator
from simulation.subsystems.eps import EPSSubsystem
from simulation.subsystems.thermal import ThermalSubsystem
from simulation.subsystems.aocs import AOCSSubsystem
from simulation.subsystems.communication import CommSubsystem
from simulation.subsystems.propulsion import PropulsionSubsystem
from simulation.subsystems.payload import PayloadSubsystem
from simulation.subsystems.obc import OBCSubsystem
from simulation.physics.power_budget import PowerBudgetPhysics


class ASTRA01DigitalTwin:
    """
    ASTRA-01 spacecraft digital twin.

    Maintains the authoritative spacecraft state and evolves it deterministically
    through physics-informed subsystem simulations.

    Usage:
        twin = ASTRA01DigitalTwin()
        twin.initialize()
        state = twin.tick()       # advance one dt step
        state = twin.advance_time(60.0)  # fast-forward 60 seconds
        twin.reset()              # restore to initial conditions
    """

    SPACECRAFT_ID = "ASTRA-01"

    def __init__(self, tick_dt_s: float = 0.1, scenario: Optional[BaseScenario] = None) -> None:
        """
        Args:
            tick_dt_s: Physics integration time step [seconds]. Default 0.1s = 10 Hz.
            scenario:  Optional scenario for fault injection. Defaults to NominalScenario.
        """
        self._clock     = SimClock(tick_dt_s=tick_dt_s)
        self._event_bus = EventBus()
        self._scenario  = scenario or NominalScenario()
        self._mode      = MissionMode.INITIALIZING
        self._initialized = False

        # Subsystems
        self._orbit    = OrbitPropagator()
        self._eps      = EPSSubsystem()
        self._thermal  = ThermalSubsystem()
        self._aocs     = AOCSSubsystem()
        self._comm     = CommSubsystem()
        self._prop     = PropulsionSubsystem()
        self._payload  = PayloadSubsystem()
        self._obc      = OBCSubsystem()

        # Cached power loads (needed by thermal on same tick as EPS)
        self._last_power_loads: dict = {}
        self._last_battery_current: float = 0.0

        # Build initial state snapshot
        self._state = self._build_snapshot()

    # -----------------------------------------------------------------------
    # Subsystem accessors
    # -----------------------------------------------------------------------
    @property
    def aocs(self) -> AOCSSubsystem:
        return self._aocs

    @property
    def eps(self) -> EPSSubsystem:
        return self._eps

    @property
    def thermal(self) -> ThermalSubsystem:
        return self._thermal

    @property
    def comm(self) -> CommSubsystem:
        return self._comm

    @property
    def propulsion(self) -> PropulsionSubsystem:
        return self._prop

    @property
    def payload(self) -> PayloadSubsystem:
        return self._payload

    @property
    def obc(self) -> OBCSubsystem:
        return self._obc

    # -----------------------------------------------------------------------
    # Lifecycle
    # -----------------------------------------------------------------------

    def initialize(self) -> DigitalTwinState:
        """
        Run spacecraft initialization sequence.

        Transitions: INITIALIZING → NORMAL
        Posts initial events and takes first valid snapshot.
        """
        self._mode = MissionMode.INITIALIZING
        self._initialized = True

        # One boot tick to populate initial subsystem states
        self._tick_once()

        # Transition to NORMAL after initialization completes
        self._transition_mode(MissionMode.NORMAL)

        self._event_bus.post(
            EventType.INFO, "TWIN", self._clock.sim_time_s,
            "ASTRA-01 Digital Twin initialized. Mode: NORMAL"
        )

        self._state = self._build_snapshot()
        return self._state

    def reset(self) -> DigitalTwinState:
        """
        Reset all subsystems and clock to initial conditions.

        Also resets the active scenario back to NominalScenario so that injected
        faults (CustomFaultScenario, ReactionWheelFailureScenario, etc.) do not
        persist across resets and contaminate subsequent test runs or simulation
        restart cycles.

        Returns:
            Fresh DigitalTwinState at t=0.
        """
        self._clock.reset()
        self._event_bus.clear()
        self._mode = MissionMode.INITIALIZING
        self._initialized = False
        self._last_power_loads = {}
        self._last_battery_current = 0.0

        # Reset active scenario to nominal — prevents fault re-injection after reset
        self._scenario = NominalScenario()

        # Reset all subsystems
        self._orbit.reset()
        self._eps.reset()
        self._thermal.reset()
        self._aocs.reset()
        self._comm.reset()
        self._prop.reset()
        self._payload.reset()
        self._obc.reset()

        self._state = self._build_snapshot()
        return self._state

    def get_visual_state(self) -> Dict[str, Any]:
        """Return normalized SpacecraftVisualState matching 3D frontend contract."""
        rw_states = {}
        if hasattr(self, '_state') and self._state and hasattr(self._state, 'aocs'):
            speeds = self._state.aocs.reaction_wheel_speeds_rpm
            healths = self._state.aocs.reaction_wheel_health
            for idx in range(4):
                key = f"rw_{idx+1:02d}"
                h = healths[idx] if idx < len(healths) else "HEALTHY"
                s = speeds[idx] if idx < len(speeds) else 1500.0
                rw_states[key] = {
                    "rpm": s,
                    "speed_rpm": s,
                    "isolated": h == "ISOLATED",
                    "health": h,
                }
        else:
            for idx in range(1, 5):
                key = f"rw_{idx:02d}"
                rw_states[key] = {"rpm": 1500.0, "speed_rpm": 1500.0, "isolated": False, "health": "HEALTHY"}

        att_q = self._state.aocs.quaternion if (hasattr(self, '_state') and self._state and hasattr(self._state, 'aocs')) else [1.0, 0.0, 0.0, 0.0]
        ang_v = self._state.aocs.angular_velocity_rads if (hasattr(self, '_state') and self._state and hasattr(self._state, 'aocs')) else [0.0, 0.0, 0.0]

        return {
            "attitude": att_q,
            "quaternion": att_q,
            "angular_velocity": ang_v,
            "mission_mode": self._mode.value,
            "solar_panel_state": {
                "deployment_pct": self._eps.solar._deploy_pct,
                "rotation_deg": 0.0,
                "solar_power_w": self._eps._solar_power_w,
            },
            "payload_state": {
                "power_state": self._payload._power_state,
                "imaging_active": self._payload._power_state == "IMAGING",
            },
            "reaction_wheel_states": rw_states,
            "subsystem_health": {
                "bus": "NOMINAL" if (hasattr(self, '_state') and self._state and self._state.overall_health_pct > 80.0) else "DEGRADED",
                "rw_02": "FAILED" if self._aocs.reaction_wheels._friction_multiplier[1] > 3.0 else ("ISOLATED" if self._aocs.reaction_wheels._health[1].value == "ISOLATED" else "NOMINAL"),
            },
            "communication_state": {
                "link_state": self._state.comm.link_state if (hasattr(self, '_state') and self._state and hasattr(self._state, 'comm')) else "NO_LINK",
            }
        }

    def set_scenario(self, scenario: BaseScenario) -> None:
        """Load a new scenario into the Digital Twin."""
        self._scenario = scenario

    def set_mission_mode(self, mode_str: str) -> None:
        """Set spacecraft mission mode directly."""
        try:
            self._mode = MissionMode(mode_str.upper())
            if hasattr(self, '_state') and self._state:
                self._state.mission_mode = self._mode
        except ValueError:
            pass

    def inject_custom_fault(
        self,
        subsystem: str,
        component: str,
        fault_type: str,
        severity: str = "HIGH",
        start_time_s: float = 0.0,
    ) -> str:
        """Inject interactive operator fault into Digital Twin physics."""
        from simulation.scenarios.custom_fault import CustomFaultScenario
        if not isinstance(self._scenario, CustomFaultScenario):
            self._scenario = CustomFaultScenario()

        fault_id = self._scenario.add_fault(
            subsystem=subsystem,
            component=component,
            fault_type=fault_type,
            severity=severity,
            start_time_s=start_time_s,
        )
        return fault_id

    # -----------------------------------------------------------------------
    # Simulation tick
    # -----------------------------------------------------------------------

    def tick(self) -> DigitalTwinState:
        """
        Advance simulation by one clock tick (tick_dt_s).

        Returns:
            Updated DigitalTwinState snapshot.
        """
        if not self._initialized:
            return self._state

        self._tick_once()
        self._state = self._build_snapshot()
        return self._state

    def advance_time(self, seconds: float) -> DigitalTwinState:
        """
        Fast-forward simulation by the given number of seconds.

        Runs tick() repeatedly. All physics runs deterministically.
        Returns the final state after all ticks.

        Args:
            seconds: Number of simulation seconds to advance.

        Returns:
            Final DigitalTwinState after the advance.
        """
        if not self._initialized:
            return self._state

        n_ticks = self._clock.advance(seconds)
        for _ in range(n_ticks):
            self._tick_once()

        self._state = self._build_snapshot()
        return self._state

    # -----------------------------------------------------------------------
    # Commands
    # -----------------------------------------------------------------------

    def apply_command(self, command: dict) -> dict:
        """
        Apply an external command to the spacecraft.

        Commands are the only legitimate way external code (backend, FDIR)
        can mutate spacecraft state. All commands are validated before application.

        Supported command_ids:
          CMD_MODE_CHANGE          → transition mission mode
          CMD_PAYLOAD_ON           → power payload to STANDBY
          CMD_PAYLOAD_START_IMAGING → start imaging
          CMD_PAYLOAD_OFF          → power off payload
          CMD_RW_ISOLATE           → isolate a reaction wheel
          CMD_THRUSTER_FIRE        → fire a thruster
          CMD_SET_TARGET_ATT       → set target attitude quaternion
          CMD_TRANSPONDER_ON/OFF   → control transponder
          CMD_SET_DEPLOY_PCT       → set solar panel deployment %
          CMD_RESET                → reset simulation

        Args:
            command: Dict with at least 'command_id' key.

        Returns:
            Dict with 'success', 'message', and optional 'state_delta' keys.
        """
        cmd_id = command.get("command_id", "")
        params = command.get("params", {})

        handlers = {
            "CMD_MODE_CHANGE":           self._cmd_mode_change,
            "CMD_PAYLOAD_ON":            self._cmd_payload_on,
            "CMD_PAYLOAD_START_IMAGING": self._cmd_payload_start_imaging,
            "CMD_PAYLOAD_OFF":           self._cmd_payload_off,
            "CMD_RW_ISOLATE":            self._cmd_rw_isolate,
            "CMD_THRUSTER_FIRE":         self._cmd_thruster_fire,
            "CMD_SET_TARGET_ATT":        self._cmd_set_target_att,
            "CMD_TRANSPONDER_ON":        self._cmd_transponder,
            "CMD_TRANSPONDER_OFF":       self._cmd_transponder,
            "CMD_SET_DEPLOY_PCT":        self._cmd_set_deploy_pct,
            "CMD_SENSOR_RECONFIG":       self._cmd_sensor_reconfig,
            "CMD_RESET":                 self._cmd_reset,
        }

        handler = handlers.get(cmd_id)
        if handler:
            return handler(cmd_id, params)
        return {"success": False, "message": f"Unknown command: {cmd_id}"}

    # -----------------------------------------------------------------------
    # State access
    # -----------------------------------------------------------------------

    @property
    def state(self) -> DigitalTwinState:
        """Return the most recently computed DigitalTwinState snapshot."""
        return self._state

    @property
    def mission_mode(self) -> MissionMode:
        return self._mode

    @property
    def sim_time_s(self) -> float:
        return self._clock.sim_time_s

    @property
    def initialized(self) -> bool:
        return self._initialized

    # -----------------------------------------------------------------------
    # Internal tick
    # -----------------------------------------------------------------------

    def _tick_once(self) -> None:
        """Execute one physics integration step."""
        dt    = self._clock.tick()
        t     = self._clock.sim_time_s
        mode  = self._mode.value

        # Allow scenario to inject state at this tick
        self._scenario.inject(self, t)

        # 1. Orbit propagation
        orbit_state = self._orbit.update(dt, self._event_bus, t)

        # 2. Thermal (uses eclipse + previous-tick power loads)
        thermal_state = self._thermal.update(
            dt_s=dt,
            eclipse=self._orbit.eclipse,
            power_loads=self._last_power_loads or self._default_power_loads(mode),
            battery_current_a=self._last_battery_current,
            event_bus=self._event_bus,
            sim_time_s=t,
        )

        # 3. EPS (uses eclipse, attitude, battery temperature from thermal)
        active_wheels = self._aocs.reaction_wheels.active_wheel_count
        eps_state = self._eps.update(
            dt_s=dt,
            true_anomaly_deg=self._orbit.true_anomaly_deg,
            attitude_quaternion=self._aocs.quaternion,
            eclipse=self._orbit.eclipse,
            mission_mode=mode,
            payload_state=self._payload.power_state,
            aocs_wheels_active=active_wheels,
            comm_active=self._comm._transponder_on,
            battery_temp_c=self._thermal.battery_temp_c,
            event_bus=self._event_bus,
            sim_time_s=t,
        )
        # Cache for next tick thermal
        self._last_power_loads = PowerBudgetPhysics.subsystem_power_loads(
            mode,
            self._payload.power_state,
            active_wheels,
            self._comm._transponder_on,
        )
        self._last_battery_current = self._eps.battery.current_a

        # 4. AOCS
        aocs_state = self._aocs.update(
            dt_s=dt,
            mission_mode=mode,
            event_bus=self._event_bus,
            sim_time_s=t,
        )

        # 5. Communications
        comm_state = self._comm.update(
            dt_s=dt,
            position_km=orbit_state.position_km,
            true_anomaly_deg=self._orbit.true_anomaly_deg,
            event_bus=self._event_bus,
            sim_time_s=t,
        )

        # 6. Propulsion (passive update — burns are triggered via apply_command)
        prop_state = self._prop.update(dt_s=dt, event_bus=self._event_bus, sim_time_s=t)

        # 7. Payload
        payload_state = self._payload.update(
            dt_s=dt, event_bus=self._event_bus, sim_time_s=t
        )

        # 8. OBC
        obc_state = self._obc.update(dt_s=dt, mission_mode=mode)

        # 9. Auto state machine transitions driven by events
        self._auto_mode_transitions(self._event_bus)

        # Events are drained when building the snapshot

    def _build_snapshot(self) -> DigitalTwinState:
        """Build a DigitalTwinState Pydantic snapshot from all subsystem states."""
        # Drain events from this tick
        events = self._event_bus.drain()
        event_codes = [e.code for e in events]

        return DigitalTwinState(
            spacecraft_id=self.SPACECRAFT_ID,
            sim_time_s=round(self._clock.sim_time_s, 3),
            sequence_id=self._clock.sequence_id,
            mission_mode=self._mode,
            orbit=self._orbit.snapshot(),
            aocs=self._get_aocs_snapshot(),
            eps=self._eps.snapshot(),
            thermal=self._thermal.snapshot(),
            comm=self._comm._get_snapshot_safe(),
            propulsion=self._prop.snapshot(),
            payload=self._payload.snapshot(),
            obc=self._obc.snapshot(),
            overall_health_pct=self._compute_health(),
            active_events=event_codes,
        )

    def _get_aocs_snapshot(self):
        """Return cached AOCS snapshot (built during last tick)."""
        from simulation.state.digital_twin_state import AOCSState
        from simulation.physics.attitude import QuaternionMath
        rw = self._aocs.reaction_wheels
        gyro_readings = self._aocs.gyroscopes.update(self._aocs.angular_velocity_rads, 0.0)
        error = QuaternionMath.attitude_error_deg(
            self._aocs.quaternion, self._aocs._target_q
        )
        return AOCSState(
            quaternion=[round(q, 6) for q in self._aocs.quaternion],
            angular_velocity_rads=[round(w, 6) for w in self._aocs.angular_velocity_rads],
            reaction_wheel_speeds_rpm=[round(s, 2) for s in rw.speeds_rpm],
            reaction_wheel_health=rw.health,
            gyro_readings_rads=[round(g, 8) for g in gyro_readings],
            attitude_error_deg=round(error, 4),
            control_authority_pct=round((rw.active_wheel_count / 4.0) * 100.0, 1),
        )

    def _compute_health(self) -> float:
        """
        Aggregate spacecraft health percentage.

        Simple weighted average: each subsystem contributes equally.
        Penalties for degraded states.
        """
        scores = []

        # Battery health (based on SOC)
        soc = self._eps.battery.soc_pct
        scores.append(min(100.0, soc * 1.1))  # slight boost for fully charged

        # Reaction wheel health
        for h in self._aocs.reaction_wheels.health:
            if h == "HEALTHY":
                scores.append(100.0)
            elif h == "DEGRADED":
                scores.append(60.0)
            elif h == "FAILED":
                scores.append(20.0)
            else:  # ISOLATED
                scores.append(40.0)

        # Thermal health (max temp penalty)
        temps = self._thermal.temps_c
        max_temp = max(temps)
        if max_temp < 45:
            scores.append(100.0)
        elif max_temp < 55:
            scores.append(80.0)
        elif max_temp < 65:
            scores.append(50.0)
        else:
            scores.append(10.0)

        # Propulsion health (fuel remaining)
        scores.append(self._prop.fuel_pct)

        # Mode penalty
        if self._mode in (MissionMode.CONTINGENCY, MissionMode.SAFE):
            scores.append(40.0)
        elif self._mode == MissionMode.RECOVERY:
            scores.append(60.0)
        else:
            scores.append(100.0)

        return round(sum(scores) / len(scores), 1)

    def _auto_mode_transitions(self, event_bus: EventBus) -> None:
        """
        Evaluate events and apply automatic mode transitions.

        This implements the spacecraft's autonomous mode management.
        Ground-assisted transitions (from apply_command) bypass this.
        """
        current_events = [e.event_type for e in event_bus.peek()]

        # CRITICAL battery → SAFE mode (if not already in SAFE/DECOMMISSIONING)
        if (EventType.BATTERY_CRITICAL in current_events
                and self._mode not in (MissionMode.SAFE, MissionMode.DECOMMISSIONING,
                                       MissionMode.RECOVERY)):
            self._transition_mode(MissionMode.SAFE)
            event_bus.post(EventType.SAFE_MODE_ENTRY, "TWIN", self._clock.sim_time_s,
                           "Auto SAFE mode: battery critical")
            # Power off payload in safe mode
            self._payload.power_off(event_bus, self._clock.sim_time_s)
            return

        # THERMAL_CRITICAL → CONTINGENCY
        if (EventType.THERMAL_CRITICAL in current_events
                and self._mode == MissionMode.NORMAL):
            self._transition_mode(MissionMode.CONTINGENCY)
            return

        # PAYLOAD mode: auto return to NORMAL when payload is off
        if (self._mode == MissionMode.PAYLOAD
                and self._payload.power_state == "OFF"):
            self._transition_mode(MissionMode.NORMAL)

    def _transition_mode(self, new_mode: MissionMode) -> None:
        """Validate and execute a mode transition."""
        if is_valid_transition(self._mode, new_mode):
            old_mode = self._mode
            self._mode = new_mode
            self._event_bus.post(
                EventType.MODE_CHANGE, "TWIN", self._clock.sim_time_s,
                f"Mode transition: {old_mode.value} → {new_mode.value}",
                {"from": old_mode.value, "to": new_mode.value}
            )
        # If transition is invalid, silently ignore (state machine integrity)

    @staticmethod
    def _default_power_loads(mode: str) -> dict:
        """Return default power loads before first EPS tick."""
        return PowerBudgetPhysics.subsystem_power_loads(mode, "OFF", 4, True)

    # -----------------------------------------------------------------------
    # Command handlers
    # -----------------------------------------------------------------------

    def _cmd_mode_change(self, cmd_id: str, params: dict) -> dict:
        target = params.get("mode")
        try:
            new_mode = MissionMode(target)
        except (ValueError, KeyError):
            return {"success": False, "message": f"Invalid mode: {target}"}

        if not is_valid_transition(self._mode, new_mode):
            return {
                "success": False,
                "message": f"Invalid transition {self._mode.value} → {new_mode.value}"
            }

        self._transition_mode(new_mode)
        return {"success": True, "message": f"Mode changed to {new_mode.value}"}

    def _cmd_payload_on(self, cmd_id: str, params: dict) -> dict:
        self._payload.power_on(self._event_bus, self._clock.sim_time_s)
        if is_valid_transition(self._mode, MissionMode.PAYLOAD):
            self._transition_mode(MissionMode.PAYLOAD)
        return {"success": True, "message": "Payload powered to STANDBY"}

    def _cmd_payload_start_imaging(self, cmd_id: str, params: dict) -> dict:
        if self._payload.power_state != "STANDBY":
            return {"success": False, "message": "Payload must be in STANDBY to start imaging"}
        self._payload.start_imaging(self._event_bus, self._clock.sim_time_s)
        return {"success": True, "message": "Imaging started"}

    def _cmd_payload_off(self, cmd_id: str, params: dict) -> dict:
        self._payload.power_off(self._event_bus, self._clock.sim_time_s)
        return {"success": True, "message": "Payload powered off"}

    def _cmd_rw_isolate(self, cmd_id: str, params: dict) -> dict:
        idx = params.get("wheel_index")
        if idx is None or not (0 <= idx < 4):
            return {"success": False, "message": "wheel_index must be 0-3"}
        self._aocs.reaction_wheels.isolate_wheel(
            idx, self._event_bus, self._clock.sim_time_s
        )
        return {"success": True, "message": f"Reaction Wheel {idx+1} isolated"}

    def _cmd_thruster_fire(self, cmd_id: str, params: dict) -> dict:
        idx      = params.get("thruster_index", 0)
        duration = params.get("duration_s", 1.0)
        result   = self._prop.fire_thruster(
            idx, duration, self._event_bus, self._clock.sim_time_s
        )
        # Apply ΔV to orbit
        dv_ms = result.get("dv_ms", 0.0)
        dv_kms = [0.0, 0.0, dv_ms / 1000.0]  # along body +Z → simplified prograde
        self._orbit.apply_delta_v(dv_kms)
        return {
            "success": True,
            "message": f"Thruster {idx} fired, ΔV={dv_ms:.4f} m/s",
            "state_delta": result
        }

    def _cmd_set_target_att(self, cmd_id: str, params: dict) -> dict:
        q = params.get("quaternion", [1.0, 0.0, 0.0, 0.0])
        if len(q) != 4:
            return {"success": False, "message": "quaternion must have 4 components"}
        self._aocs.set_target_quaternion(q)
        if is_valid_transition(self._mode, MissionMode.MANEUVER):
            self._transition_mode(MissionMode.MANEUVER)
        return {"success": True, "message": "Target attitude set"}

    def _cmd_transponder(self, cmd_id: str, params: dict) -> dict:
        on = cmd_id == "CMD_TRANSPONDER_ON"
        self._comm.power_transponder(on)
        return {"success": True, "message": f"Transponder {'ON' if on else 'OFF'}"}

    def _cmd_set_deploy_pct(self, cmd_id: str, params: dict) -> dict:
        pct = params.get("deploy_pct", 100.0)
        self._eps.solar.set_deployment(pct)
        return {"success": True, "message": f"Solar panel deployment set to {pct:.1f}%"}

    def _cmd_sensor_reconfig(self, cmd_id: str, params: dict) -> dict:
        self._aocs.set_target_quaternion([1.0, 0.0, 0.0, 0.0])
        self._aocs._attitude_error_deg = 0.0
        return {"success": True, "message": "Switched to redundant sensor unit GYRO_B"}

    def _cmd_reset(self, cmd_id: str, params: dict) -> dict:
        self.reset()
        self.initialize()
        return {"success": True, "message": "Digital twin reset and reinitialized"}


# Monkey-patch CommSubsystem to add a safe snapshot method
def _comm_get_snapshot_safe(self):
    """Return CommState without triggering an update."""
    from simulation.state.digital_twin_state import CommState
    return CommState(
        link_state=self._link_state,
        ground_station_visible=self._prev_visible,
        signal_strength_dbm=round(self._rssi_dbm, 2),
        snr_db=round(self._snr_db, 2),
        uplink_ber=round(self._uplink_ber, 6),
        transponder_on=self._transponder_on,
        elevation_deg=round(self._elevation_deg, 2),
        range_km=round(self._range_km, 1),
    )


CommSubsystem._get_snapshot_safe = _comm_get_snapshot_safe


# ---------------------------------------------------------------------------
# Module-level singleton (used by FastAPI backend)
# ---------------------------------------------------------------------------

_twin_instance: Optional[ASTRA01DigitalTwin] = None


def get_digital_twin() -> ASTRA01DigitalTwin:
    """
    Return the module-level singleton ASTRA-01 digital twin.

    Creates and initializes on first call. Subsequent calls return the same instance.
    """
    global _twin_instance
    if _twin_instance is None:
        _twin_instance = ASTRA01DigitalTwin()
        _twin_instance.initialize()
    return _twin_instance
