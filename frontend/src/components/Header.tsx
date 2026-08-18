import React, { useState, useEffect } from 'react';
import { Sun, Moon, Clock, Orbit, Radio, ShieldCheck } from 'lucide-react';
import { useTelemetryStore } from '../lib/useTelemetry';

export const Header: React.FC = () => {
  const [utcTime, setUtcTime] = useState<string>('');
  const { telemetry, connectionStatus, connectWebSocket } = useTelemetryStore();

  useEffect(() => {
    const cleanup = connectWebSocket();
    return cleanup;
  }, [connectWebSocket]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setUtcTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = () => {
    switch (connectionStatus) {
      case 'CONNECTED':
        return {
          text: 'ISTRAC PASS LOCK (1 Hz)',
          badgeClass: 'text-emerald-400 bg-emerald-950/80 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
          dotClass: 'bg-emerald-400 animate-pulse',
        };
      case 'RECONNECTING':
        return {
          text: 'DSN SEARCHING',
          badgeClass: 'text-amber-400 bg-amber-950/80 border-amber-500/50',
          dotClass: 'bg-amber-400 animate-ping',
        };
      case 'DISCONNECTED':
      default:
        return {
          text: 'LOS (OUT OF RANGE)',
          badgeClass: 'text-rose-400 bg-rose-950/80 border-rose-500/50',
          dotClass: 'bg-rose-500',
        };
    }
  };

  const statusInfo = getStatusBadge();
  const mode = telemetry?.mission_mode || 'NORMAL';
  const eclipse = telemetry?.eclipse ?? false;

  return (
    <header className="h-14 bg-slate-950 border-b border-slate-800/90 px-6 flex items-center justify-between font-sans shrink-0 backdrop-blur-md select-none z-30 shadow-xl">
      {/* Left: Mission Branding & Mode */}
      <div className="flex items-center gap-3 text-xs font-mono">
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800">
          <Orbit className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '12s' }} />
          <span className="text-slate-400 font-semibold text-[11px]">ISRO / NASA MOC:</span>
          <span className="text-cyan-300 font-bold tracking-wide">{mode} MODE</span>
        </div>

        {/* Prominent Simulation twin indicator */}
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 font-bold font-mono text-[10px] tracking-widest shadow-[0_0_12px_rgba(6,182,212,0.25)]">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>ISRO ASTRA DIGITAL TWIN</span>
        </div>

        {/* Solar Phase */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
          {eclipse ? (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-400" />
              <span>UMBRA / ECLIPSE (0W SOLAR)</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>INSOLATION PHASE ({Math.round(telemetry?.solar_power_w ?? 0)}W GENERATION)</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Orbital Epoch & Downlink Telemetry Link */}
      <div className="flex items-center gap-3 text-xs font-mono">
        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
          <Clock className="w-3.5 h-3.5 text-blue-400" />
          <span>{utcTime || 'UTC'}</span>
        </div>

        <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800">
          <Radio className="w-3.5 h-3.5 text-cyan-400" />
          <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded border font-bold flex items-center gap-1.5 ${statusInfo.badgeClass}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
            {statusInfo.text}
          </span>
        </div>
      </div>
    </header>
  );
};
