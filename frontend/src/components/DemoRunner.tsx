import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play, Pause, RotateCcw, SkipForward,
  ShieldAlert, ShieldCheck, CheckCircle2, Terminal,
  Activity, Cpu, Zap, MessageSquare,
} from 'lucide-react';
import { DemoTimeline, DEMO_STEPS } from './DemoTimeline';
import { Satellite3D } from './3d/Satellite3D';
import { telemetryToVisualState } from './3d/types';
import { useTelemetryStore } from '../lib/useTelemetry';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';

// ─── Plain-language explainer for each step ────────────────────────────────
const STEP_EXPLAINER: Record<number, string> = {
  0:  'The demo is ready. Click "RUN DEMO" to watch ASTRA\'s autonomous fault handling pipeline from start to finish.',
  1:  'Resetting the simulation. All subsystems return to nominal state — fresh start, no prior faults.',
  2:  'Loading the scenario into the Digital Twin. The physics engine is primed with the specific fault conditions for this demo.',
  3:  'Simulation is now running. The Digital Twin is ticking forward in time, generating real physics-based telemetry.',
  4:  'The mission timeline is playing. ASTRA-01 is in its normal operational mode — imaging pass in progress.',
  5:  'Live telemetry is streaming from the Digital Twin. Watch the attitude error, RW speeds, and power readings update in real time.',
  6:  'The AI anomaly detector has flagged an abnormal telemetry pattern! The ML pipeline is cross-referencing against nominal baselines.',
  7:  'ASTRA\'s AI is performing root cause analysis. It is comparing current sensor readings against trained fault signatures to identify the problem.',
  8:  'The FDIR (Fault Detection, Isolation, and Recovery) engine has diagnosed the fault and selected a validated recovery action. Awaiting governance approval.',
  9:  'The recovery command has been dispatched to the Digital Twin. The spacecraft hardware is now executing the corrective action.',
  10: 'Watch the 3D model react! The affected component changes state visually — driven entirely by the backend Digital Twin, not animation.',
  11: 'ASTRA is empirically verifying recovery by comparing pre- and post-action telemetry deltas from the Digital Twin.',
  12: 'Mission outcome confirmed. The spacecraft has returned to nominal operations. This entire sequence ran autonomously — no human intervention required.',
};

// ─── Step durations in ms ──────────────────────────────────────────────────
const STEP_DURATIONS_MS: Record<number, number> = {
  1: 1200, 2: 1500, 3: 1000, 4: 2000,
  5: 2500, 6: 3000, 7: 3000, 8: 3500,
  9: 2000, 10: 3000, 11: 2500, 12: 2000,
};

const DEMO_STEP9_ACTIONS: Record<string, [string, string]> = {
  '01': ['/api/demo/01/trigger-fault', '/api/demo/01/approve'],
  '02': ['/api/demo/02/trigger-heat', '/api/demo/02/execute-response'],
  '03': ['/api/demo/03/send-command', '/api/demo/03/abort-maneuver'],
  '04': ['/api/demo/04/inject-fault', '/api/demo/04/reconfigure'],
};

const ACCENT_BORDER: Record<string, string> = {
  cyan: 'border-cyan-500/50',
  amber: 'border-amber-500/50',
  rose: 'border-rose-500/50',
  violet: 'border-violet-500/50',
};

const CHART_CONFIG: Record<string, { title: string; primary: string; secondary: string; primaryKey: keyof import('../lib/types').TelemetryHistoryPoint; secondaryKey: keyof import('../lib/types').TelemetryHistoryPoint }> = {
  '01': { title: 'ATTITUDE ERROR RECOVERY CURVE', primary: 'Attitude Error (°)', secondary: 'Battery SoC (%)', primaryKey: 'attitude_error', secondaryKey: 'battery_soc' },
  '02': { title: 'BATTERY THERMAL TREND', primary: 'Battery Temp (°C)', secondary: 'Battery SoC (%)', primaryKey: 'battery_temperature', secondaryKey: 'battery_soc' },
  '03': { title: 'ORBIT MANEUVER TELEMETRY', primary: 'RW1 Speed (RPM)', secondary: 'Attitude Error (°)', primaryKey: 'rw1_speed', secondaryKey: 'attitude_error' },
  '04': { title: 'SENSOR DISAGREEMENT MONITOR', primary: 'RW Deck Temp (°C)', secondary: 'Attitude Error (°)', primaryKey: 'rw_deck_temp', secondaryKey: 'attitude_error' },
};

