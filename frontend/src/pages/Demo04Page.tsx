import React, { useEffect, useState } from 'react';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { MissionReplayPlayer } from '../components/MissionReplayPlayer';
import { ExplainabilityPanel } from '../components/ExplainabilityPanel';
import { DemoRunner, DemoConfig } from '../components/DemoRunner';
import { telemetryToVisualState } from '../components/3d/types';
import { Activity, Play, CheckCircle2, Terminal, Info, CornerDownRight, Zap, RefreshCw } from 'lucide-react';

const DEMO04_CONFIG: DemoConfig = {
  id: '04',
  title: 'DEMO 04 — Redundant Sensor Fault',
  subtitle: 'AOCS — Gyroscope bias & sensor arbitration',
  startEndpoint: '/api/demo/04/start',
  statusEndpoint: '/api/demo/04/status',
  accentColor: 'violet',
  demoScenario: '04',
};

export const Demo04Page: React.FC = () => {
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

  // Poll Demo 04 status & explainability every 1s
  useEffect(() => {
    const fetchStatus = () => {
      fetch('/api/demo/04/status')
        .then((res) => res.json())
        .then((data) => setDemoStatus(data))
        .catch(() => {});

      fetch('/api/demo/04/explainability')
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
    fetch('/api/demo/04/replay')
      .then((res) => res.json())
      .then((data) => setReplayData(data))
      .catch(() => {});
  };

  // Start Demo 04
  const handleStartDemo = async () => {
    setLoading(true);
    setStatusMsg('Initializing DEMO 04 — Redundant Sensor Disagreement...');
    try {
      const res = await fetch('/api/demo/04/start?fault_delay_s=5.0', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setStatusMsg('✓ DEMO 04 Started. Triple-redundant accelerometers (A, B, C) nominal.');
      }
    } catch (err: any) {
      setStatusMsg(`❌ Error starting demo: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Inject Sensor C Bias Fault
  const handleInjectFault = async () => {
    try {
      await fetch('/api/demo/04/inject-fault', { method: 'POST' });
      setStatusMsg('✓ Sensor C bias fault injected (+4.85 m/s²). Residual spike detected.');
    } catch (err: any) {
      setStatusMsg(`❌ Fault injection error: ${err.message}`);
    }
  };

  // Reconfigure to Healthy Sensors (A+B)
  const handleReconfigure = async () => {
    try {
      await fetch('/api/demo/04/reconfigure', { method: 'POST' });
      setStatusMsg('✓ Reconfigured to healthy pair (Sensors A & B). Sensor C isolated.');
    } catch (err: any) {
      setStatusMsg(`❌ Reconfiguration error: ${err.message}`);
    }
  };

  const visualState = telemetryToVisualState(telemetry);
  const sensors = demoStatus?.redundant_sensors || {};
  const residuals = demoStatus?.residual_matrix || {};
  const fdi = demoStatus?.fdi || {};

  return (
    <div className="space-y-4 font-sans select-none pb-12">
      {/* ── Unified 12-Step Demo Runner (primary evaluator interface) ── */}
      <DemoRunner config={DEMO04_CONFIG} />

      {/* Educational Simulation Disclaimer Banner */}
      <div className="bg-amber-950/80 border border-amber-500/60 rounded-xl p-3.5 flex items-start gap-3 text-amber-200 text-xs font-mono shadow-lg">
        <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold uppercase block text-amber-300">
            EDUCATIONAL SIMULATION DISCLAIMER
          </span>
          <p className="text-[11px] text-amber-200/90 mt-0.5 leading-relaxed">
            {demoStatus?.educational_disclaimer ||
              'This is an educational simulation inspired by publicly documented spacecraft FDI concepts. It does NOT reproduce any real spacecraft or its exact engineering implementation.'}
          </p>
        </div>
      </div>

      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              DEMO 04 — REDUNDANT SENSOR DISAGREEMENT
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Triple-Redundant Sensors (A, B, C) → Sensor C Bias Fault → Residual Matrix Calculation → Majority Voting Isolation → Reconfigure to Healthy Pair (A + B).
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            disabled={loading}
            onClick={handleStartDemo}
            className="flex items-center gap-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Play className="w-3.5 h-3.5" /> START DEMO 04
          </button>

          <button
            onClick={handleInjectFault}
            className="flex items-center gap-1.5 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Zap className="w-3.5 h-3.5" /> INJECT SENSOR C FAULT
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
        {/* Left Column (2/3 width): 3D Viewport & Redundant Residual Matrix Monitor */}
        <div className="lg:col-span-2 space-y-4">
          {/* 3D WebGL Satellite Canvas */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl h-[460px] relative overflow-hidden shadow-2xl">
            <Satellite3D visualState={visualState} className="w-full h-full absolute inset-0" />

            {/* Current Step HUD Banner */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-700/80 backdrop-blur-md px-3.5 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold shadow-xl flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full bg-cyan-400 animate-ping" />
              <span>STEP: {demoStatus?.step_name || 'STANDBY'}</span>
            </div>

            {/* Attitude Jitter Status HUD */}
            <div className="absolute top-4 right-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-800 backdrop-blur-md p-3 rounded-xl font-mono text-xs space-y-1 text-slate-100 shadow-xl">
              <div className="text-slate-400 text-[10px] font-bold">ESTIMATION ACCURACY</div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className={demoStatus?.reconfigured ? 'text-emerald-400' : (fdi.disagreement_detected ? 'text-amber-400 animate-pulse' : 'text-cyan-400')}>
                  {demoStatus?.reconfigured ? '100% RECOVERED (PAIRED A+B)' : (fdi.disagreement_detected ? 'JITTER PERTURBATION' : 'NOMINAL TRIPLE POOL')}
                </span>
              </div>
            </div>
          </div>

          {/* Triple-Redundant Sensor Readings & Residual Matrix Table */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyan-400" />
                TRIPLE-REDUNDANT SENSOR READINGS & RESIDUAL PAIR MATRIX
              </span>
              <span className="text-[10px] text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                THRESHOLD: {residuals.threshold_ms2 || 0.50} m/s²
              </span>
            </div>

            {/* Sensor Channels Grid */}
            <div className="grid grid-cols-3 gap-3">
              {/* Sensor A */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                  <span>ACCEL_A</span>
                  <span className="text-emerald-400">HEALTHY</span>
                </div>
                <div className="text-base font-bold text-slate-100">
                  {sensors.sensor_a?.reading_ms2?.toFixed(3) || '0.020'} <span className="text-xs text-slate-400 font-normal">m/s²</span>
                </div>
              </div>

              {/* Sensor B */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-bold">
                  <span>ACCEL_B</span>
                  <span className="text-emerald-400">HEALTHY</span>
                </div>
                <div className="text-base font-bold text-slate-100">
                  {sensors.sensor_b?.reading_ms2?.toFixed(3) || '0.010'} <span className="text-xs text-slate-400 font-normal">m/s²</span>
                </div>
              </div>

              {/* Sensor C */}
              <div className={`p-3 rounded-xl border space-y-1 ${
                sensors.sensor_c?.status === 'ISOLATED' ? 'bg-slate-950 border-slate-800 text-slate-500' :
                sensors.sensor_c?.status === 'SUSPECT' ? 'bg-rose-950/80 border-rose-500/80 text-rose-200' :
                'bg-slate-950 border-slate-800 text-slate-100'
              }`}>
                <div className="flex justify-between text-[10px] font-bold">
                  <span className={sensors.sensor_c?.status === 'SUSPECT' ? 'text-rose-300' : 'text-slate-400'}>ACCEL_C</span>
                  <span className={
                    sensors.sensor_c?.status === 'ISOLATED' ? 'text-slate-500' :
                    sensors.sensor_c?.status === 'SUSPECT' ? 'text-rose-400 font-bold animate-pulse' :
                    'text-emerald-400'
                  }>
                    {sensors.sensor_c?.status || 'HEALTHY'}
                  </span>
                </div>
                <div className="text-base font-bold">
                  {sensors.sensor_c?.reading_ms2?.toFixed(3) || '0.020'} <span className="text-xs font-normal opacity-70">m/s²</span>
                </div>
              </div>
            </div>

            {/* Pairwise Residual Matrix Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-[11px] flex justify-between">
                <span className="text-slate-400">r_AB (|A - B|):</span>
                <strong className="text-emerald-400">{residuals.r_ab?.toFixed(3) || '0.010'} m/s²</strong>
              </div>

              <div className={`p-2.5 rounded-lg border text-[11px] flex justify-between ${
                residuals.r_bc_exceeded ? 'bg-rose-950/60 border-rose-500/80 text-rose-200 font-bold' : 'bg-slate-950 border-slate-800'
              }`}>
                <span className="text-slate-400">r_BC (|B - C|):</span>
                <strong className={residuals.r_bc_exceeded ? 'text-rose-300' : 'text-emerald-400'}>
                  {residuals.r_bc?.toFixed(3) || '0.010'} m/s²
                </strong>
              </div>

              <div className={`p-2.5 rounded-lg border text-[11px] flex justify-between ${
                residuals.r_ca_exceeded ? 'bg-rose-950/60 border-rose-500/80 text-rose-200 font-bold' : 'bg-slate-950 border-slate-800'
              }`}>
                <span className="text-slate-400">r_CA (|C - A|):</span>
                <strong className={residuals.r_ca_exceeded ? 'text-rose-300' : 'text-emerald-400'}>
                  {residuals.r_ca?.toFixed(3) || '0.010'} m/s²
                </strong>
              </div>
            </div>

            {/* Reconfiguration Control Bar */}
            {fdi.disagreement_detected && !demoStatus?.reconfigured && (
              <button
                onClick={handleReconfigure}
                className="w-full py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-purple-950/50 animate-bounce mt-2"
              >
                <RefreshCw className="w-4 h-4" />
                EXECUTE RECONFIGURATION (`SWITCH_TO_REDUNDANT_SENSOR`)
              </button>
            )}

            {demoStatus?.reconfigured && (
              <div className="bg-emerald-950/90 border border-emerald-500/60 p-3 rounded-lg text-emerald-300 font-bold text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                SENSOR C ISOLATED — ESTIMATION RECONFIGURED TO HEALTHY PAIR (A & B)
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
