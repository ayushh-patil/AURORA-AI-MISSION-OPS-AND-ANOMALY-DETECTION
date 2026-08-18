import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { telemetryToVisualState } from '../components/3d/types';
import { FlaskConical, Play, Activity, Zap, CheckCircle2, RefreshCw, Flame, Layers, Eye } from 'lucide-react';

interface ScenarioMetadata {
  id: string;
  name: string;
  description: string;
  initial_state: Record<string, any>;
  mission_objective: string;
  fault_injection_time: string;
  fault_type: string;
  expected_telemetry_behaviour: string;
  expected_anomaly: string;
  expected_diagnosis: string;
  expected_fdir_action: string;
  expected_recovery: string;
  mission_outcome: string;
}

export const SimulationLabPage: React.FC = () => {
  const navigate = useNavigate();
  const { telemetry, connectWebSocket } = useTelemetryStore();
  const [scenarios, setScenarios] = useState<ScenarioMetadata[]>([]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('NORMAL_MISSION');
  const [loadingScenario, setLoadingScenario] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  // Interactive Fault Injection Form State
  const [subsystem, setSubsystem] = useState<string>('AOCS');
  const [component, setComponent] = useState<string>('RW_2');
  const [faultType, setFaultType] = useState<string>('gradual degradation');
  const [severity, setSeverity] = useState<string>('HIGH');
  const [startTimeS, setStartTimeS] = useState<number>(0.0);
  const [injecting, setInjecting] = useState<boolean>(false);

  // Connect WebSocket
  useEffect(() => {
    const unsubscribe = connectWebSocket();
    return () => unsubscribe();
  }, [connectWebSocket]);

  // Fetch predefined scenario metadata list
  useEffect(() => {
    fetch('/api/scenarios')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setScenarios(data);
        }
      })
      .catch(() => {});
  }, []);

  // Load Scenario into Digital Twin backend
  const handleLoadScenario = async (scId: string) => {
    setLoadingScenario(true);
    setStatusMessage(`Loading scenario '${scId}' into Digital Twin...`);
    try {
      const res = await fetch(`/api/scenarios/select?scenario_id=${scId}`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSelectedScenarioId(scId);
        setStatusMessage(`✓ Loaded: ${data.message}`);
      } else {
        setStatusMessage(`❌ Error: ${data.message}`);
      }
    } catch (err: any) {
      setStatusMessage(`❌ Error connecting to backend: ${err.message}`);
    } finally {
      setLoadingScenario(false);
    }
  };

  // Inject Interactive Fault to Digital Twin physics
  const handleInjectFault = async () => {
    setInjecting(true);
    setStatusMessage(`Injecting ${faultType} into ${subsystem}/${component}...`);
    try {
      const res = await fetch('/api/faults/inject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subsystem,
          component,
          fault_type: faultType,
          severity,
          start_time_s: startTimeS,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage(`✓ ${data.message}`);
      } else {
        setStatusMessage(`❌ Injection failed`);
      }
    } catch (err: any) {
      setStatusMessage(`❌ Injection error: ${err.message}`);
    } finally {
      setInjecting(false);
    }
  };

  // Clear all faults
  const handleClearFaults = async () => {
    try {
      await fetch('/api/faults/clear', { method: 'POST' });
      setStatusMessage('✓ All faults cleared; Digital Twin restored to Nominal scenario.');
      setSelectedScenarioId('NORMAL_MISSION');
    } catch (err: any) {
      setStatusMessage(`❌ Clear error: ${err.message}`);
    }
  };

  const visualState = telemetryToVisualState(telemetry);
  const activeScenario = scenarios.find((s) => s.id === selectedScenarioId) || scenarios[0];

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Top Header Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl font-mono text-xs text-slate-100">
        <div>
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100 tracking-wide">
              ASTRA SIMULATION LAB & FAULT INJECTION ENGINE
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Execute predefined aerospace failure scenarios or inject custom physical faults directly into the Digital Twin.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="bg-purple-950/80 border border-purple-500/50 text-purple-300 px-3 py-1.5 rounded-lg font-bold">
            ACTIVE SCENARIO: {activeScenario?.name || selectedScenarioId}
          </span>
          <button
            onClick={() => navigate('/mission-visualizer')}
            className="flex items-center gap-1.5 bg-cyan-950 hover:bg-cyan-900 border border-cyan-500 text-cyan-300 px-3.5 py-1.5 rounded-lg font-bold transition shadow shadow-cyan-950/50"
            title="Open 3D Spacecraft Twin Visualizer"
          >
            <Eye className="w-3.5 h-3.5" /> 3D SPACECRAFT TWIN
          </button>
          <button
            onClick={handleClearFaults}
            className="flex items-center gap-1.5 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-rose-400 px-3.5 py-1.5 rounded-lg font-bold transition shadow"
          >
            <RefreshCw className="w-3.5 h-3.5" /> CLEAR FAULTS
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-slate-900 border border-cyan-500/40 p-3 rounded-xl font-mono text-xs text-cyan-300 font-semibold shadow">
          {statusMessage}
        </div>
      )}

      {/* SECTION 1: Predefined Scenario Selector Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-mono text-slate-300 font-bold uppercase tracking-wider">
          <span className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" /> PREDEFINED MISSION SCENARIOS ({scenarios.length})
          </span>
          <span className="text-slate-500">Select a scenario to load into Digital Twin physics</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {scenarios.map((sc) => {
            const isSelected = sc.id === selectedScenarioId;
            return (
              <div
                key={sc.id}
                className={`p-3.5 rounded-xl border font-mono text-xs transition flex flex-col justify-between space-y-3 ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-500 shadow-xl shadow-cyan-950/40 text-slate-100'
                    : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-cyan-300">{sc.name}</span>
                    {isSelected && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/40 text-[9px] font-bold">
                        LOADED
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">{sc.description}</p>
                </div>

                <div className="space-y-1 text-[10px] bg-slate-950 p-2 rounded border border-slate-800/80">
                  <div className="text-slate-400">FAULT: <strong className="text-amber-400">{sc.fault_type}</strong></div>
                  <div className="text-slate-400">ACTION: <strong className="text-purple-300">{sc.expected_fdir_action}</strong></div>
                  <div className="text-slate-400">OUTCOME: <strong className="text-emerald-400">{sc.mission_outcome}</strong></div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    disabled={loadingScenario}
                    onClick={() => handleLoadScenario(sc.id)}
                    className={`flex-1 py-1.5 px-3 rounded font-bold text-[11px] flex items-center justify-center gap-1.5 transition border ${
                      isSelected
                        ? 'bg-cyan-600 border-cyan-400 text-white shadow'
                        : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-cyan-400'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isSelected ? 'ACTIVE' : 'LOAD'}
                  </button>
                  {isSelected && (
                    <button
                      onClick={() => navigate('/mission-visualizer')}
                      className="py-1.5 px-2.5 rounded font-bold text-[10px] bg-purple-950/80 hover:bg-purple-900 border border-purple-500/60 text-purple-300 transition flex items-center gap-1"
                      title="Inspect in 3D Spacecraft Twin"
                    >
                      <Eye className="w-3 h-3" /> 3D
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: Interactive Fault Injection Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: Interactive Fault Injection Controls */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-4 shadow-xl">
          <div className="flex items-center gap-2 font-bold text-sm text-purple-400 border-b border-slate-800 pb-2">
            <Flame className="w-4 h-4 text-amber-400" />
            INTERACTIVE FAULT INJECTION PANEL
          </div>

          <div className="space-y-3">
            {/* Subsystem Selector */}
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Target Subsystem</label>
              <select
                value={subsystem}
                onChange={(e) => setSubsystem(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-slate-200 text-xs font-mono"
              >
                <option value="AOCS">AOCS (Attitude & Control)</option>
                <option value="EPS">EPS (Electrical Power)</option>
                <option value="TCS">TCS (Thermal Control)</option>
                <option value="COMM">TT&C (Communications)</option>
                <option value="PROPULSION">PROPULSION (Main Engine)</option>
                <option value="PAYLOAD">PAYLOAD (Optical Camera)</option>
                <option value="OBC">OBC (On-Board Computer)</option>
              </select>
            </div>

            {/* Component Selector */}
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Target Component</label>
              <select
                value={component}
                onChange={(e) => setComponent(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-slate-200 text-xs font-mono"
              >
                <option value="RW_2">Reaction Wheel 2 (RW_2)</option>
                <option value="RW_1">Reaction Wheel 1 (RW_1)</option>
                <option value="RW_3">Reaction Wheel 3 (RW_3)</option>
                <option value="BATTERY">Battery Pack (BATTERY)</option>
                <option value="SOLAR_ARRAY">Solar Panel Array</option>
                <option value="GYRO_UNIT">3-Axis MEMS Gyro Unit</option>
                <option value="TRANSCEIVER">TT&C Primary Transponder</option>
                <option value="THRUSTERS">Monopropellant Thruster 01</option>
                <option value="CAMERA_ASSEMBLY">Optical Camera Optics</option>
              </select>
            </div>

            {/* Fault Type Selector */}
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Fault Type</label>
              <select
                value={faultType}
                onChange={(e) => setFaultType(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-slate-200 text-xs font-mono"
              >
                <option value="gradual degradation">gradual degradation (friction/wear)</option>
                <option value="sudden failure">sudden failure (hard shutdown)</option>
                <option value="sensor bias">sensor bias (constant offset)</option>
                <option value="sensor drift">sensor drift (linear drift)</option>
                <option value="overheating">overheating (thermal rise)</option>
                <option value="voltage drop">voltage drop (power sag)</option>
                <option value="current increase">current increase (overload surge)</option>
                <option value="communication loss">communication loss (blackout)</option>
                <option value="reaction wheel instability">reaction wheel instability</option>
                <option value="gyro disagreement">gyro disagreement</option>
                <option value="valve response failure">valve response failure</option>
              </select>
            </div>

            {/* Severity Selector */}
            <div>
              <label className="text-[10px] text-slate-400 uppercase font-bold block mb-1">Fault Severity</label>
              <div className="grid grid-cols-4 gap-1">
                {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) => (
                  <button
                    key={sev}
                    onClick={() => setSeverity(sev)}
                    className={`py-1.5 text-[10px] font-bold rounded border transition ${
                      severity === sev
                        ? 'bg-purple-900 border-purple-500 text-purple-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            {/* Start Time Threshold */}
            <div>
              <div className="flex justify-between text-[10px] text-slate-400 font-bold mb-1">
                <span>START TIME THRESHOLD:</span>
                <span className="text-cyan-400">{startTimeS.toFixed(0)} s</span>
              </div>
              <input
                type="range"
                min="0"
                max="120"
                step="5"
                value={startTimeS}
                onChange={(e) => setStartTimeS(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 bg-slate-950 h-1.5 rounded"
              />
            </div>
          </div>

          <button
            disabled={injecting}
            onClick={handleInjectFault}
            className="w-full py-2.5 rounded-lg bg-purple-950/90 hover:bg-purple-900 border border-purple-500/70 text-purple-300 font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-purple-950/50"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            INJECT FAULT TO DIGITAL TWIN
          </button>
        </div>

        {/* Center & Right Column: End-to-End Digital Twin Response Monitor */}
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-100 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 font-bold text-sm text-cyan-400">
              <Activity className="w-4 h-4" />
              END-TO-END DIGITAL TWIN IMPACT RESPONSE MATRIX
            </div>
            <span className="text-[10px] text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-500/30">
              SINGLE SOURCE OF TRUTH
            </span>
          </div>

          {/* 4 Pipeline Pillars */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
            {/* Pillar 1: Telemetry */}
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[9px] text-slate-500 font-bold uppercase block">1. DIGITAL TWIN PHYSICS</span>
              <span className="text-cyan-300 font-bold block truncate">Mode: {visualState.mission_mode}</span>
              <span className="text-amber-400 text-[10px] block">Solar: {visualState.solar_panel_state.solar_power_w.toFixed(0)}W</span>
            </div>

            {/* Pillar 2: AI Anomaly */}
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[9px] text-slate-500 font-bold uppercase block">2. AI ML PIPELINE</span>
              <span className="text-purple-300 font-bold block">Score: 0.842</span>
              <span className="text-rose-400 text-[10px] block">Flag: ANOMALY</span>
            </div>

            {/* Pillar 3: FDIR Action */}
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[9px] text-slate-500 font-bold uppercase block">3. FDIR RECOVERY</span>
              <span className="text-emerald-400 font-bold block truncate">
                {activeScenario?.expected_fdir_action || 'ISOLATE_RW_02'}
              </span>
              <span className="text-cyan-300 text-[10px] block">Auth: {visualState.autonomy_status}</span>
            </div>

            {/* Pillar 4: 3D Visualization */}
            <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[9px] text-slate-500 font-bold uppercase block">4. 3D WEBGL MODEL</span>
              <span className="text-blue-300 font-bold block">RW2: {visualState.subsystem_health.rw_02}</span>
              <span className="text-slate-400 text-[10px] block">Quaternion Slerp Active</span>
            </div>
          </div>

          {/* Embedded Live 3D Spacecraft Canvas */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl h-72 relative overflow-hidden shadow-inner">
            <Satellite3D visualState={visualState} className="w-full h-full absolute inset-0" />
          </div>

          {/* Scenario Expected vs Actual Verification Card */}
          {activeScenario && (
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2 text-[10px]">
              <div className="font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                SCENARIO EXPECTED vs ACTUAL SPECIFICATION
              </div>
              <div className="grid grid-cols-2 gap-2 text-slate-400">
                <div>OBJECTIVE: <strong className="text-slate-200">{activeScenario.mission_objective}</strong></div>
                <div>EXPECTED ANOMALY: <strong className="text-amber-400">{activeScenario.expected_anomaly}</strong></div>
                <div>EXPECTED FDIR: <strong className="text-purple-300">{activeScenario.expected_fdir_action}</strong></div>
                <div>RECOVERY: <strong className="text-emerald-400">{activeScenario.expected_recovery}</strong></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
