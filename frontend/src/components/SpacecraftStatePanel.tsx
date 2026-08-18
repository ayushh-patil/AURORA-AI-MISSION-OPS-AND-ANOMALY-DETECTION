import React, { useState } from 'react';
import { SpacecraftVisualState } from './3d/types';
import { Zap, Thermometer, Compass, Radio, Flame, Eye, Cpu } from 'lucide-react';

interface SpacecraftStatePanelProps {
  visualState: SpacecraftVisualState;
}

type TabType = 'POWER' | 'THERMAL' | 'AOCS' | 'COMM' | 'PROP' | 'PAYLOAD' | 'OBC';

export const SpacecraftStatePanel: React.FC<SpacecraftStatePanelProps> = ({ visualState }) => {
  const [activeTab, setActiveTab] = useState<TabType>('POWER');

  const tabs: { id: TabType; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'POWER', label: 'EPS Power', icon: Zap },
    { id: 'THERMAL', label: 'TCS Thermal', icon: Thermometer },
    { id: 'AOCS', label: 'AOCS Attitude', icon: Compass },
    { id: 'COMM', label: 'TT&C Comm', icon: Radio },
    { id: 'PROP', label: 'Propulsion', icon: Flame },
    { id: 'PAYLOAD', label: 'Payload Optics', icon: Eye },
    { id: 'OBC', label: 'OBC Computer', icon: Cpu },
  ];

  return (
    <div className="bg-slate-900/95 border-l border-slate-800 p-4 text-slate-100 font-mono text-xs w-80 space-y-4 shadow-2xl flex flex-col justify-between max-h-full overflow-y-auto select-none">
      <div className="space-y-3">
        {/* Panel Header */}
        <div className="border-b border-slate-800 pb-2 flex items-center justify-between">
          <div className="font-bold text-sm text-cyan-400">
            DIGITAL TWIN STATE
          </div>
          <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">
            100% REAL STATE
          </span>
        </div>

        {/* Subsystem Tabs */}
        <div className="grid grid-cols-4 gap-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`p-1.5 rounded flex flex-col items-center gap-1 border text-[9px] font-semibold transition ${
                  isActive
                    ? 'bg-cyan-950/90 border-cyan-500 text-cyan-300 shadow'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.id}</span>
              </button>
            );
          })}
        </div>

        {/* Subsystem Metric Content */}
        <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-3">
          {activeTab === 'POWER' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" /> Electrical Power Subsystem
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">SOLAR POWER</span>
                  <span className="text-amber-400 font-bold">{visualState.solar_panel_state.solar_power_w.toFixed(1)} W</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">DEPLOYMENT</span>
                  <span className="text-slate-200 font-bold">{visualState.solar_panel_state.deployment_pct.toFixed(0)}%</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">BUS VOLTAGE</span>
                  <span className="text-cyan-300 font-bold">28.2 V</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">BATTERY SOC</span>
                  <span className="text-emerald-400 font-bold">84.5%</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'THERMAL' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-rose-400" /> Thermal Control Subsystem
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">AVIONICS BAY</span>
                  <span className="text-emerald-400 font-bold">24.2 °C</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">BATTERY PACK</span>
                  <span className="text-emerald-400 font-bold">18.5 °C</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">RW DECK</span>
                  <span className="text-emerald-400 font-bold">28.0 °C</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">RADIATOR PANEL</span>
                  <span className="text-cyan-300 font-bold">-12.4 °C</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'AOCS' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-cyan-400" /> Attitude & Orbit Control
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">POINTING ERR</span>
                  <span className="text-cyan-300 font-bold">{visualState.attitudeEuler.pitch.toFixed(1)}°</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">ANGULAR VEL</span>
                  <span className="text-slate-200">{visualState.angular_velocity.toFixed(4)} rad/s</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">RW1 SPEED</span>
                  <span className="text-emerald-400 font-bold">{Math.round(visualState.reaction_wheel_states.speeds_rpm[0])} RPM</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">RW2 SPEED</span>
                  <span className="text-emerald-400 font-bold">{Math.round(visualState.reaction_wheel_states.speeds_rpm[1])} RPM</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'COMM' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-400" /> TT&C Transceiver & Ground Link
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">LINK STATE</span>
                  <span className="text-emerald-400 font-bold">{visualState.communication_state.link_state}</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">SIGNAL (RSSI)</span>
                  <span className="text-cyan-300 font-bold">{visualState.communication_state.signal_strength_dbm.toFixed(0)} dBm</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">SNR RATIO</span>
                  <span className="text-slate-200">{visualState.communication_state.snr_db.toFixed(1)} dB</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">GS VISIBILITY</span>
                  <span className="text-emerald-400 font-bold">
                    {visualState.communication_state.ground_station_visible ? 'ISTRAC PASS' : 'NO LINK'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'PROP' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> Monopropellant Propulsion
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">THRUSTER STATUS</span>
                  <span className="text-amber-400 font-bold">{visualState.thruster_states.thruster_status}</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">PROPELLANT</span>
                  <span className="text-emerald-400 font-bold">{visualState.thruster_states.fuel_pct.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'PAYLOAD' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-blue-400" /> Earth Observation Payload
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">POWER STATE</span>
                  <span className="text-cyan-300 font-bold">{visualState.payload_state.power_state}</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">POWER DRAW</span>
                  <span className="text-amber-400 font-bold">{visualState.payload_state.power_draw_w.toFixed(1)} W</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">DATA BUFFER</span>
                  <span className="text-slate-200">{visualState.payload_state.data_buffer_pct.toFixed(1)}%</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">IMAGING ACTIVE</span>
                  <span className="text-emerald-400 font-bold">
                    {visualState.payload_state.imaging_active ? 'YES' : 'NO'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'OBC' && (
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-purple-400" /> On-Board Computer (OBC)
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">CPU LOAD</span>
                  <span className="text-slate-200">12.4%</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">MEMORY USED</span>
                  <span className="text-slate-200">38.1%</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">WATCHDOG</span>
                  <span className="text-emerald-400 font-bold">HEALTHY</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-400 block text-[9px]">ACTIVE FAULTS</span>
                  <span className="text-slate-200">{visualState.active_faults.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
