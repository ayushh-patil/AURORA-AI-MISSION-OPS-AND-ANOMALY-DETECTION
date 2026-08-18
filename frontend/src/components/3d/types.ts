import { TelemetryPacket } from '../../lib/types';

export type ComponentHealthState = 'NOMINAL' | 'WARNING' | 'CRITICAL' | 'ISOLATED';

export type ComponentId =
  | 'bus'
  | 'solar_left'
  | 'solar_right'
  | 'antenna'
  | 'payload'
  | 'rw_01'
  | 'rw_02'
  | 'rw_03'
  | 'rw_04'
  | 'gyro_indicator'
  | 'thruster_01';

export interface SpacecraftVisualState {
  timestamp: string;
  sim_time_s: number;
  quaternion: [number, number, number, number]; // [w, x, y, z]
  attitudeEuler: { pitch: number; roll: number; yaw: number };
  angular_velocity: number;
  mission_mode: string;
  solar_panel_state: {
    deployment_pct: number;
    rotation_deg: number;
    solar_power_w: number;
  };
  payload_state: {
    power_state: string; // OFF | STANDBY | IMAGING | DEGRADED
    data_buffer_pct: number;
    imaging_active: boolean;
    power_draw_w: number;
  };
  reaction_wheel_states: {
    speeds_rpm: [number, number, number, number];
    health: [string, string, string, string]; // HEALTHY | DEGRADED | FAILED | ISOLATED
  };
  thruster_states: {
    firing: boolean;
    thruster_status: string;
    fuel_pct: number;
  };
  subsystem_health: Record<ComponentId, ComponentHealthState>;
  active_faults: string[];
  current_command: string;
  communication_state: {
    link_state: string;
    signal_strength_dbm: number;
    snr_db: number;
    ground_station_visible: boolean;
    uplink_status: string;
    downlink_status: string;
  };
  autonomy_status: string;
}

export function mapHealthState(rawHealth: string): ComponentHealthState {
  const h = (rawHealth || '').toUpperCase();
  if (h === 'ISOLATED') return 'ISOLATED';
  if (h === 'FAILED' || h === 'FAULT' || h === 'CRITICAL') return 'CRITICAL';
  if (h === 'DEGRADED' || h === 'WARNING') return 'WARNING';
  return 'NOMINAL';
}

export function quaternionToEuler(w: number, x: number, y: number, z: number): { pitch: number; roll: number; yaw: number } {
  // Roll (x-axis rotation)
  const sinr_cosp = 2 * (w * x + y * z);
  const cosr_cosp = 1 - 2 * (x * x + y * y);
  const roll = Math.atan2(sinr_cosp, cosr_cosp);

  // Pitch (y-axis rotation)
  const sinp = 2 * (w * y - z * x);
  let pitch = 0;
  if (Math.abs(sinp) >= 1) {
    pitch = (Math.sign(sinp) * Math.PI) / 2;
  } else {
    pitch = Math.asin(sinp);
  }

  // Yaw (z-axis rotation)
  const siny_cosp = 2 * (w * z + x * y);
  const cosy_cosp = 1 - 2 * (y * y + z * z);
  const yaw = Math.atan2(siny_cosp, cosy_cosp);

  return {
    pitch: (pitch * 180) / Math.PI,
    roll: (roll * 180) / Math.PI,
    yaw: (yaw * 180) / Math.PI,
  };
}

