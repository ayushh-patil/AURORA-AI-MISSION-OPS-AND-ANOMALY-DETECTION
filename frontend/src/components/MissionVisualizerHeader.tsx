import React, { useState } from 'react';
import { CameraPresetMode } from './3d/CameraManager';
import { Play, Pause, RotateCcw, StepForward, FastForward, Camera, HelpCircle, GitCommit, FlaskConical } from 'lucide-react';

export const SCENARIO_OPTIONS = [
  { id: 'NORMAL_MISSION', label: 'Normal Mission (Nominal)' },
  { id: 'REACTION_WHEEL_FAILURE', label: 'Demo 01: Reaction Wheel Failure (RW-02)' },
  { id: 'BATTERY_THERMAL_ESCALATION', label: 'Demo 02: Battery Thermal Runaway' },
  { id: 'ORBIT_RAISING_FAILURE', label: 'Demo 03: Orbit-Raising Thruster Mismatch' },
  { id: 'GYRO_DISAGREEMENT', label: 'Demo 04: Redundant Sensor Disagreement' },
  { id: 'COMMUNICATION_LOSS', label: 'COMM Loss & RF Dropout' },
  { id: 'PAYLOAD_POWER_CRISIS', label: 'Payload Power Surge' },
  { id: 'MULTIPLE_FAULTS', label: 'Cascading Multiple Faults' },
];

interface MissionVisualizerHeaderProps {
  cameraMode: CameraPresetMode;
  onSelectCameraMode: (mode: CameraPresetMode) => void;
  onOpenExplainability: () => void;
  onToggleCommandTracer: () => void;
  isTracerActive: boolean;
  activeScenarioId?: string;
  onSelectScenario?: (scenarioId: string) => void;
}