export const DEMO_SCENARIO_DEFAULTS: Record<string, {
  anomalyLabel: string;
  anomalyScore: number;
  subsystem: string;
  component: string;
  rootCause: string;
  severity: string;
  confidence: number;
  actionId: string;
  actionDesc: string;
  outcome: string;
  defaultEvents: Array<{ time: string; event: string; detail: string }>;
}> = {
  '01': {
    anomalyLabel: 'Reaction Wheel 2 Elevated Bearing Friction (Friction Surge 8.0x)',
    anomalyScore: 0.88,
    subsystem: 'AOCS',
    component: 'RW_2 (Reaction Wheel 2)',
    rootCause: 'Mechanical bearing friction causing speed degradation and pointing deviation',
    severity: 'HIGH',
    confidence: 0.92,
    actionId: 'ISOLATE_RW_02',
    actionDesc: 'Isolate degraded wheel, restore 3-wheel momentum control across healthy pyramid wheels',
    outcome: 'RW-02 isolated. AOCS momentum redistributed across remaining 3 wheels; attitude error reduced to <0.5°.',
    defaultEvents: [
      { time: 't+0.0s', event: 'NORMAL MISSION', detail: 'ASTRA-01 optical imaging pass in nominal Sun-Synch orbit.' },
      { time: 't+15.0s', event: 'FAULT INJECTED', detail: 'RW-02 friction surge 8.0x; attitude error exceeds 2.0°.' },
      { time: 't+16.5s', event: 'ANOMALY DETECTED', detail: 'Isolation Forest flags RW-02 anomaly score 0.88.' },
      { time: 't+18.0s', event: 'FDIR DIAGNOSIS', detail: 'Root cause confirmed as RW-02 mechanical friction; recommends ISOLATE_RW_02.' },
      { time: 't+20.0s', event: 'RECOVERY EXECUTED', detail: 'RW-02 powered down; momentum redistributed to 3-wheel pyramid mode.' },
      { time: 't+25.0s', event: 'RECOVERY VERIFIED', detail: 'Attitude pointing error stabilized at 0.38° (Nominal).' },
    ],
  },
  '02': {
    anomalyLabel: 'Battery Pack Thermal Runaway Risk (Heating Rate +1.5°C/s)',
    anomalyScore: 0.945,
    subsystem: 'EPS / TCS',
    component: 'Battery Pack & Payload Bus',
    rootCause: 'High payload discharge current causing rapid battery temperature rise',
    severity: 'CRITICAL',
    confidence: 0.95,
    actionId: 'DISABLE_PAYLOAD',
    actionDesc: 'Disable optical imaging payload (shed 45W draw) to stabilize battery temperature below 34°C',
    outcome: 'Optical imaging payload disabled. Battery temperature stabilized below 34.0°C; EPS thermal runaway averted.',
    defaultEvents: [
      { time: 't+0.0s', event: 'NORMAL MISSION', detail: 'Imaging pass active with 45W payload draw.' },
      { time: 't+10.0s', event: 'THERMAL SURGE', detail: 'Battery pack temperature begins continuous +1.5°C/s rise.' },
      { time: 't+12.5s', event: 'PREDICTIVE ANOMALY', detail: 'Forecast predicts crossing 55°C critical threshold in 18s.' },
      { time: 't+14.0s', event: 'RESPONSE EVALUATION', detail: 'Response Simulator evaluates 4 actions; DISABLE_PAYLOAD selected as optimal.' },
      { time: 't+15.0s', event: 'LOAD SHED DISPATCHED', detail: 'CMD_DISABLE_PAYLOAD executed; payload power dropped to 0W.' },
      { time: 't+22.0s', event: 'THERMAL RECOVERY', detail: 'Battery temperature stabilized at 31.8°C (safe margin preserved).' },
    ],
  },
  '03': {
    anomalyLabel: 'Command-Response Mismatch — Main Thruster Latching Valve Closed',
    anomalyScore: 0.984,
    subsystem: 'Propulsion',
    component: 'Main Latching Valve 01',
    rootCause: 'Thruster valve unactuated; zero chamber pressure during active burn command',
    severity: 'CRITICAL',
    confidence: 0.98,
    actionId: 'ABORT_MANEUVER',
    actionDesc: 'Abort orbit-raising burn, safe propulsion feedlines, transition to Sun-Pointing Safe Hold',
    outcome: 'Orbit-raising maneuver aborted safely. Spacecraft stabilized in Sun-Pointing Safe Hold; propellant depletion and thermal shock prevented.',
    defaultEvents: [
      { time: 't+0.0s', event: 'ORBIT PREPARATION', detail: 'Propulsion feedlines primed for orbit-raising burn.' },
      { time: 't+5.0s', event: 'COMMAND DISPATCHED', detail: 'CMD_ORBIT_RAISE_BURN_01 sent to main thruster.' },
      { time: 't+6.2s', event: 'MISMATCH DETECTED', detail: 'Telemetry shows valve status CLOSED and chamber pressure 0.0 bar despite ACTIVE command.' },
      { time: 't+7.0s', event: 'ANOMALY FLAGGED', detail: 'Command-response mismatch detector triggered (score 0.984).' },
      { time: 't+8.5s', event: 'EMERGENCY ABORT', detail: 'FDIR executes ABORT_MANEUVER to prevent catalyst bed damage.' },
      { time: 't+12.0s', event: 'SAFE HOLD ESTABLISHED', detail: 'Thruster feedlines safed; spacecraft stabilized in Sun-Pointing Hold.' },
    ],
  },
  '04': {
    anomalyLabel: 'Sensor Residual Divergence — Accelerometer C Spike (r_BC = 4.86 m/s²)',
    anomalyScore: 0.972,
    subsystem: 'GNC / Navigation',
    component: 'Accelerometer Sensor C',
    rootCause: 'Sensor bias drift & noise spike causing residual matrix divergence',
    severity: 'HIGH',
    confidence: 0.96,
    actionId: 'ISOLATE_SENSOR_C',
    actionDesc: 'Isolate corrupt Sensor C from FDI voting matrix, reconfigure Kalman filter to healthy dual pair (A + B)',
    outcome: 'Sensor C successfully isolated from navigation Kalman filter. Residual dropped below 0.05 m/s²; guidance accuracy restored.',
    defaultEvents: [
      { time: 't+0.0s', event: 'TRIPLE REDUNDANCY', detail: 'Sensors A, B, C polling nominal readings (~0.02 m/s²).' },
      { time: 't+5.0s', event: 'BIAS INJECTED', detail: 'Sensor C reading spikes to 4.87 m/s².' },
      { time: 't+6.0s', event: 'RESIDUAL EXCEEDED', detail: 'Parity space residuals r_BC and r_CA exceed 0.50 m/s² threshold.' },
      { time: 't+7.5s', event: 'FAULT ISOLATED', detail: 'FDI voting matrix confirms Sensor C corrupt; Sensors A & B in agreement.' },
      { time: 't+8.5s', event: 'RECONFIGURATION', detail: 'Sensor C isolated; navigation filter switched to dual pair (A + B).' },
      { time: 't+14.0s', event: 'GUIDANCE INTEGRITY', detail: 'Attitude estimation variance normalized; pointing accuracy restored.' },
    ],
  },
};

