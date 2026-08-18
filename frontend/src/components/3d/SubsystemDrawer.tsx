import React from 'react';
import { ComponentId, SpacecraftVisualState } from './types';
import { X, Cpu, Battery, Radio, Flame, Eye } from 'lucide-react';

interface SubsystemDrawerProps {
  componentId: ComponentId | null;
  visualState: SpacecraftVisualState;
  onClose: () => void;
}

export const SubsystemDrawer: React.FC<SubsystemDrawerProps> = ({
  componentId,
  visualState,
  onClose,
}) => {
  if (!componentId) return null;

  const health = visualState.subsystem_health[componentId] || 'NOMINAL';

  const renderComponentDetails = () => {
    switch (componentId) {
      case 'bus':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase">
              <Battery className="w-4 h-4" /> EPS Power & Bus Structure
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">SOLAR POWER</span>
                <span className="text-amber-400 font-bold">{visualState.solar_panel_state.solar_power_w.toFixed(1)} W</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">DEPLOYMENT</span>
                <span className="text-slate-200 font-bold">{visualState.solar_panel_state.deployment_pct.toFixed(0)}%</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">MISSION MODE</span>
                <span className="text-cyan-400 font-bold">{visualState.mission_mode}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">HEALTH INDEX</span>
                <span className="text-emerald-400 font-bold">100.0%</span>
              </div>
            </div>
          </div>
        );

      case 'rw_01':
      case 'rw_02':
      case 'rw_03':
      case 'rw_04': {
        const idxMap: Record<string, number> = { rw_01: 0, rw_02: 1, rw_03: 2, rw_04: 3 };
        const idx = idxMap[componentId];
        const rpm = visualState.reaction_wheel_states.speeds_rpm[idx];
        const rwHealth = visualState.reaction_wheel_states.health[idx];

        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs uppercase">
              <Cpu className="w-4 h-4" /> AOCS Reaction Wheel {idx + 1} Assembly
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">ROTOR SPEED</span>
                <span className="text-cyan-300 font-bold">{Math.round(rpm)} RPM</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">HEALTH STATUS</span>
                <span className={`font-bold ${rwHealth === 'ISOLATED' ? 'text-purple-400' : 'text-emerald-400'}`}>
                  {rwHealth}
                </span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">ANGULAR VEL</span>
                <span className="text-slate-200">{visualState.angular_velocity.toFixed(4)} rad/s</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">ATTITUDE ERR</span>
                <span className="text-slate-200">{visualState.attitudeEuler.pitch.toFixed(1)}°</span>
              </div>
            </div>
          </div>
        );
      }

      case 'payload':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-blue-400 font-bold text-xs uppercase">
              <Eye className="w-4 h-4" /> Earth Observation Optical Payload
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">POWER STATE</span>
                <span className="text-cyan-300 font-bold">{visualState.payload_state.power_state}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">POWER DRAW</span>
                <span className="text-amber-400 font-bold">{visualState.payload_state.power_draw_w.toFixed(1)} W</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">DATA BUFFER</span>
                <span className="text-slate-200">{visualState.payload_state.data_buffer_pct.toFixed(1)}%</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">IMAGING ACTIVE</span>
                <span className="text-emerald-400 font-bold">
                  {visualState.payload_state.imaging_active ? 'YES' : 'NO'}
                </span>
              </div>
            </div>
          </div>
        );

      case 'antenna':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase">
              <Radio className="w-4 h-4" /> TT&C Transceiver Antenna
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">LINK STATUS</span>
                <span className="text-emerald-400 font-bold">{visualState.communication_state.link_state}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">SIGNAL (RSSI)</span>
                <span className="text-cyan-300 font-bold">{visualState.communication_state.signal_strength_dbm.toFixed(0)} dBm</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">SNR RATIO</span>
                <span className="text-slate-200">{visualState.communication_state.snr_db.toFixed(1)} dB</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">GS VISIBILITY</span>
                <span className="text-emerald-400 font-bold">
                  {visualState.communication_state.ground_station_visible ? 'VISIBLE' : 'LOS'}
                </span>
              </div>
            </div>
          </div>
        );

      case 'thruster_01':
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase">
              <Flame className="w-4 h-4" /> Monopropellant Thruster Assembly
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">THRUSTER STATUS</span>
                <span className="text-amber-400 font-bold">{visualState.thruster_states.thruster_status}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded border border-slate-800">
                <span className="text-slate-400 block text-[9px]">FUEL REMAINING</span>
                <span className="text-emerald-400 font-bold">{visualState.thruster_states.fuel_pct.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <div className="text-slate-400 text-xs font-mono">
            Subsystem component inspection active. Real-time Digital Twin telemetry connected.
          </div>
        );
    }
  };

  return (
    <div className="absolute top-16 left-4 z-30 pointer-events-auto backdrop-blur-md bg-slate-900/95 border border-slate-700/80 rounded-xl p-4 shadow-2xl text-slate-100 w-80 font-mono text-xs space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div>
          <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">
            SUBSYSTEM INSPECTION
          </span>
          <span className="text-sm font-bold text-white uppercase">{componentId}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Subsystem Health Badge */}
      <div className="flex items-center justify-between bg-slate-950 p-2 rounded border border-slate-800">
        <span className="text-slate-400 text-[10px]">HEALTH STATE:</span>
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
          health === 'NOMINAL' ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' :
          health === 'WARNING' ? 'bg-amber-950 text-amber-300 border border-amber-500/40' :
          health === 'CRITICAL' ? 'bg-rose-950 text-rose-300 border border-rose-500/40' :
          'bg-purple-950 text-purple-300 border border-purple-500/40'
        }`}>
          {health}
        </span>
      </div>

      {/* Details */}
      {renderComponentDetails()}
    </div>
  );
};
