import React from 'react';
import { Cpu, Zap, Thermometer, Compass, Radio, Rocket, Camera } from 'lucide-react';

export interface SubsystemStatusItem {
  id: string;
  name: string;
  code: string;
  healthPct: number;
  status: 'NOMINAL' | 'WARNING' | 'CRITICAL' | 'ISOLATED' | 'INACTIVE';
  metrics: { label: string; value: string }[];
}

export interface SubsystemHealthProps {
  subsystems?: SubsystemStatusItem[];
  isPlaceholder?: boolean;
}

const defaultSubsystems: SubsystemStatusItem[] = [
  {
    id: 'aocs',
    name: 'Attitude & Orbit Control',
    code: 'AOCS',
    healthPct: 98,
    status: 'NOMINAL',
    metrics: [
      { label: 'Attitude Error', value: '0.04°' },
      { label: 'Wheel Array', value: '4/4 Active' },
      { label: 'Mag-Torquers', value: 'Nominal' },
    ],
  },
  {
    id: 'eps',
    name: 'Electrical Power System',
    code: 'EPS',
    healthPct: 100,
    status: 'NOMINAL',
    metrics: [
      { label: 'Solar Generation', value: '540 W' },
      { label: 'Battery SoC', value: '94.2%' },
      { label: 'Bus Voltage', value: '28.1 V' },
    ],
  },
  {
    id: 'tcs',
    name: 'Thermal Control System',
    code: 'TCS',
    healthPct: 92,
    status: 'WARNING',
    metrics: [
      { label: 'Mean Temp', value: '24.2 °C' },
      { label: 'RW Deck Temp', value: '41.8 °C' },
      { label: 'Heater Circuit', value: 'Standby' },
    ],
  },
  {
    id: 'ttc',
    name: 'Telemetry, Tracking & Command',
    code: 'TT&C',
    healthPct: 100,
    status: 'NOMINAL',
    metrics: [
      { label: 'Uplink Carrier', value: 'Locked' },
      { label: 'RSSI', value: '-84 dBm' },
      { label: 'BER', value: '1.2e-9' },
    ],
  },
  {
    id: 'payload',
    name: 'Earth Observation Payload',
    code: 'PLD',
    healthPct: 100,
    status: 'NOMINAL',
    metrics: [
      { label: 'State', value: 'Imaging Mode' },
      { label: 'Solid State Buffer', value: '38% Used' },
      { label: 'Optics Temp', value: '18.5 °C' },
    ],
  },
  {
    id: 'prop',
    name: 'Mono-propellant Propulsion',
    code: 'PROP',
    healthPct: 100,
    status: 'NOMINAL',
    metrics: [
      { label: 'Hydrazine Tank', value: '14.2 kg' },
      { label: 'RCS Pressure', value: '22.4 bar' },
      { label: 'Valve State', value: 'Closed' },
    ],
  },
];

export const SubsystemHealth: React.FC<SubsystemHealthProps> = ({
  subsystems = defaultSubsystems,
  isPlaceholder = true,
}) => {
  const getIcon = (code: string) => {
    switch (code) {
      case 'AOCS': return Compass;
      case 'EPS': return Zap;
      case 'TCS': return Thermometer;
      case 'TT&C': return Radio;
      case 'PLD': return Camera;
      case 'PROP': return Rocket;
      default: return Cpu;
    }
  };

  const getStatusColor = (status: SubsystemStatusItem['status']) => {
    switch (status) {
      case 'NOMINAL': return 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60';
      case 'WARNING': return 'text-amber-400 bg-amber-950/60 border-amber-800/60';
      case 'CRITICAL': return 'text-rose-400 bg-rose-950/60 border-rose-800/60';
      case 'ISOLATED': return 'text-purple-400 bg-purple-950/60 border-purple-800/60';
      case 'INACTIVE': return 'text-slate-500 bg-slate-900 border-slate-800';
    }
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-5 flex flex-col justify-between shadow-sm">
      <div className="flex items-center justify-between mb-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-semibold text-slate-200 tracking-wide">Spacecraft Subsystem Health Matrix</h3>
        </div>
        {isPlaceholder && (
          <span className="text-[9px] font-mono text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC SUBSYSTEM MATRIX
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {subsystems.map((sub) => {
          const SubIcon = getIcon(sub.code);
          return (
            <div key={sub.id} className="bg-slate-950/70 border border-slate-850 rounded-lg p-3 hover:border-slate-750 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                    <SubIcon className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">{sub.name}</h4>
                    <span className="text-[10px] font-mono text-slate-500">{sub.code}</span>
                  </div>
                </div>
                <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border uppercase ${getStatusColor(sub.status)}`}>
                  {sub.status}
                </span>
              </div>

              {/* Health Progress */}
              <div className="mb-3">
                <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Subsystem Health</span>
                  <span>{sub.healthPct}%</span>
                </div>
                <div className="h-1 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className={`h-full ${
                      sub.healthPct > 95 ? 'bg-emerald-500' : sub.healthPct > 80 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${sub.healthPct}%` }}
                  />
                </div>
              </div>

              {/* Parameter Readouts */}
              <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-900 text-[10px] font-mono">
                {sub.metrics.map((m, idx) => (
                  <div key={idx} className="bg-slate-900/60 p-1.5 rounded border border-slate-850/80">
                    <div className="text-[9px] text-slate-500 truncate">{m.label}</div>
                    <div className="text-slate-200 font-semibold truncate mt-0.5">{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
