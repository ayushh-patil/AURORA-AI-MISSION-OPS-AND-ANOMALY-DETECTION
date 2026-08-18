import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Orbit,
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Wrench,
  Calendar,
  Box,
  FlaskConical,
  LineChart,
  Cpu,
  History,
  Shield,
  Flame,
  Rocket,
  Wifi,
  Clapperboard,
  Globe2,
  Brain,
} from 'lucide-react';

export const Navigation: React.FC = () => {
  const navItems = [
    { path: '/dashboard', label: 'Mission Control Center', icon: LayoutDashboard },
    { path: '/ai-autonomy', label: 'AI Resolution & Tasking', icon: Brain },
    { path: '/telemetry', label: 'Downlink Telemetry', icon: Activity },
    { path: '/anomalies', label: 'AI Anomaly Detector', icon: AlertTriangle },
    { path: '/fdir', label: 'FDIR Autonomy Engine', icon: Wrench },
    { path: '/mission-planner', label: 'Payload Task Planner', icon: Calendar },
    { path: '/mission-visualizer', label: '3D Spacecraft Twin', icon: Box },
    { path: '/simulation-lab', label: 'Flight Simulation Lab', icon: FlaskConical },
    { path: '/demo-01', label: 'DEMO 01 — RW Bearing Failure', icon: Shield },
    { path: '/demo-02', label: 'DEMO 02 — Battery Thermal Load', icon: Flame },
    { path: '/demo-03', label: 'DEMO 03 — Orbit-Raise Burn', icon: Rocket },
    { path: '/demo-04', label: 'DEMO 04 — Sensor Arbitration', icon: Activity },
    { path: '/predictive-maintenance', label: 'Predictive RUL & Trends', icon: LineChart },
    { path: '/decision-explainability', label: 'XAI Decision Engine', icon: Cpu },
    { path: '/mission-history', label: 'Flight Logs & Replay', icon: History },
  ];

  return (
    <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col justify-between shrink-0 font-sans select-none min-h-screen">
      <div>
        {/* Space Agency Mission Brand Header */}
        <div className="p-4 border-b border-slate-800/80 bg-slate-950/90">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-600/30 to-cyan-500/20 border border-cyan-500/40 rounded-xl shadow-[0_0_15px_rgba(6,182,212,0.2)]">
              <Orbit className="w-6 h-6 text-cyan-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-black tracking-widest text-slate-100 font-mono">AURORA</h1>
                <span className="text-[8px] font-mono font-bold text-cyan-300 bg-cyan-950 px-1.5 py-0.5 rounded border border-cyan-500/50">ISRO</span>
              </div>
              <p className="text-[9px] text-cyan-400/90 font-mono uppercase tracking-wider font-semibold">
                Autonomous Satellite Twin
              </p>
            </div>
          </div>

          {/* NORAD & Mission Tagline */}
          <div className="mt-3 pt-2 border-t border-slate-900 flex items-center justify-between text-[9px] font-mono text-slate-500">
            <span>NORAD ID: 58912</span>
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" /> LEO-SSO
            </span>
          </div>
        </div>

        {/* DEMO MODE & AI AUTONOMY Section — top-level evaluator entry point */}
        <nav className="px-3 pt-3 pb-1 space-y-1.5">
          <div className="px-3 py-0.5 text-[9px] font-mono text-cyan-500 uppercase tracking-widest font-bold">
            Evaluator Special Consoles
          </div>
          
          <NavLink
            to="/ai-autonomy"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-600/30 to-blue-600/30 text-cyan-200 border-cyan-400/80 shadow-[0_0_18px_rgba(6,182,212,0.35)]'
                  : 'bg-cyan-950/40 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20 hover:border-cyan-500/60'
              }`
            }
          >
            <Brain className="w-4 h-4 shrink-0 text-cyan-300 animate-pulse" />
            <span>AI RESOLUTION & TASKING</span>
            <span className="ml-auto text-[8px] font-mono bg-emerald-500/30 border border-emerald-400/60 text-emerald-300 px-1.5 py-0.5 rounded-full font-black animate-pulse">LIVE AI</span>
          </NavLink>

          <NavLink
            to="/demo"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold tracking-wide transition-all border ${
                isActive
                  ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/60 shadow-[0_0_15px_rgba(6,182,212,0.25)]'
                  : 'text-cyan-400 border-cyan-500/20 hover:bg-cyan-500/10 hover:border-cyan-500/40'
              }`
            }
          >
            <Clapperboard className="w-4 h-4 shrink-0" />
            <span>DEMO SUITE HUB</span>
            <span className="ml-auto text-[8px] font-mono bg-cyan-500/30 border border-cyan-500/50 text-cyan-200 px-1.5 py-0.5 rounded-full font-bold">4 LIVE</span>
          </NavLink>
        </nav>

        {/* Global Navigation Links */}
        <nav className="px-3 py-1 space-y-1">
          <div className="px-3 py-1.5 text-[9px] font-mono text-slate-500 uppercase tracking-widest font-bold">
            Workstation Console
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                    isActive
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer Space Ground Station Status */}
      <div className="p-3 border-t border-slate-800/90 font-mono text-[10px] space-y-1.5 bg-slate-950">
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center gap-1.5">
            <Globe2 className="w-3 h-3 text-cyan-400" /> Ground Station
          </span>
          <span className="text-cyan-300 font-bold">ISTRAC BENGALURU</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center gap-1.5">
            <Wifi className="w-3 h-3 text-emerald-400" /> DSN Link (S-Band)
          </span>
          <span className="text-emerald-400 font-bold">99.4% CARRIER</span>
        </div>
        <div className="pt-2 border-t border-slate-900 text-[8px] text-slate-500 text-center font-semibold tracking-wider uppercase">
          ISRO / NASA Space Operations Standard
        </div>
      </div>
    </aside>
  );
};
