import React, { useEffect, useState } from 'react';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { MissionReplayPlayer } from '../components/MissionReplayPlayer';
import { ExplainabilityPanel } from '../components/ExplainabilityPanel';
import { DemoRunner, DemoConfig } from '../components/DemoRunner';
import { telemetryToVisualState } from '../components/3d/types';
import { Rocket, Play, CheckCircle2, Activity, Terminal, Info, AlertOctagon, CornerDownRight } from 'lucide-react';

const DEMO03_CONFIG: DemoConfig = {
  id: '03',
  title: 'DEMO 03 — Orbit-Raising Command Failure',
  subtitle: 'Propulsion subsystem — Thruster abort & maneuver recovery',
  startEndpoint: '/api/demo/03/start',
  statusEndpoint: '/api/demo/03/status',
  accentColor: 'orange',
  demoScenario: '03',
};

export const Demo03Page: React.FC = () => {
  const { telemetry, connectWebSocket } = useTelemetryStore();
  const [demoStatus, setDemoStatus] = useState<any>(null);
  const [explainData, setExplainData] = useState<any>(null);
  const [replayData, setReplayData] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Connect WebSocket
  useEffect(() => {
    const unsubscribe = connectWebSocket();
    return () => unsubscribe();
  }, [connectWebSocket]);

  // Poll Demo 03 status & explainability every 1s
  useEffect(() => {
    const fetchStatus = () => {
      fetch('/api/demo/03/status')
        .then((res) => res.json())
        .then((data) => setDemoStatus(data))
        .catch(() => {});

      fetch('/api/demo/03/explainability')
        .then((res) => res.json())
        .then((data) => setExplainData(data))
        .catch(() => {});
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch replay history
  const fetchReplay = () => {
    fetch('/api/demo/03/replay')
      .then((res) => res.json())
      .then((data) => setReplayData(data))
      .catch(() => {});
  };

  // Start Demo 03
  const handleStartDemo = async () => {
    setLoading(true);
    setStatusMsg('Initializing DEMO 03 — Orbit-Raising Command Failure...');
    try {
      const res = await fetch('/api/demo/03/start?command_delay_s=5.0', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setStatusMsg('✓ DEMO 03 Started. Spacecraft in MANEUVER mode preparing orbit raise.');
      }
    } catch (err: any) {
      setStatusMsg(`❌ Error starting demo: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Issue Orbit-Raising Command
  const handleSendCommand = async () => {
    try {
      await fetch('/api/demo/03/send-command', { method: 'POST' });
      setStatusMsg('✓ Orbit-raising burn command sent. Telemetry command-response mismatch detected.');
    } catch (err: any) {
      setStatusMsg(`❌ Command error: ${err.message}`);
    }
  };

  // Abort Maneuver
  const handleAbortManeuver = async () => {
    try {
      await fetch('/api/demo/03/abort-maneuver', { method: 'POST' });
      setStatusMsg('✓ Executed ABORT_MANEUVER. Burn halted; ASTRA-01 transitioned to RECOVERY mode.');
    } catch (err: any) {
      setStatusMsg(`❌ Abort error: ${err.message}`);
    }
  };

  const visualState = telemetryToVisualState(telemetry);
  const mism = demoStatus?.mismatch_monitor || {};

  return (
    <div className="space-y-4 font-sans select-none pb-12">
      {/* ── Unified 12-Step Demo Runner (primary evaluator interface) ── */}
      <DemoRunner config={DEMO03_CONFIG} />

      {/* Educational Simulation Disclaimer Banner */}
      <div className="bg-amber-950/80 border border-amber-500/60 rounded-xl p-3.5 flex items-start gap-3 text-amber-200 text-xs font-mono shadow-lg">
        <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold uppercase block text-amber-300">
            EDUCATIONAL SIMULATION DISCLAIMER
          </span>
          <p className="text-[11px] text-amber-200/90 mt-0.5 leading-relaxed">
            {demoStatus?.educational_disclaimer ||
              'This is an educational simulation inspired by publicly documented spacecraft anomaly-investigation concepts. It does NOT reproduce any real spacecraft or its exact engineering implementation.'}
          </p>
        </div>
      </div>

      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <Rocket className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              DEMO 03 — ORBIT-RAISING COMMAND FAILURE
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Orbit-Raising Burn Command → Expected Valve Response Missing → Command-Response Mismatch Anomaly → FDIR Diagnosis → `ABORT_MANEUVER` → Safe State Recovery.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            disabled={loading}
            onClick={handleStartDemo}
            className="flex items-center gap-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Play className="w-3.5 h-3.5" /> START DEMO 03
          </button>

          <button
            onClick={handleSendCommand}
            className="flex items-center gap-1.5 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/60 text-cyan-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Rocket className="w-3.5 h-3.5" /> ISSUE BURN COMMAND NOW
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Main Workstation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column (2/3 width): 3D Viewport & Command-Response Mismatch Monitor */}
        <div className="lg:col-span-2 space-y-4">
          {/* 3D WebGL Satellite Canvas */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl h-[460px] relative overflow-hidden shadow-2xl">
            <Satellite3D visualState={visualState} className="w-full h-full absolute inset-0" />

            {/* Current Step HUD Banner */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-700/80 backdrop-blur-md px-3.5 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold shadow-xl flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-ping" />
              <span>STEP: {demoStatus?.step_name || 'STANDBY'}</span>
            </div>

            {/* Thruster Valve Status HUD */}
            <div className="absolute top-4 right-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-800 backdrop-blur-md p-3 rounded-xl font-mono text-xs space-y-1 text-slate-100 shadow-xl">
              <div className="text-slate-400 text-[10px] font-bold">PROPULSION VALVE NODE</div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <Rocket className="w-4 h-4 text-cyan-400" />
                <span className={mism.detected ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {mism.actual?.valve_status || 'IDLE'}
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                PRESSURE: <strong className="text-white">{mism.actual?.thruster_pressure_bar || 0.0} bar</strong>
              </div>
            </div>
          </div>

          {/* Command-Response Telemetry Mismatch Monitor */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-3 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyan-400" />
                COMMAND-RESPONSE TELEMETRY MISMATCH MONITOR
              </span>
              {mism.detected && (
                <span className="bg-rose-950 text-rose-300 text-[10px] px-2.5 py-0.5 rounded border border-rose-500/50 font-bold animate-pulse">
                  MISMATCH SCORE: {(mism.score * 100).toFixed(1)}%
                </span>
              )}
            </div>

            {/* State Comparison Table */}
            <div className="grid grid-cols-2 gap-3">
              {/* Expected State */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
                <span className="text-cyan-400 font-bold text-[10px] uppercase block">
                  EXPECTED SPACECRAFT STATE (DIGITAL TWIN MODEL)
                </span>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Main Valve Status:</span>
                    <strong className="text-emerald-400">{mism.expected?.valve_status || 'CLOSED'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Thruster Chamber Pressure:</span>
                    <strong className="text-emerald-400">{mism.expected?.thruster_pressure_bar || 0.0} bar</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Expected ΔV Velocity:</span>
                    <strong className="text-emerald-400">{mism.expected?.delta_v_ms || 0.0} m/s</strong>
                  </div>
                </div>
              </div>

              {/* Actual Telemetry */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
                <span className="text-rose-400 font-bold text-[10px] uppercase block">
                  ACTUAL DOWNLINK TELEMETRY SNAPSHOT
                </span>
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Main Valve Status:</span>
                    <strong className={mism.detected ? 'text-rose-400' : 'text-slate-300'}>
                      {mism.actual?.valve_status || 'CLOSED'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Thruster Chamber Pressure:</span>
                    <strong className={mism.detected ? 'text-rose-400' : 'text-slate-300'}>
                      {mism.actual?.thruster_pressure_bar || 0.0} bar
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Actual ΔV Velocity:</span>
                    <strong className={mism.detected ? 'text-rose-400' : 'text-slate-300'}>
                      {mism.actual?.delta_v_ms || 0.0} m/s
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Abort Command Action Bar */}
            {demoStatus?.fdir?.recommendation === 'ABORT_MANEUVER' && !demoStatus?.abort_executed && (
              <button
                onClick={handleAbortManeuver}
                className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-rose-950/50 animate-bounce mt-2"
              >
                <AlertOctagon className="w-4 h-4" />
                EXECUTE RECOMMENDED ACTION (`ABORT_MANEUVER`)
              </button>
            )}

            {demoStatus?.safe_state_recovered && (
              <div className="bg-emerald-950/90 border border-emerald-500/60 p-3 rounded-lg text-emerald-300 font-bold text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                MANEUVER ABORTED — SAFE RECOVERY STATE RESUMED
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1/3 width): Explainability Panel & Event Timeline */}
        <div className="space-y-4">
          {/* Decision Explainability Panel */}
          {explainData && (
            <ExplainabilityPanel
              action={explainData.action}
              confidencePct={explainData.confidence_pct}
              evidence={explainData.evidence}
              alternatives={explainData.alternatives_considered}
              whySelected={explainData.why_selected}
              educationalDisclaimer={explainData.educational_disclaimer}
            />
          )}

          {/* Chronological Mission Event Timeline */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-2 shadow-xl">
            <div className="flex items-center justify-between text-slate-400 font-bold uppercase text-[10px] border-b border-slate-800 pb-2">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" /> CHRONOLOGICAL MISSION TIMELINE
              </span>
              <button onClick={fetchReplay} className="text-cyan-400 hover:underline text-[9px]">
                LOAD REPLAY
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {demoStatus?.event_timeline?.map((ev: any, idx: number) => (
                <div key={idx} className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] space-y-0.5">
                  <div className="flex justify-between text-slate-500 font-bold">
                    <span className="text-cyan-400 flex items-center gap-1">
                      <CornerDownRight className="w-3 h-3 text-purple-400" /> {ev.event}
                    </span>
                    <span>{ev.time}</span>
                  </div>
                  <div className="text-slate-300 pl-4">{ev.detail}</div>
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
