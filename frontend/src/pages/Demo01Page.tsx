import React, { useEffect, useState } from 'react';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { MissionReplayPlayer } from '../components/MissionReplayPlayer';
import { DemoRunner, DemoConfig } from '../components/DemoRunner';
import { telemetryToVisualState } from '../components/3d/types';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { ShieldAlert, Play, CheckCircle2, ShieldCheck, Flame, Activity, Terminal, Compass } from 'lucide-react';

const DEMO01_CONFIG: DemoConfig = {
  id: '01',
  title: 'DEMO 01 — Reaction Wheel Autonomous Recovery',
  subtitle: 'RW-02 bearing friction failure & 3-wheel recovery',
  startEndpoint: '/api/demo/01/start',
  statusEndpoint: '/api/demo/01/status',
  startParams: 'fault_delay_s=5.0',
  accentColor: 'cyan',
  demoScenario: '01',
};

export const Demo01Page: React.FC = () => {

  const { telemetry, history, connectWebSocket } = useTelemetryStore();
  const [demoStatus, setDemoStatus] = useState<any>(null);
  const [replayData, setReplayData] = useState<any>(null);
  const [autonomyMode, setAutonomyMode] = useState<string>('ADVISORY');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Connect WebSocket
  useEffect(() => {
    const unsubscribe = connectWebSocket();
    return () => unsubscribe();
  }, [connectWebSocket]);

  // Poll Demo 01 status every 1s
  useEffect(() => {
    const fetchStatus = () => {
      fetch('/api/demo/01/status')
        .then((res) => res.json())
        .then((data) => {
          setDemoStatus(data);
          if (data && data.autonomy_mode) {
            setAutonomyMode(data.autonomy_mode);
          }
        })
        .catch(() => {});
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch replay history
  const fetchReplay = () => {
    fetch('/api/demo/01/replay')
      .then((res) => res.json())
      .then((data) => setReplayData(data))
      .catch(() => {});
  };

  // Start Demo 01
  const handleStartDemo = async () => {
    setLoading(true);
    setStatusMsg('Initializing DEMO 01 — Reaction Wheel Failure & Autonomous Recovery...');
    try {
      const res = await fetch('/api/demo/01/start?fault_delay_s=15.0', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setStatusMsg('✓ DEMO 01 Started. Spacecraft in PAYLOAD mode. RW-02 fault scheduled at t=15s.');
      }
    } catch (err: any) {
      setStatusMsg(`❌ Error starting demo: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Immediate Fault Trigger
  const handleTriggerFaultNow = async () => {
    try {
      await fetch('/api/demo/01/trigger-fault', { method: 'POST' });
      setStatusMsg('✓ Immediate RW-02 fault injected! RW-02 friction 8.0x active.');
    } catch (err: any) {
      setStatusMsg(`❌ Trigger error: ${err.message}`);
    }
  };

  // Approve Isolation (in ADVISORY mode)
  const handleApproveIsolation = async () => {
    try {
      await fetch('/api/demo/01/approve', { method: 'POST' });
      setStatusMsg('✓ Operator approved ISOLATE_RW_02. RW-02 powered off; attitude recovering.');
    } catch (err: any) {
      setStatusMsg(`❌ Approval error: ${err.message}`);
    }
  };

  // Switch Autonomy Governance Level
  const handleSetAutonomy = async (mode: string) => {
    try {
      await fetch(`/api/demo/01/set-autonomy?mode=${mode}`, { method: 'POST' });
      setAutonomyMode(mode);
      setStatusMsg(`✓ Autonomy Governance switched to ${mode}.`);
    } catch (err: any) {
      setStatusMsg(`❌ Autonomy switch error: ${err.message}`);
    }
  };

  const visualState = telemetryToVisualState(telemetry);

  return (
    <div className="space-y-4 font-sans select-none pb-12">
      {/* ── Unified 12-Step Demo Runner (primary evaluator interface) ── */}
      <DemoRunner config={DEMO01_CONFIG} />

      {/* ── Divider ── */}
      <div className="flex items-center gap-3 py-2">
        <div className="flex-1 h-px bg-slate-800" />
        <span className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">DETAILED FDIR PANEL</span>
        <div className="flex-1 h-px bg-slate-800" />
      </div>

      {/* Header Bar */}

      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <Compass className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              DEMO 01 — REACTION WHEEL FAILURE AND AUTONOMOUS RECOVERY
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            End-to-End Mission Scenario: Normal imaging pass → RW-02 bearing degradation → AI Anomaly → FDIR Diagnosis → Autonomy Governance → 3D Model Reaction → Empirical Telemetry Recovery.
          </p>
        </div>

        {/* Autonomy Level Switcher & Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 gap-1">
            <span className="text-[9px] text-slate-500 font-bold uppercase px-2">AUTONOMY:</span>
            {['ADVISORY', 'CONDITIONAL'].map((m) => (
              <button
                key={m}
                onClick={() => handleSetAutonomy(m)}
                className={`px-3 py-1 rounded text-[10px] font-bold transition ${
                  autonomyMode === m
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            disabled={loading}
            onClick={handleStartDemo}
            className="flex items-center gap-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Play className="w-3.5 h-3.5" /> START DEMO 01
          </button>

          <button
            onClick={handleTriggerFaultNow}
            className="flex items-center gap-1.5 bg-amber-950/80 hover:bg-amber-900 border border-amber-500/60 text-amber-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Flame className="w-3.5 h-3.5" /> TRIGGER FAULT NOW
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Main Workstation Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column (2/3 width): 3D Viewport & Live Telemetry Curve */}
        <div className="lg:col-span-2 space-y-4">
          {/* 3D WebGL Satellite Canvas */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl h-[480px] relative overflow-hidden shadow-2xl">
            <Satellite3D visualState={visualState} className="w-full h-full absolute inset-0" />

            {/* Current Step HUD Banner */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-700/80 backdrop-blur-md px-3.5 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold shadow-xl flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-ping" />
              <span>STEP: {demoStatus?.step_name || 'STANDBY'}</span>
            </div>
          </div>

          {/* Telemetry Pointing Error Recovery Line Chart */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-2 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyan-400" />
                EMPIRICAL TELEMETRY: ATTITUDE ERROR RECOVERY CURVE (DEG)
              </span>
              <span className="text-[10px] text-cyan-300">
                Current Error: <strong className="text-white">{visualState.attitudeEuler.pitch.toFixed(2)}°</strong>
              </span>
            </div>

            <div className="h-32 bg-slate-950 rounded-xl border border-slate-800 p-2">
              {history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <XAxis dataKey="timestamp" hide />
                    <YAxis hide domain={[0, 10]} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '10px' }} />
                    <Line type="monotone" dataKey="attitude_error" stroke="#38bdf8" strokeWidth={2} dot={false} name="Attitude Error (°)" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500">
                  Telemetry recovery curve loading...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (1/3 width): Anomaly Banner & FDIR Governance Panel */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="font-bold text-sm text-cyan-400">
                FDIR & GOVERNANCE ENGINE
              </div>
              <span className="text-[10px] text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-500/40 font-bold">
                {autonomyMode} MODE
              </span>
            </div>

            {/* 1. Anomaly Banner */}
            {demoStatus?.anomaly?.detected ? (
              <div className="bg-rose-950/90 border-2 border-rose-500 rounded-xl p-3.5 text-rose-200 space-y-1.5 shadow-xl animate-pulse">
                <div className="flex items-center gap-2 font-bold text-sm text-rose-300">
                  <ShieldAlert className="w-5 h-5 text-rose-400" />
                  ANOMALY DETECTED
                </div>
                <p className="text-[11px] font-bold">{demoStatus.anomaly.label}</p>
                <div className="text-[10px] text-rose-300">
                  Isolation Forest ML Anomaly Score: <strong>{(demoStatus.anomaly.score * 100).toFixed(1)}%</strong>
                </div>
              </div>
            ) : (
              <div className="bg-emerald-950/80 border border-emerald-500/50 rounded-xl p-3 text-emerald-300 flex items-center gap-2 font-bold">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                SYSTEM NOMINAL — NO ANOMALIES DETECTED
              </div>
            )}

            {/* 2. FDIR Diagnosis Matrix */}
            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2.5">
              <div className="text-slate-400 font-bold uppercase text-[10px]">
                FDIR DIAGNOSIS MATRIX
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">SUBSYSTEM</span>
                  <span className="text-cyan-300 font-bold">AOCS</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">COMPONENT</span>
                  <span className="text-purple-300 font-bold">RW-02</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">FAULT TYPE</span>
                  <span className="text-amber-400 font-bold">DEGRADATION</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">SEVERITY</span>
                  <span className="text-rose-400 font-bold">HIGH</span>
                </div>
              </div>

              {/* Recommendation & Governance Action */}
              <div className="bg-slate-900 p-3 rounded-lg border border-purple-500/40 space-y-2">
                <span className="text-slate-400 block text-[9px]">RECOMMENDED RECOVERY ACTION:</span>
                <span className="text-cyan-300 font-bold text-sm block">ISOLATE_RW_02</span>

                {autonomyMode === 'ADVISORY' && demoStatus?.fdir?.approval_required && !demoStatus?.action_approved && (
                  <button
                    onClick={handleApproveIsolation}
                    className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950/50 animate-bounce mt-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    APPROVE ISOLATE_RW_02 (OPERATOR)
                  </button>
                )}
              </div>
            </div>

            {/* 3. Final Recovery Verified & Mission Resumed Badges */}
            {demoStatus?.recovery_verified && (
              <div className="bg-emerald-950/90 border-2 border-emerald-500 rounded-xl p-4 text-emerald-300 space-y-2 shadow-2xl animate-in fade-in duration-300">
                <div className="flex items-center gap-2 font-bold text-base text-emerald-300">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  RECOVERY VERIFIED
                </div>
                <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                  <ShieldCheck className="w-5 h-5 text-cyan-400" />
                  MISSION RESUMED
                </div>
                <p className="text-[10px] text-emerald-200">
                  RW-02 isolated. 3-wheel momentum authority restored attitude error to &lt;0.5°. Optical payload imaging resumed.
                </p>
              </div>
            )}
          </div>

          {/* Event Timeline Log */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between text-slate-400 font-bold uppercase text-[10px]">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" /> EVENT TIMELINE
              </span>
              <button onClick={fetchReplay} className="text-cyan-400 hover:underline text-[9px]">
                LOAD REPLAY
              </button>
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {demoStatus?.event_timeline?.map((ev: any, idx: number) => (
                <div key={idx} className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] space-y-0.5">
                  <div className="flex justify-between text-slate-500 font-bold">
                    <span className="text-cyan-400">{ev.event}</span>
                    <span>{ev.time}</span>
                  </div>
                  <div className="text-slate-300">{ev.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mission Replay Player Scrubber */}
      <MissionReplayPlayer
        replayHistory={replayData?.replay_history || []}
      />
    </div>
  );
};
