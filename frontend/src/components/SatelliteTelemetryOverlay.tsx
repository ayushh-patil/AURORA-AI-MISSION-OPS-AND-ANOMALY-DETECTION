import React from 'react';
import { SpacecraftVisualState, ComponentHealthState } from './3d/types';
import { Activity, ShieldAlert, Cpu, Sun, Flame, Radio } from 'lucide-react';

interface TelemetryOverlayProps {
  visualState: SpacecraftVisualState;
}

const getHealthBadgeStyle = (health: ComponentHealthState) => {
  switch (health) {
    case 'NOMINAL':
      return 'bg-emerald-950/80 text-emerald-400 border-emerald-500/40';
    case 'WARNING':
      return 'bg-amber-950/80 text-amber-400 border-amber-500/40 animate-pulse';
    case 'CRITICAL':
      return 'bg-rose-950/80 text-rose-400 border-rose-500/40 animate-bounce';
    case 'ISOLATED':
      return 'bg-purple-950/80 text-purple-400 border-purple-500/40 opacity-70 font-bold';
  }
};

const getModeBadgeStyle = (mode: string) => {
  const m = (mode || '').toUpperCase();
  if (m.includes('SAFE')) return 'bg-rose-950 text-rose-300 border-rose-500 animate-pulse';
  if (m.includes('PAYLOAD')) return 'bg-cyan-950 text-cyan-300 border-cyan-500';
  if (m.includes('MANEUVER')) return 'bg-amber-950 text-amber-300 border-amber-500';
  if (m.includes('RECOVERY')) return 'bg-purple-950 text-purple-300 border-purple-500';
  return 'bg-emerald-950 text-emerald-300 border-emerald-500';
};

export const SatelliteTelemetryOverlay: React.FC<TelemetryOverlayProps> = ({ visualState }) => {
  const comm = visualState.communication_state;
  const isCommLinkActive = comm.ground_station_visible || comm.link_state === 'ACTIVE' || comm.uplink_status === 'LOCKED';

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden p-4">
      {/* Top Left: Sleek Live Twin Status Badge (matches Image 2) */}
      <div className="absolute top-4 left-4 z-20 pointer-events-auto flex items-center gap-2">
        <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 px-3.5 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold flex items-center gap-2.5 shadow-2xl shadow-cyan-950/40">
          <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="tracking-wide">STANDBY — LIVE TWIN</span>
        </div>
      </div>

      {/* Top Right: Comm Link & Mode Pill */}
      <div className="absolute top-4 right-4 z-20 pointer-events-auto flex items-center gap-2">
        <div
          className={`backdrop-blur-md border rounded-xl px-3 py-1.5 flex items-center gap-2 font-mono text-xs shadow-xl ${
            isCommLinkActive
              ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
              : 'bg-rose-950/80 border-rose-500/60 text-rose-300 animate-pulse'
          }`}
        >
          <Radio className={`w-3.5 h-3.5 ${isCommLinkActive ? 'text-emerald-400 animate-spin' : 'text-rose-400'}`} />
          <span className="text-[11px]">
            GROUND LINK:{' '}
            <strong>
              {isCommLinkActive
                ? `ACTIVE (${comm.signal_strength_dbm.toFixed(0)} dBm)`
                : 'UNAVAILABLE'}
            </strong>
          </span>
        </div>

        <div className={`px-3 py-1.5 rounded-xl border font-mono text-[11px] font-bold shadow-xl ${getModeBadgeStyle(visualState.mission_mode)}`}>
          {visualState.mission_mode}
        </div>
      </div>

      {/* Center Plume Warning Indicator — Floating Centered only when active */}
      {visualState.thruster_states.firing && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 backdrop-blur-md bg-cyan-950/90 border border-cyan-500/80 rounded-lg px-4 py-2 text-cyan-300 flex items-center gap-2 font-mono text-xs font-bold animate-pulse shadow-lg shadow-cyan-950/50 pointer-events-auto">
          <Flame className="w-4 h-4 text-cyan-400 animate-spin" />
          PROPULSION FIRING — ΔV MANEUVER IN PROGRESS
        </div>
      )}
    </div>
  );
};