export function telemetryToVisualState(
  telemetry: TelemetryPacket | null,
  currentCommand: string = 'NONE',
  autonomyStatus: string = 'CONDITIONAL'
): SpacecraftVisualState {
  if (!telemetry) {
    return {
      timestamp: new Date().toISOString(),
      sim_time_s: 0,
      quaternion: [1, 0, 0, 0],
      attitudeEuler: { pitch: 0, roll: 0, yaw: 0 },
      angular_velocity: 0,
      mission_mode: 'INITIALIZING',
      solar_panel_state: { deployment_pct: 100, rotation_deg: 0, solar_power_w: 140 },
      payload_state: { power_state: 'OFF', data_buffer_pct: 0, imaging_active: false, power_draw_w: 0 },
      reaction_wheel_states: {
        speeds_rpm: [1500, 1500, 1500, 1500],
        health: ['HEALTHY', 'HEALTHY', 'HEALTHY', 'HEALTHY'],
      },
      thruster_states: { firing: false, thruster_status: 'STANDBY', fuel_pct: 100 },
      subsystem_health: {
        bus: 'NOMINAL',
        solar_left: 'NOMINAL',
        solar_right: 'NOMINAL',
        antenna: 'NOMINAL',
        payload: 'NOMINAL',
        rw_01: 'NOMINAL',
        rw_02: 'NOMINAL',
        rw_03: 'NOMINAL',
        rw_04: 'NOMINAL',
        gyro_indicator: 'NOMINAL',
        thruster_01: 'NOMINAL',
      },
      active_faults: [],
      current_command: currentCommand,
      communication_state: {
        link_state: 'NO_LINK',
        signal_strength_dbm: -120,
        snr_db: 0,
        ground_station_visible: false,
        uplink_status: 'NO_SIGNAL',
        downlink_status: 'NO_LINK',
      },
      autonomy_status: autonomyStatus,
    };
  }

  const qw = telemetry.quaternion_w ?? 1;
  const qx = telemetry.quaternion_x ?? 0;
  const qy = telemetry.quaternion_y ?? 0;
  const qz = telemetry.quaternion_z ?? 0;
  const euler = quaternionToEuler(qw, qx, qy, qz);

  const isFiring = telemetry.thruster_status === 'FIRING';
  const isImaging = telemetry.payload_status === 'IMAGING';

  return {
    timestamp: telemetry.timestamp || new Date().toISOString(),
    sim_time_s: telemetry.sim_time_s || 0,
    quaternion: [qw, qx, qy, qz],
    attitudeEuler: euler,
    angular_velocity: telemetry.angular_velocity || 0,
    mission_mode: telemetry.mission_mode || 'NORMAL',
    solar_panel_state: {
      deployment_pct: telemetry.solar_panel_deploy_pct ?? 100,
      rotation_deg: (telemetry.sim_time_s * 0.5) % 45, // Dynamic solar tracking angle
      solar_power_w: telemetry.solar_power_w || 0,
    },
    payload_state: {
      power_state: telemetry.payload_status || 'OFF',
      data_buffer_pct: telemetry.data_stored || 0,
      imaging_active: isImaging,
      power_draw_w: telemetry.payload_power || 0,
    },
    reaction_wheel_states: {
      speeds_rpm: [
        telemetry.rw1_speed || 0,
        telemetry.rw2_speed || 0,
        telemetry.rw3_speed || 0,
        telemetry.rw4_speed || 0,
      ],
      health: [
        telemetry.rw1_health || 'HEALTHY',
        telemetry.rw2_health || 'HEALTHY',
        telemetry.rw3_health || 'HEALTHY',
        telemetry.rw4_health || 'HEALTHY',
      ],
    },
    thruster_states: {
      firing: isFiring,
      thruster_status: telemetry.thruster_status || 'STANDBY',
      fuel_pct: telemetry.fuel_pct || 100,
    },
    subsystem_health: {
      bus: mapHealthState(
        (telemetry.battery_temperature ?? 20) > 50 ? 'CRITICAL'
          : (telemetry.battery_temperature ?? 20) > 40 ? 'WARNING'
          : telemetry.overall_health_pct < 50 ? 'CRITICAL'
          : telemetry.overall_health_pct < 80 ? 'WARNING'
          : 'NOMINAL'
      ),
      solar_left: mapHealthState(telemetry.solar_power_w > 0 ? 'NOMINAL' : 'WARNING'),
      solar_right: mapHealthState(telemetry.solar_power_w > 0 ? 'NOMINAL' : 'WARNING'),
      antenna: mapHealthState(telemetry.ground_station_visible ? 'NOMINAL' : 'WARNING'),
      payload: mapHealthState(telemetry.payload_status),
      rw_01: mapHealthState(telemetry.rw1_health),
      rw_02: mapHealthState(telemetry.rw2_health),
      rw_03: mapHealthState(telemetry.rw3_health),
      rw_04: mapHealthState(telemetry.rw4_health),
      gyro_indicator: mapHealthState(telemetry.attitude_error > 5.0 ? 'WARNING' : 'NOMINAL'),
      thruster_01: mapHealthState(telemetry.thruster_status === 'FAULT' ? 'CRITICAL' : 'NOMINAL'),
    },
    active_faults: telemetry.active_events || telemetry.fault_flags || [],
    current_command: currentCommand,
    communication_state: {
      link_state: telemetry.downlink_status || 'NO_LINK',
      signal_strength_dbm: telemetry.signal_strength || -120,
      snr_db: telemetry.snr || 0,
      ground_station_visible: telemetry.ground_station_visible || false,
      uplink_status: telemetry.uplink_status || 'NO_SIGNAL',
      downlink_status: telemetry.downlink_status || 'NO_LINK',
    },
    autonomy_status: autonomyStatus,
  };
}
