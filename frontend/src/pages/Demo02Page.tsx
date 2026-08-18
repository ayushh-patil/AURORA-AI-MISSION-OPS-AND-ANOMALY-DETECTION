import React, { useEffect, useState } from 'react';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { MissionReplayPlayer } from '../components/MissionReplayPlayer';
import { DemoRunner, DemoConfig } from '../components/DemoRunner';
import { telemetryToVisualState } from '../components/3d/types';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { Thermometer, Play, Flame, CheckCircle2, ShieldCheck, Activity, Terminal, TrendingUp, Clock, Zap } from 'lucide-react';

const DEMO02_CONFIG: DemoConfig = {
  id: '02',
  title: 'DEMO 02 — Battery Thermal Escalation',
  subtitle: 'EPS+TCS subsystem — Thermal runaway & predictive response',
  startEndpoint: '/api/demo/02/start',
  statusEndpoint: '/api/demo/02/status',
  startParams: 'heat_delay_s=5.0',
  accentColor: 'amber',
  demoScenario: '02',
};

export const Demo02Page: React.FC = () => {
  const { telemetry, history, connectWebSocket } = useTelemetryStore();
  const [demoStatus, setDemoStatus] = useState<any>(null);
  const [replayData, setReplayData] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Connect WebSocket
  useEffect(() => {
    const unsubscribe = connectWebSocket();
    return () => unsubscribe();
  }, [connectWebSocket]);

  // Poll Demo 02 status every 1s
  useEffect(() => {
    const fetchStatus = () => {
      fetch('/api/demo/02/status')
        .then((res) => res.json())
        .then((data) => setDemoStatus(data))
        .catch(() => {});
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch replay history
  const fetchReplay = () => {
    fetch('/api/demo/02/replay')
      .then((res) => res.json())
      .then((data) => setReplayData(data))
      .catch(() => {});
  };

  // Start Demo 02
  const handleStartDemo = async () => {
    setLoading(true);
    setStatusMsg('Initializing DEMO 02 — Battery Thermal Escalation & Predictive Response...');
    try {
      const res = await fetch('/api/demo/02/start?heat_delay_s=10.0', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setStatusMsg('✓ DEMO 02 Started. Battery temp nominal at ~28°C. Thermal load scheduled at t=10s.');
      }
    } catch (err: any) {
      setStatusMsg(`❌ Error starting demo: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Trigger Immediate Heat
  const handleTriggerHeat = async () => {
    try {
      await fetch('/api/demo/02/trigger-heat', { method: 'POST' });
      setStatusMsg('✓ Thermal load injected! Battery temperature rising continuously.');
    } catch (err: any) {
      setStatusMsg(`❌ Trigger error: ${err.message}`);
    }
  };

  // Execute Selected Response (DISABLE_PAYLOAD)
  const handleExecuteResponse = async () => {
    try {
      await fetch('/api/demo/02/execute-response', { method: 'POST' });
      setStatusMsg('✓ Executed selected response: DISABLE_PAYLOAD. Optical camera powered off; battery thermal load dissipating.');
    } catch (err: any) {
      setStatusMsg(`❌ Response execution error: ${err.message}`);
    }
  };

  const visualState = telemetryToVisualState(telemetry);
  const pred = demoStatus?.predictive || {};
  const respSim = demoStatus?.response_simulator || {};

  return (
    <div className="space-y-4 font-sans select-none pb-12">
      {/* ── Unified 12-Step Demo Runner (primary evaluator interface) ── */}
      <DemoRunner config={DEMO02_CONFIG} />

      {/* ── Divider ── */}
      <div className="flex items-center gap-3 py-2">
        <div className="flex-1 h-px bg-slate-800" />
        <span className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">DETAILED THERMAL PANEL</span>
        <div className="flex-1 h-px bg-slate-800" />
      </div>

      {/* Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <Thermometer className="w-5 h-5 text-rose-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              DEMO 02 — BATTERY THERMAL ESCALATION AND PREDICTIVE RESPONSE
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Gradual Thermal Elevation → Statistical & ML Anomaly Detection → Predictive Time-to-Threshold Modeling → Response Candidate Simulation → Safest Mission-Preserving Action (`DISABLE_PAYLOAD`).
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          <button
            disabled={loading}
            onClick={handleStartDemo}
            className="flex items-center gap-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Play className="w-3.5 h-3.5" /> START DEMO 02
          </button>

          <button
            onClick={handleTriggerHeat}
            className="flex items-center gap-1.5 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <Flame className="w-3.5 h-3.5" /> INJECT HEAT LOAD NOW
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-slate-900 border border-rose-500/40 p-3 rounded-xl font-mono text-xs text-rose-300 font-semibold shadow">
          {statusMsg}
        </div>
      )}

      {/* Main Workstation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column (2/3 width): 3D Viewport & Empirical Temperature Curve */}
        <div className="lg:col-span-2 space-y-4">
          {/* 3D WebGL Satellite Canvas */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl h-[460px] relative overflow-hidden shadow-2xl">
            <Satellite3D visualState={visualState} className="w-full h-full absolute inset-0" />

            {/* Current Step HUD Banner */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-700/80 backdrop-blur-md px-3.5 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold shadow-xl flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full bg-rose-400 animate-ping" />
              <span>STEP: {demoStatus?.step_name || 'STANDBY'}</span>
            </div>

            {/* Battery Thermal Overlay HUD */}
            <div className="absolute top-4 right-4 z-20 pointer-events-none bg-slate-900/90 border border-slate-800 backdrop-blur-md p-3 rounded-xl font-mono text-xs space-y-1 text-slate-100 shadow-xl">
              <div className="text-slate-400 text-[10px] font-bold">BATTERY THERMAL NODE</div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <Thermometer className="w-4 h-4 text-rose-400" />
                <span className={(telemetry?.battery_temperature ?? 28.0) > 45 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                  {(telemetry?.battery_temperature ?? 28.0).toFixed(1)}°C
                </span>
              </div>
              <div className="text-[10px] text-slate-400">
                BUS VOLTAGE: <strong className="text-white">{(telemetry?.bus_voltage ?? 28.0).toFixed(1)}V</strong>
              </div>
            </div>
          </div>

          {/* Empirical Temperature Recovery Chart */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-2 shadow-xl">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-rose-400" />
                EMPIRICAL TELEMETRY: BATTERY TEMPERATURE vs SAFE THRESHOLD (55°C)
              </span>
              <span className="text-[10px] text-rose-300">
                Current: <strong className="text-white">{(telemetry?.battery_temperature ?? 28.0).toFixed(1)}°C</strong>
              </span>
            </div>

            <div className="h-36 bg-slate-950 rounded-xl border border-slate-800 p-2">
              {history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <XAxis dataKey="timestamp" hide />
                    <YAxis hide domain={[20, 65]} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '10px' }} />
                    <ReferenceLine y={55} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'CRITICAL 55°C', fill: '#ef4444', fontSize: 9 }} />
                    <Line type="monotone" dataKey="battery_temperature" stroke="#f43f5e" strokeWidth={2} dot={false} name="Battery Temp (°C)" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-500">
                  Telemetry temperature curve loading...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (1/3 width): Predictive Analytics & Response Simulator */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="font-bold text-sm text-rose-400">
                PREDICTIVE ANALYTICS CARD
              </div>
              <span className="text-[10px] text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-500/40 font-bold">
                STAT & ML ENGINE
              </span>
            </div>

            {/* 1. Predictive Metrics Display */}
            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2 text-[11px]">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">CURRENT VALUE</span>
                  <span className="text-white font-bold text-xs">{pred.current_value_c || 28.0}°C</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">THERMAL TREND</span>
                  <span className="text-amber-400 font-bold text-xs flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" />
                    +{pred.trend_deg_s || 0.0}°C/s
                  </span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">PREDICTED PEAK</span>
                  <span className="text-rose-400 font-bold text-xs">{pred.predicted_peak_c || 28.0}°C</span>
                </div>
                <div className="bg-slate-900 p-2 rounded border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">TIME-TO-THRESHOLD</span>
                  <span className="text-purple-300 font-bold text-xs flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {pred.time_to_threshold_s || 999.0}s
                  </span>
                </div>
              </div>

              <div className="bg-slate-900 p-2 rounded border border-slate-800 flex items-center justify-between text-[10px]">
                <span className="text-slate-400">ANOMALY CONFIDENCE (ML):</span>
                <span className="text-emerald-400 font-bold">{pred.anomaly_confidence_pct || 12.0}%</span>
              </div>
            </div>

            {/* 2. Response Simulator Matrix */}
            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2.5">
              <div className="text-slate-400 font-bold uppercase text-[10px] flex items-center justify-between">
                <span>RESPONSE SIMULATION MATRIX</span>
                <span className="text-cyan-400">4 CANDIDATES EVALUATED</span>
              </div>

              <div className="space-y-1.5">
                {respSim.candidates?.map((cand: any) => (
                  <div
                    key={cand.id}
                    className={`p-2 rounded-lg border text-[10px] space-y-1 transition ${
                      cand.selected
                        ? 'bg-purple-950/80 border-purple-500/80 text-purple-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className={cand.selected ? 'text-cyan-300' : 'text-slate-300'}>{cand.name}</span>
                      <span className={cand.selected ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {cand.selected ? 'SELECTED' : cand.risk_level}
                      </span>
                    </div>
                    <div className="text-[9px] text-slate-400">
                      Simulated Temp: <strong>{cand.predicted_temp_c}°C</strong> | Outcome: <strong className="text-white">{cand.outcome}</strong>
                    </div>
                  </div>
                ))}
              </div>

              {/* Action Button */}
              {!demoStatus?.response_executed ? (
                <button
                  onClick={handleExecuteResponse}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950/50 animate-bounce mt-2"
                >
                  <Zap className="w-4 h-4" />
                  EXECUTE SAFEST RESPONSE (`DISABLE_PAYLOAD`)
                </button>
              ) : (
                <div className="bg-emerald-950/90 border border-emerald-500/60 p-3 rounded-lg text-emerald-300 font-bold text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  RESPONSE EXECUTED — PAYLOAD DISABLED
                </div>
              )}
            </div>

            {/* 3. Thermal Recovery Verified Badge */}
            {demoStatus?.thermal_recovered && (
              <div className="bg-emerald-950/90 border-2 border-emerald-500 rounded-xl p-4 text-emerald-300 space-y-2 shadow-2xl animate-in fade-in duration-300">
                <div className="flex items-center gap-2 font-bold text-base text-emerald-300">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  THERMAL RECOVERY VERIFIED
                </div>
                <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                  <ShieldCheck className="w-5 h-5 text-cyan-400" />
                  SAFE OPERATING ENVELOPE PRESERVED
                </div>
                <p className="text-[10px] text-emerald-200">
                  Optical camera disabled. Battery thermal load dissipated; temperature stabilized &lt;32.0°C.
                </p>
              </div>
            )}
          </div>

          {/* Event Timeline Log */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between text-slate-400 font-bold uppercase text-[10px]">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-rose-400" /> EVENT TIMELINE
              </span>
              <button onClick={fetchReplay} className="text-cyan-400 hover:underline text-[9px]">
                LOAD REPLAY
              </button>
            </div>

            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {demoStatus?.event_timeline?.map((ev: any, idx: number) => (
                <div key={idx} className="bg-slate-950 p-2 rounded border border-slate-800 text-[10px] space-y-0.5">
                  <div className="flex justify-between text-slate-500 font-bold">
                    <span className="text-rose-400">{ev.event}</span>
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