export const MissionVisualizerHeader: React.FC<MissionVisualizerHeaderProps> = ({
  cameraMode,
  onSelectCameraMode,
  onOpenExplainability,
  onToggleCommandTracer,
  isTracerActive,
  activeScenarioId = 'NORMAL_MISSION',
  onSelectScenario,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1.0);
  const [actionStatus, setActionStatus] = useState<string>('');

  const handlePlayPause = async () => {
    try {
      const endpoint = isPlaying ? '/api/simulation/start?speed_multiplier=0.0' : `/api/simulation/start?speed_multiplier=${speed}`;
      await fetch(endpoint, { method: 'POST' });
      setIsPlaying(!isPlaying);
      setActionStatus(isPlaying ? 'Simulation Paused' : 'Simulation Resumed');
    } catch (e) {
      setActionStatus('Sim Control Error');
    }
  };

  const handleSpeed = async (mult: number) => {
    try {
      await fetch(`/api/simulation/start?speed_multiplier=${mult}`, { method: 'POST' });
      setSpeed(mult);
      setIsPlaying(true);
      setActionStatus(`Speed set to ${mult}x`);
    } catch (e) {
      setActionStatus('Speed Change Error');
    }
  };

  const handleResetSim = async () => {
    try {
      await fetch('/api/simulation/reset', { method: 'POST' });
      setActionStatus('Digital Twin Reset');
    } catch (e) {
      setActionStatus('Reset Error');
    }
  };

  const handleStepSim = async () => {
    try {
      await fetch('/api/simulation/tick', { method: 'POST' });
      setActionStatus('Ticked 1 Sim Step');
    } catch (e) {
      setActionStatus('Tick Error');
    }
  };

  return (
    <div className="bg-slate-900/95 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-xl font-mono text-xs text-slate-100">
      {/* 1. Simulation Controls & Scenario Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mr-1">
          SIM CONTROLS:
        </span>

        <button
          onClick={handlePlayPause}
          className={`p-2 rounded-lg border font-bold flex items-center gap-1.5 transition ${
            isPlaying
              ? 'bg-amber-950/80 hover:bg-amber-900 border-amber-500/60 text-amber-300'
              : 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-500/60 text-emerald-300'
          }`}
          title={isPlaying ? 'Pause Simulation' : 'Play Simulation'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isPlaying ? 'PAUSE' : 'PLAY'}</span>
        </button>

        <button
          onClick={handleStepSim}
          className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 transition flex items-center gap-1"
          title="Step Single Physics Tick"
        >
          <StepForward className="w-4 h-4 text-cyan-400" />
          <span>STEP</span>
        </button>

        <button
          onClick={handleResetSim}
          className="p-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 transition flex items-center gap-1"
          title="Reset Simulation to t=0"
        >
          <RotateCcw className="w-4 h-4 text-rose-400" />
          <span>RESET</span>
        </button>

        {/* Speed Multipliers */}
        <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 gap-1 ml-1">
          <FastForward className="w-3.5 h-3.5 text-slate-400 ml-1" />
          {[1.0, 2.0, 5.0].map((s) => (
            <button
              key={s}
              onClick={() => handleSpeed(s)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                speed === s ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        {/* 🧪 Flight Simulation Scenario Selector (Linked with Flight Lab) */}
        <div className="flex items-center bg-purple-950/60 border border-purple-500/40 rounded-lg px-2 py-1 gap-1.5 ml-1">
          <FlaskConical className="w-3.5 h-3.5 text-purple-400" />
          <span className="text-[9px] text-purple-300 font-bold uppercase">SCENARIO:</span>
          <select
            value={activeScenarioId}
            onChange={(e) => onSelectScenario && onSelectScenario(e.target.value)}
            className="bg-transparent text-purple-200 font-mono text-[11px] font-bold focus:outline-none cursor-pointer"
          >
            {SCENARIO_OPTIONS.map((sc) => (
              <option key={sc.id} value={sc.id} className="bg-slate-900 text-slate-100">
                {sc.label}
              </option>
            ))}
          </select>
        </div>

        {actionStatus && (
          <span className="text-[10px] text-cyan-300 bg-slate-950 px-2 py-1 rounded border border-slate-800 font-bold">
            {actionStatus}
          </span>
        )}
      </div>

      {/* 2. Camera Controls (Reset, Top, Front, Side, Earth, Follow) */}
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mr-1 flex items-center gap-1">
          <Camera className="w-3.5 h-3.5 text-cyan-400" /> CAMERA:
        </span>
        {(['RESET', 'TOP', 'FRONT', 'SIDE', 'EARTH', 'FOLLOW'] as CameraPresetMode[]).map((mode) => (
          <button
            key={mode}
            onClick={() => onSelectCameraMode(mode)}
            className={`px-2.5 py-1.5 rounded-lg border font-bold text-[10px] tracking-wide transition ${
              cameraMode === mode
                ? 'bg-cyan-950 border-cyan-500 text-cyan-300 shadow-md shadow-cyan-950/50'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {mode}
          </button>
        ))}
      </div>

      {/* 3. Feature Triggers: Follow Command & Explainability */}
      <div className="flex items-center gap-2">
        <button
          onClick={onToggleCommandTracer}
          className={`px-3 py-1.5 rounded-lg border font-bold text-[11px] flex items-center gap-1.5 transition ${
            isTracerActive
              ? 'bg-purple-950 border-purple-500 text-purple-300 shadow-lg shadow-purple-950/50 animate-pulse'
              : 'bg-slate-950 border-slate-800 text-purple-400 hover:text-purple-300'
          }`}
        >
          <GitCommit className="w-4 h-4" />
          <span>FOLLOW COMMAND</span>
        </button>

        <button
          onClick={onOpenExplainability}
          className="px-3 py-1.5 rounded-lg bg-blue-950/90 hover:bg-blue-900 border border-blue-500/70 text-blue-300 font-bold text-[11px] flex items-center gap-1.5 transition shadow-lg hover:shadow-cyan-500/20"
        >
          <HelpCircle className="w-4 h-4 text-cyan-400" />
          <span>WHY DID ASTRA DO THIS?</span>
        </button>
      </div>
    </div>
  );
};
