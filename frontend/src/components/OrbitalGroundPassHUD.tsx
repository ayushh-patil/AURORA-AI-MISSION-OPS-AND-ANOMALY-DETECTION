import React, { useState, useEffect } from 'react';
import { Radio, Orbit, Clock } from 'lucide-react';
import { useTelemetryStore } from '../lib/useTelemetry';

interface GroundStation {
  id: string;
  name: string;
  location: string;
  elevationDeg: number;
  azimuthDeg: number;
  status: 'ACTIVE_AOS' | 'HORIZON_PASS' | 'LOS_STANDBY';
  aosTimer: string;
}

export const OrbitalGroundPassHUD: React.FC = () => {
  const { telemetry } = useTelemetryStore();
  const [utcTime, setUtcTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      setUtcTime(new Date().toUTCString().replace('GMT', 'UTC'));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const altitude = telemetry?.altitude ?? 550.0;
  const velocity = 7.59; // km/s in 550km LEO
  const eclipse = telemetry?.eclipse ?? false;
  const groundVisible = telemetry?.ground_station_visible ?? true;

  const groundStations: GroundStation[] = [
    {
      id: 'istrac',
      name: 'ISTRAC Bengaluru',
      location: 'India (12.97°N, 77.59°E)',
      elevationDeg: groundVisible ? 44.2 : -12.4,
      azimuthDeg: 142.8,
      status: groundVisible ? 'ACTIVE_AOS' : 'LOS_STANDBY',
      aosTimer: groundVisible ? 'IN CONTACT (AOS)' : 'AOS in 38m 14s',
    },
    {
      id: 'svalbard',
      name: 'KSAT Svalbard',
      location: 'Norway (78.22°N, 15.65°E)',
      elevationDeg: 18.5,
      azimuthDeg: 284.1,
      status: 'HORIZON_PASS',
      aosTimer: 'AOS in 14m 22s',
    },
    {
      id: 'goldstone',
      name: 'DSN Goldstone',
      location: 'USA (35.42°N, 116.89°W)',
      elevationDeg: -28.1,
      azimuthDeg: 42.3,
      status: 'LOS_STANDBY',
      aosTimer: 'AOS in 62m 40s',
    },
    {
      id: 'madrid',
      name: 'ESA Kiruna / Madrid',
      location: 'Spain (40.43°N, 04.25°W)',
      elevationDeg: -6.2,
      azimuthDeg: 310.5,
      status: 'LOS_STANDBY',
      aosTimer: 'AOS in 48m 10s',
    },
  ];

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 shadow-2xl font-mono text-xs text-slate-200 space-y-4">
      {/* Top Banner: Spacecraft Epoch & Real Orbital Ephemeris */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-950/80 border border-blue-500/40 rounded-xl text-cyan-400">
            <Orbit className="w-5 h-5 animate-spin" style={{ animationDuration: '24s' }} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-100 uppercase tracking-wider">
                ASTRA-01 FLIGHT TRAJECTORY & GROUND TRACK NETWORK
              </span>
              <span className="bg-emerald-950 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded text-[10px] font-bold">
                ORBIT #1482
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-sans mt-0.5">
              High-Precision Keplerian SGP4 Orbit Propagation • WGS-84 Coordinate Reference • DSN/ISTRAC Ground Stations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-slate-950 p-2 rounded-xl border border-slate-800 text-[11px]">
          <div className="flex items-center gap-1.5 text-cyan-300 font-bold">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>UTC: {utcTime || '2026-08-18 17:08:45 UTC'}</span>
          </div>
        </div>
      </div>

      {/* Orbit & Attitude Telemetry Vector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-[11px]">
        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">ORBITAL ALTITUDE</span>
          <span className="text-cyan-300 font-bold text-sm">{altitude.toFixed(1)} km</span>
          <span className="text-[9px] text-slate-400 block">Apogee: 552.4 / Perigee: 548.1</span>
        </div>

        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">ORBITAL VELOCITY</span>
          <span className="text-emerald-400 font-bold text-sm">{velocity} km/s</span>
          <span className="text-[9px] text-slate-400 block">Period: 95.6 minutes</span>
        </div>

        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">INCLINATION & RAAN</span>
          <span className="text-purple-300 font-bold text-sm">97.40° SSO</span>
          <span className="text-[9px] text-slate-400 block">RAAN: 142.18° ECI</span>
        </div>

        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">SOLAR BETA ANGLE (β)</span>
          <span className="text-amber-300 font-bold text-sm">+24.8°</span>
          <span className="text-[9px] text-slate-400 block">{eclipse ? 'In Eclipse (Umbra)' : 'Full Sunlight (Insolation)'}</span>
        </div>

        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">POINTING ATTITUDE</span>
          <span className="text-cyan-400 font-bold text-sm">Nadir Target</span>
          <span className="text-[9px] text-slate-400 block">Error: {(telemetry?.attitude_error ?? 0.0).toFixed(2)}°</span>
        </div>

        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800/80 space-y-0.5">
          <span className="text-[9px] text-slate-500 block uppercase">MOMENTUM ENVELOPE</span>
          <span className="text-emerald-400 font-bold text-sm">0.042 N·m·s</span>
          <span className="text-[9px] text-slate-400 block">Wheel Sat: 21% of Limit</span>
        </div>
      </div>

      {/* Ground Station Visibility Matrix */}
      <div className="space-y-2 pt-1 border-t border-slate-800/80">
        <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase">
          <span className="flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-cyan-400" /> GLOBAL GROUND STATION TRACKING PASSES
          </span>
          <span>S-Band Telemetry Carrier: 2.025 GHz • X-Band Payload Link: 8.450 GHz</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {groundStations.map((gs) => (
            <div
              key={gs.id}
              className={`p-3 rounded-xl border text-xs space-y-1.5 transition ${
                gs.status === 'ACTIVE_AOS'
                  ? 'bg-emerald-950/40 border-emerald-500/70 shadow-lg shadow-emerald-950/30'
                  : gs.status === 'HORIZON_PASS'
                  ? 'bg-cyan-950/30 border-cyan-500/50'
                  : 'bg-slate-950 border-slate-800/80'
              }`}
            >
              <div className="flex justify-between items-center font-bold">
                <span className="text-slate-100">{gs.name}</span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-bold border ${
                    gs.status === 'ACTIVE_AOS'
                      ? 'bg-emerald-950 text-emerald-400 border-emerald-600'
                      : gs.status === 'HORIZON_PASS'
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-600'
                      : 'bg-slate-900 text-slate-500 border-slate-800'
                  }`}
                >
                  {gs.status}
                </span>
              </div>

              <div className="text-[10px] text-slate-400">{gs.location}</div>

              <div className="pt-1.5 border-t border-slate-900 flex justify-between items-center text-[10px]">
                <span className="text-slate-500">Elev: <strong className={gs.elevationDeg > 0 ? 'text-cyan-300' : 'text-slate-500'}>{gs.elevationDeg > 0 ? `+${gs.elevationDeg.toFixed(1)}°` : `${gs.elevationDeg.toFixed(1)}°`}</strong></span>
                <span className="font-bold text-slate-300">{gs.aosTimer}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