export const SatelliteTelemetryCards: React.FC<TelemetryOverlayProps> = ({ visualState }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
      {/* Card 1: Attitude State */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-xl text-slate-100">
        <div className="flex items-center justify-between gap-1.5 mb-2 text-slate-300">
          <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-semibold">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            ATTITUDE STATE
          </span>
          <span className="text-[10px] font-mono text-slate-400">QUATERNION</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 font-mono text-xs">
          <div className="bg-slate-950/70 p-1.5 rounded border border-slate-800/80 text-center">
            <span className="text-[9px] text-slate-400 block">PITCH</span>
            <span className="text-cyan-300 font-bold text-[11px]">{visualState.attitudeEuler.pitch.toFixed(1)}°</span>
          </div>
          <div className="bg-slate-950/70 p-1.5 rounded border border-slate-800/80 text-center">
            <span className="text-[9px] text-slate-400 block">ROLL</span>
            <span className="text-cyan-300 font-bold text-[11px]">{visualState.attitudeEuler.roll.toFixed(1)}°</span>
          </div>
          <div className="bg-slate-950/70 p-1.5 rounded border border-slate-800/80 text-center">
            <span className="text-[9px] text-slate-400 block">YAW</span>
            <span className="text-cyan-300 font-bold text-[11px]">{visualState.attitudeEuler.yaw.toFixed(1)}°</span>
          </div>
        </div>
      </div>

      {/* Card 2: Reaction Wheels RPM */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-xl text-slate-100">
        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300 font-semibold mb-2">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          REACTION WHEEL SPEEDS (RPM)
        </div>
        <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
          {visualState.reaction_wheel_states.speeds_rpm.map((speed, idx) => {
            const h = visualState.reaction_wheel_states.health[idx];
            const isIsolated = h === 'ISOLATED';
            return (
              <div
                key={`rw-${idx}`}
                className={`p-1.5 rounded border text-center ${
                  isIsolated
                    ? 'bg-purple-950/90 border-purple-500/60 text-purple-300 font-bold'
                    : 'bg-slate-950/80 border-slate-800/80 text-slate-200'
                }`}
              >
                <span className="text-[9px] text-slate-400 block">RW0{idx + 1}</span>
                <span className="text-[10px] font-semibold">{isIsolated ? 'OFF' : Math.round(speed)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Card 3: Solar Panel Deployment */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-xl text-slate-100">
        <div className="flex items-center justify-between text-xs font-mono text-slate-300 font-semibold mb-1.5">
          <span className="flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            SOLAR ARRAY DEPLOYMENT
          </span>
          <span className="text-amber-400 font-bold text-xs">{visualState.solar_panel_state.deployment_pct.toFixed(0)}%</span>
        </div>
        <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800/80 mb-2">
          <div
            className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full transition-all duration-300"
            style={{ width: `${visualState.solar_panel_state.deployment_pct}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>POWER: <strong className="text-amber-400">{visualState.solar_panel_state.solar_power_w.toFixed(0)} W</strong></span>
          <span>TRACKING: <strong className="text-slate-200">{visualState.solar_panel_state.rotation_deg.toFixed(0)}°</strong></span>
        </div>
      </div>

      {/* Card 4: Component Health Matrix */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 shadow-xl text-slate-100">
        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300 font-semibold mb-2">
          <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
          SUBSYSTEM HEALTH MATRIX
        </div>
        <div className="flex flex-wrap gap-1 font-mono text-[9px]">
          {Object.entries(visualState.subsystem_health).map(([id, health]) => (
            <span
              key={id}
              className={`px-1.5 py-0.5 rounded border uppercase tracking-wider ${getHealthBadgeStyle(
                health
              )}`}
            >
              {id}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