// ─── Types ─────────────────────────────────────────────────────────────────
export interface DemoConfig {
  id: string;            // '01' | '02' | '03' | '04'
  title: string;
  subtitle: string;
  startEndpoint: string; // e.g. '/api/demo/01/start'
  statusEndpoint: string;
  startParams?: string;  // query params for start e.g. 'fault_delay_s=5.0'
  accentColor: string;   // Tailwind color token, e.g. 'cyan'
  demoScenario: '01' | '02' | '03' | '04';
}

interface DemoRunnerProps {
  config: DemoConfig;
}

// ─── Component ─────────────────────────────────────────────────────────────
export const DemoRunner: React.FC<DemoRunnerProps> = ({ config }) => {
  const { telemetry, history, connectionStatus } = useTelemetryStore();
  const [step, setStep]           = useState(0);
  const [paused, setPaused]       = useState(false);
  const [running, setRunning]     = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [demoStatus, setDemoStatus] = useState<any>(null);
  const [skipTarget, setSkipTarget] = useState<string>('6');

  const timerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef   = useRef(false);
  const statusPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Poll demo status ──────────────────────────────────────────────────
  useEffect(() => {
    const poll = () =>
      fetch(config.statusEndpoint)
        .then((r) => r.json())
        .then((d) => setDemoStatus(d))
        .catch(() => {});
    poll();
    statusPollRef.current = setInterval(poll, 1000);
    return () => { if (statusPollRef.current) clearInterval(statusPollRef.current); };
  }, [config.statusEndpoint]);

  // ── Step advance engine ───────────────────────────────────────────────
  const scheduleNext = useCallback((fromStep: number) => {
    if (pausedRef.current) return;
    const dur = STEP_DURATIONS_MS[fromStep] ?? 2000;
    timerRef.current = setTimeout(() => {
      const next = fromStep + 1;
      setStep(next);
      if (next <= 12) scheduleNext(next);
      else setRunning(false);
    }, dur);
  }, []);

  // ── Execute backend calls per step ────────────────────────────────────
  useEffect(() => {
    if (!running || step === 0) return;

    (async () => {
      try {
        if (step === 1) {
          // Reset simulation
          await fetch('/api/simulation/reset', { method: 'POST' });
          setStatusMsg('✓ Simulation reset. All subsystems nominal.');
        } else if (step === 2) {
          // Load scenario
          const url = `${config.startEndpoint}${config.startParams ? '?' + config.startParams : ''}`;
          const res = await fetch(url, { method: 'POST' });
          const d = await res.json();
          setStatusMsg(d.success ? `✓ Scenario loaded: ${d.message || config.title}` : `⚠ ${d.detail || 'Load failed'}`);
        } else if (step === 3) {
          // Start simulation
          await fetch('/api/simulation/start?speed_multiplier=1.0', { method: 'POST' });
          setStatusMsg('✓ Simulation running. Digital Twin ticking forward.');
        } else if (step === 9) {
          const [action1, action2] = DEMO_STEP9_ACTIONS[config.id] || [];
          if (action1) await fetch(action1, { method: 'POST' });
          if (action2) await fetch(action2, { method: 'POST' });
          setStatusMsg('✓ Recovery command dispatched to Digital Twin.');
        }
      } catch (err: any) {
        setStatusMsg(`⚠ Step ${step}: ${err.message}`);
      }
    })();
  }, [step, running, config]);

  // ── Run demo ──────────────────────────────────────────────────────────
  const handleRun = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    pausedRef.current = false;
    setPaused(false);
    setRunning(true);
    setStep(1);
    setStatusMsg('Starting demo...');
    scheduleNext(1);
  };

  // ── Pause ─────────────────────────────────────────────────────────────
  const handlePause = () => {
    pausedRef.current = true;
    setPaused(true);
    if (timerRef.current) clearTimeout(timerRef.current);
  };

  // ── Resume ────────────────────────────────────────────────────────────
  const handleResume = () => {
    pausedRef.current = false;
    setPaused(false);
    scheduleNext(step);
  };

  // ── Restart ───────────────────────────────────────────────────────────
  const handleRestart = async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    pausedRef.current = false;
    setPaused(false);
    setRunning(false);
    setStep(0);
    setStatusMsg('');
    try { await fetch('/api/simulation/reset', { method: 'POST' }); } catch {}
  };

  // ── Skip to event ─────────────────────────────────────────────────────
  const handleSkip = async () => {
    const target = parseInt(skipTarget, 10);
    if (isNaN(target) || target < 1 || target > 12) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    pausedRef.current = false;
    setPaused(false);
    setRunning(true);
    setStep(target);
    setStatusMsg(`⏭ Skipped to Step ${target}: ${DEMO_STEPS[target - 1]?.label}`);
    scheduleNext(target);
  };

  // ── Click a timeline step directly ────────────────────────────────────
  const handleStepClick = (s: number) => {
    if (!running && s !== step) return; // only skip when running
    if (timerRef.current) clearTimeout(timerRef.current);
    pausedRef.current = false;
    setPaused(false);
    setStep(s);
    scheduleNext(s);
  };

  // ── Cleanup ───────────────────────────────────────────────────────────
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const visualState = telemetryToVisualState(telemetry);
  const attError = telemetry?.attitude_error ?? 0;
  const batSoc   = telemetry?.battery_soc ?? 85;
  const rwHealth = [telemetry?.rw1_health, telemetry?.rw2_health, telemetry?.rw3_health, telemetry?.rw4_health];

  const chartCfg = CHART_CONFIG[config.id] || CHART_CONFIG['01'];
  const accentBorder = ACCENT_BORDER[config.accentColor] || ACCENT_BORDER.cyan;
  const isLive = connectionStatus === 'CONNECTED';

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4 pb-10">

      {/* ── Controls bar ─────────────────────────────────────────────── */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-3 shadow-xl">
        {/* Run */}
        {!running && (
          <button
            id="demo-run-btn"
            onClick={handleRun}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl font-bold text-sm transition shadow-lg shadow-emerald-900/40"
          >
            <Play className="w-4 h-4" /> RUN DEMO
          </button>
        )}

        {/* Pause / Resume */}
        {running && !paused && (
          <button
            id="demo-pause-btn"
            onClick={handlePause}
            className="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl font-bold text-sm transition shadow-lg shadow-amber-900/40"
          >
            <Pause className="w-4 h-4" /> PAUSE DEMO
          </button>
        )}
        {running && paused && (
          <button
            id="demo-resume-btn"
            onClick={handleResume}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-bold text-sm transition shadow-lg shadow-blue-900/40 animate-pulse"
          >
            <Play className="w-4 h-4" /> RESUME
          </button>
        )}

        {/* Restart */}
        <button
          id="demo-restart-btn"
          onClick={handleRestart}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 px-4 py-2 rounded-xl font-bold text-sm transition"
        >
          <RotateCcw className="w-4 h-4" /> RESTART
        </button>

        {/* Skip to event */}
        <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5">
          <span className="text-[10px] text-slate-500 font-bold uppercase">Skip to</span>
          <select
            id="demo-skip-select"
            value={skipTarget}
            onChange={(e) => setSkipTarget(e.target.value)}
            className="bg-transparent text-slate-300 text-xs font-mono focus:outline-none"
          >
            {DEMO_STEPS.map((s) => (
              <option key={s.id} value={s.id} className="bg-slate-900">
                {s.id}. {s.label}
              </option>
            ))}
          </select>
          <button
            id="demo-skip-btn"
            onClick={handleSkip}
            className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300 text-xs font-bold transition"
          >
            <SkipForward className="w-3.5 h-3.5" /> GO
          </button>
        </div>

        {/* Status message */}
        {statusMsg && (
          <span className="text-xs font-mono text-slate-400 ml-auto">{statusMsg}</span>
        )}
      </div>

      {/* ── Timeline ─────────────────────────────────────────────────── */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 pt-3 pb-1 shadow-xl">
        <DemoTimeline currentStep={step} paused={paused} onStepClick={handleStepClick} />
      </div>

      {/* ── "What is happening?" explainer ───────────────────────────── */}
      <div className={`bg-slate-900/95 border rounded-2xl p-4 shadow-xl flex items-start gap-3
        ${step > 0 ? 'border-cyan-500/30' : 'border-slate-800'}`}
      >
        <div className="p-2 bg-cyan-500/10 rounded-lg shrink-0">
          <MessageSquare className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <div className="text-[10px] font-mono font-bold text-cyan-500 uppercase tracking-widest mb-1">
            WHAT IS HAPPENING?
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {STEP_EXPLAINER[step] || STEP_EXPLAINER[0]}
          </p>
        </div>
      </div>

      {/* ── Main panels ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* LEFT: 3D + Telemetry chart */}
        <div className="lg:col-span-2 space-y-4">

          {/* 3D Viewport */}
          <div className={`bg-slate-950 border rounded-2xl h-[460px] relative overflow-hidden shadow-2xl shadow-[0_0_24px_rgba(6,182,212,0.15)]
            ${step >= 10 ? accentBorder : 'border-slate-800'}`}
          >
            <Satellite3D visualState={visualState} demoScenario={config.demoScenario} className="w-full h-full absolute inset-0" />

            {/* HUD overlay */}
            <div className="absolute top-4 left-4 z-20 pointer-events-none">
              <div className="bg-slate-900/90 backdrop-blur-md border border-slate-700/80 px-3 py-2 rounded-xl text-slate-100 font-mono text-xs font-bold flex items-center gap-2">
                <div className={`h-2 w-2 rounded-full ${isLive && running && !paused ? 'bg-cyan-400 animate-ping' : isLive ? 'bg-emerald-400' : 'bg-rose-500 animate-pulse'}`} />
                <span>{step > 0 ? `STEP ${step}: ${DEMO_STEPS[step - 1]?.label || 'COMPLETE'}` : isLive ? 'STANDBY — LIVE TWIN' : 'STANDBY — CONNECTING...'}</span>
              </div>
            </div>

            {/* Fault badge — scenario-specific label */}
            {step >= 6 && (demoStatus?.anomaly?.detected || demoStatus?.mismatch_monitor?.detected || step >= 8) && (
              <div className="absolute top-4 right-4 z-20 pointer-events-none">
                <div className="bg-rose-950/90 backdrop-blur-md border border-rose-500 px-3 py-1.5 rounded-xl font-mono text-xs font-bold text-rose-300 flex items-center gap-2 animate-pulse">
                  <ShieldAlert className="w-4 h-4" />
                  {demoStatus?.anomaly?.label || demoStatus?.mismatch_monitor?.label || 'FAULT ACTIVE'}
                </div>
              </div>
            )}
            {step >= 11 && demoStatus?.recovery_verified && (
              <div className="absolute bottom-4 left-4 z-20 pointer-events-none">
                <div className="bg-emerald-950/90 backdrop-blur-md border border-emerald-500 px-3 py-1.5 rounded-xl font-mono text-xs font-bold text-emerald-300 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  RECOVERY VERIFIED
                </div>
              </div>
            )}
          </div>

          {/* Live Telemetry Chart — visible from step 5 */}
          <div className={`bg-slate-900/95 border rounded-2xl p-4 space-y-3 shadow-xl transition-all
            ${step >= 5 ? 'border-cyan-500/30 opacity-100' : 'border-slate-800 opacity-40'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                LIVE TELEMETRY — {chartCfg.title}
              </span>
              <div className="flex items-center gap-4 text-[10px] font-mono">
                <span className="text-slate-500">ATT ERR: <span className="text-cyan-300 font-bold">{attError.toFixed(2)}°</span></span>
                <span className="text-slate-500">BAT SoC: <span className="text-emerald-300 font-bold">{batSoc.toFixed(1)}%</span></span>
                <span className={`${isLive ? 'text-emerald-400' : 'text-rose-400'}`}>{isLive ? '● LIVE' : '○ OFFLINE'}</span>
              </div>
            </div>
            <div className="h-28 bg-slate-950 rounded-xl border border-slate-800 p-2">
              {history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <XAxis dataKey="timestamp" hide />
                    <YAxis hide />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: '10px' }} />
                    <Line type="monotone" dataKey={chartCfg.primaryKey} stroke="#06b6d4" strokeWidth={1.5} dot={false} name={chartCfg.primary} />
                    <Line type="monotone" dataKey={chartCfg.secondaryKey} stroke="#10b981" strokeWidth={1.5} dot={false} name={chartCfg.secondary} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-600 text-xs font-mono">
                  Telemetry streaming when simulation runs...
                </div>
              )}
            </div>

            {/* RW health indicators */}
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((n) => {
                const h = rwHealth[n - 1] || 'HEALTHY';
                const color = h === 'ISOLATED' ? 'text-violet-400 border-violet-500/50' :
                              h === 'FAILED'   ? 'text-rose-400 border-rose-500/50' :
                              h === 'DEGRADED' ? 'text-amber-400 border-amber-500/50' :
                                                 'text-emerald-400 border-emerald-500/50';
                return (
                  <div key={n} className={`bg-slate-950 border rounded-lg p-2 text-center ${color}`}>
                    <div className="text-[9px] font-mono text-slate-500 mb-0.5">RW-0{n}</div>
                    <div className="text-[10px] font-bold">{h}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Anomaly + FDIR + Recovery + Timeline log */}
        <div className="space-y-3">
          {(() => {
            const scenarioDefaults = DEMO_SCENARIO_DEFAULTS[config.id] || DEMO_SCENARIO_DEFAULTS['01'];
            const activeAnomalyLabel = demoStatus?.anomaly?.label || scenarioDefaults.anomalyLabel;
            const activeAnomalyScore = demoStatus?.anomaly?.score ?? scenarioDefaults.anomalyScore;
            const activeSubsystem = demoStatus?.diagnosis?.affected_subsystem || scenarioDefaults.subsystem;
            const activeComponent = demoStatus?.diagnosis?.affected_component || scenarioDefaults.component;
            const activeRootCause = demoStatus?.diagnosis?.root_cause || scenarioDefaults.rootCause;
            const activeSeverity = demoStatus?.diagnosis?.severity || scenarioDefaults.severity;
            const activeConfidence = demoStatus?.diagnosis?.confidence ?? scenarioDefaults.confidence;
            const activeActionId = demoStatus?.recommended_action?.action_id || scenarioDefaults.actionId;
            const activeActionDesc = demoStatus?.recommended_action?.description || scenarioDefaults.actionDesc;
            const activeOutcome = demoStatus?.outcome || scenarioDefaults.outcome;
            const activeEvents = (demoStatus?.event_timeline && demoStatus.event_timeline.length > 0)
              ? demoStatus.event_timeline
              : (step >= 4 ? scenarioDefaults.defaultEvents.slice(0, Math.min(step - 2, scenarioDefaults.defaultEvents.length)) : []);

            return (
              <>
                {/* Anomaly Panel — step 6+ */}
                <div className={`bg-slate-900/95 border rounded-2xl p-4 space-y-3 shadow-xl transition-all
                  ${step >= 6 ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}
                >
                  <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> ANOMALY DETECTOR
                  </div>
                  {step >= 6 && (demoStatus?.anomaly?.detected || step >= 8) ? (
                    <div className="bg-rose-950/80 border border-rose-500/60 rounded-xl p-3 text-rose-200 space-y-1.5 animate-pulse">
                      <div className="flex items-center gap-2 font-bold text-sm text-rose-300">
                        <ShieldAlert className="w-4 h-4" /> ANOMALY DETECTED
                      </div>
                      <p className="text-[11px] font-semibold">{activeAnomalyLabel}</p>
                      <div className="text-[10px] text-rose-300">
                        ML Anomaly Score: <strong>{(activeAnomalyScore * 100).toFixed(1)}%</strong>
                      </div>
                    </div>
                  ) : step >= 6 ? (
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-500 text-xs font-mono">
                      Scanning telemetry for anomalies...
                      <span className="animate-pulse ml-1">▋</span>
                    </div>
                  ) : (
                    <div className="bg-emerald-950/60 border border-emerald-500/30 rounded-xl p-3 text-emerald-300 flex items-center gap-2 text-xs font-mono font-bold">
                      <ShieldCheck className="w-4 h-4" /> NOMINAL — NO ANOMALIES
                    </div>
                  )}
                </div>

                {/* AI Analysis Panel — step 7+ */}
                <div className={`bg-slate-900/95 border rounded-2xl p-4 space-y-3 shadow-xl transition-all
                  ${step >= 7 ? 'opacity-100 border-violet-500/30' : 'opacity-30 pointer-events-none border-slate-800'}`}
                >
                  <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <Cpu className="w-3.5 h-3.5 text-violet-400" /> AI ROOT CAUSE ANALYSIS
                  </div>
                  {step >= 7 ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        {[
                          ['Subsystem', activeSubsystem],
                          ['Component', activeComponent],
                          ['Root Cause', activeRootCause],
                          ['Severity',   activeSeverity],
                        ].map(([k, v]) => (
                          <div key={k} className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                            <span className="text-slate-600 block text-[9px]">{k}</span>
                            <span className="text-violet-300 font-bold">{v}</span>
                          </div>
                        ))}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono bg-slate-950 rounded-lg p-2 border border-slate-800 flex justify-between">
                        <span>Diagnostic Confidence:</span>
                        <span className="text-violet-300 font-bold">
                          {(activeConfidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-600 text-xs font-mono">Waiting for anomaly...</div>
                  )}
                </div>

                {/* FDIR Panel — step 8+ */}
                <div className={`bg-slate-900/95 border rounded-2xl p-4 space-y-3 shadow-xl transition-all
                  ${step >= 8 ? 'opacity-100 border-cyan-500/30' : 'opacity-30 pointer-events-none border-slate-800'}`}
                >
                  <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-cyan-400" /> FDIR ENGINE
                  </div>
                  {step >= 8 ? (
                    <div className="space-y-2">
                      <div className="bg-slate-950 border border-cyan-500/30 rounded-xl p-3">
                        <div className="text-[9px] text-slate-500 mb-1">RECOMMENDED ACTION</div>
                        <div className="text-cyan-300 font-bold text-sm">{activeActionId}</div>
                        <div className="text-[10px] text-slate-400 mt-1">{activeActionDesc}</div>
                      </div>
                      {step >= 9 && (
                        <div className="bg-emerald-950/60 border border-emerald-500/30 rounded-xl p-3 text-emerald-300 flex items-center gap-2 text-xs font-mono font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          {demoStatus?.action_executed || step >= 10 ? 'COMMAND EXECUTED' : 'COMMAND DISPATCHED'}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-slate-600 text-xs font-mono">Awaiting AI analysis...</div>
                  )}
                </div>

                {/* Recovery + Outcome — step 11+ */}
                {step >= 11 && (
                  <div className="bg-emerald-950/80 border-2 border-emerald-500 rounded-2xl p-4 space-y-2 shadow-2xl animate-in fade-in duration-500">
                    <div className="flex items-center gap-2 font-bold text-base text-emerald-300">
                      <CheckCircle2 className="w-6 h-6" />
                      {demoStatus?.recovery_verified || step >= 12 ? 'RECOVERY VERIFIED' : 'VERIFYING RECOVERY...'}
                    </div>
                    {step >= 12 && (
                      <>
                        <div className="flex items-center gap-2 font-bold text-sm text-cyan-300">
                          <ShieldCheck className="w-5 h-5" /> MISSION RESUMED — NOMINAL
                        </div>
                        <p className="text-[10px] text-emerald-200 leading-relaxed">
                          {activeOutcome}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {/* Event Timeline log */}
                <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-4 shadow-xl">
                  <div className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2 mb-2">
                    <Terminal className="w-3.5 h-3.5 text-cyan-400" /> EVENT LOG ({config.title.split('—')[1] || config.title})
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {activeEvents.length > 0 ? (
                      activeEvents.map((ev: any, i: number) => (
                        <div key={i} className="bg-slate-950 border border-slate-800 rounded-lg p-2 text-[10px] space-y-0.5">
                          <div className="flex justify-between">
                            <span className="text-cyan-400 font-bold">{ev.event}</span>
                            <span className="text-slate-500 font-mono">{ev.time}</span>
                          </div>
                          <div className="text-slate-400">{ev.detail}</div>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-600 text-xs font-mono text-center py-3">
                        Events will appear as the demo runs...
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
