import React from 'react';
import { Orbit, Shield, Sun, Moon, Clock, Wifi } from 'lucide-react';

export interface MissionStatusProps {
  spacecraftName?: string;
  mode?: string;
  orbitPhase?: string;
  eclipseState?: 'DAYLIGHT' | 'ECLIPSE' | string;
  metTime?: string;
  groundStation?: string;
  linkQualityPct?: number;
  overallHealthPct?: number;
  isPlaceholder?: boolean;
}

export const MissionStatus: React.FC<MissionStatusProps> = ({
  spacecraftName = 'ASTRA-01 (Digital Twin)',
  mode = 'NORMAL',
  orbitPhase = 'LEO Sun-Synchronous (550 km)',
  eclipseState = 'DAYLIGHT',
  metTime = 'T+ 00d 00h 00m 00s',
  groundStation = 'ISTRAC Bengaluru',
  linkQualityPct = 100,
  overallHealthPct = 100,
  isPlaceholder = false,
}) => {
  const getModeBadge = () => {
    switch (mode) {
      case 'NORMAL':
      case 'NOMINAL':
        return 'bg-emerald-950 text-emerald-300 border-emerald-800';
      case 'PAYLOAD':
        return 'bg-blue-950 text-blue-300 border-blue-800';
      case 'MANEUVER':
        return 'bg-indigo-950 text-indigo-300 border-indigo-800';
      case 'SAFE':
      case 'SAFE_MODE':
        return 'bg-rose-950 text-rose-300 border-rose-800 animate-pulse';
      case 'CONTINGENCY':
        return 'bg-purple-950 text-purple-300 border-purple-800';
      case 'RECOVERY':
        return 'bg-amber-950 text-amber-300 border-amber-800';
      default:
        return 'bg-slate-900 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-lg p-4 font-sans shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-3 mb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/20 border border-blue-500/30 rounded-lg">
            <Orbit className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-100 tracking-wide">{spacecraftName}</h2>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold tracking-wider ${getModeBadge()}`}>
                MODE: {mode}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-2">
              <span>{orbitPhase}</span>
              <span>&bull;</span>
              <span className="flex items-center gap-1 text-slate-300">
                {eclipseState === 'DAYLIGHT' ? (
                  <Sun className="w-3 h-3 text-amber-400" />
                ) : (
                  <Moon className="w-3 h-3 text-indigo-400" />
                )}
                {eclipseState}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="bg-slate-950 px-3 py-1.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px] block">SIMULATION TIME / MET</span>
            <span className="text-slate-200 font-bold flex items-center gap-1">
              <Clock className="w-3 h-3 text-blue-400" /> {metTime}
            </span>
          </div>

          <div className="bg-slate-950 px-3 py-1.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px] block">TT&C LINK (QUALITY: {linkQualityPct}%)</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <Wifi className="w-3 h-3 text-emerald-400" /> {groundStation}
            </span>
          </div>

          <div className="bg-slate-950 px-3 py-1.5 rounded border border-slate-800">
            <span className="text-slate-500 text-[10px] block">SYSTEM HEALTH INDEX</span>
            <span className="text-slate-100 font-bold flex items-center gap-1">
              <Shield className="w-3 h-3 text-blue-400" /> {overallHealthPct}%
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          DIGITAL TWIN TELEMETRY STREAM: WS /api/ws/telemetry
        </span>
        {isPlaceholder && (
          <span className="text-slate-600 bg-slate-950 px-2 py-0.5 rounded border border-slate-850">
            STATIC MISSION STATUS
          </span>
        )}
      </div>
    </div>
  );
};
