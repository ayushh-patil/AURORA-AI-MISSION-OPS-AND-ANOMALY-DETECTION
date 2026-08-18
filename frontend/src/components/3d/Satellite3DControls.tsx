import React from 'react';
import { SpacecraftVisualState, ComponentId, ComponentHealthState } from './types';
import { Sliders, Flame, RefreshCw, AlertTriangle } from 'lucide-react';

interface Satellite3DControlsProps {
  visualState: SpacecraftVisualState;
  onChange: (newState: SpacecraftVisualState) => void;
  onReset: () => void;
}

export const Satellite3DControls: React.FC<Satellite3DControlsProps> = ({
  visualState,
  onChange,
  onReset,
}) => {
  const updateAttitude = (axis: 'pitch' | 'roll' | 'yaw', val: number) => {
    onChange({
      ...visualState,
      attitudeEuler: { ...visualState.attitudeEuler, [axis]: val },
    });
  };

  const updateRwSpeed = (idx: number, rpm: number) => {
    const newSpeeds: [number, number, number, number] = [...visualState.reaction_wheel_states.speeds_rpm];
    newSpeeds[idx] = rpm;
    onChange({
      ...visualState,
      reaction_wheel_states: { ...visualState.reaction_wheel_states, speeds_rpm: newSpeeds },
    });
  };

  const updateHealth = (id: ComponentId, health: ComponentHealthState) => {
    onChange({
      ...visualState,
      subsystem_health: { ...visualState.subsystem_health, [id]: health },
    });
  };

  return (
    <div className="bg-slate-900/95 border-l border-slate-800 p-4 text-slate-100 overflow-y-auto max-h-full font-mono text-xs w-80 space-y-4 shadow-2xl">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2 font-bold text-sm text-cyan-400">
          <Sliders className="w-4 h-4" />
          TEST CONTROLS
        </div>
        <button
          onClick={onReset}
          className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition"
          title="Reset Simulation State"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Section 1: Satellite Attitude Controls */}
      <div className="space-y-2">
        <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
          Spacecraft Attitude (Pitch / Roll / Yaw)
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[11px]">
            <span>Pitch:</span>
            <span className="text-cyan-400 font-bold">{visualState.attitudeEuler.pitch.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-180"
            max="180"
            value={visualState.attitudeEuler.pitch}
            onChange={(e) => updateAttitude('pitch', parseFloat(e.target.value))}
            className="w-full accent-cyan-500 bg-slate-950 h-1.5 rounded"
          />
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[11px]">
            <span>Roll:</span>
            <span className="text-cyan-400 font-bold">{visualState.attitudeEuler.roll.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-180"
            max="180"
            value={visualState.attitudeEuler.roll}
            onChange={(e) => updateAttitude('roll', parseFloat(e.target.value))}
            className="w-full accent-cyan-500 bg-slate-950 h-1.5 rounded"
          />
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[11px]">
            <span>Yaw:</span>
            <span className="text-cyan-400 font-bold">{visualState.attitudeEuler.yaw.toFixed(1)}°</span>
          </div>
          <input
            type="range"
            min="-180"
            max="180"
            value={visualState.attitudeEuler.yaw}
            onChange={(e) => updateAttitude('yaw', parseFloat(e.target.value))}
            className="w-full accent-cyan-500 bg-slate-950 h-1.5 rounded"
          />
        </div>
      </div>

      {/* Section 2: Solar Panel Deployment & Rotation */}
      <div className="space-y-2 border-t border-slate-800 pt-3">
        <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
          Solar Panel Array Mechanisms
        </div>
        <div>
          <div className="flex justify-between mb-1 text-[11px]">
            <span>Deployment:</span>
            <span className="text-amber-400 font-bold">{visualState.solar_panel_state.deployment_pct.toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={visualState.solar_panel_state.deployment_pct}
            onChange={(e) =>
              onChange({
                ...visualState,
                solar_panel_state: { ...visualState.solar_panel_state, deployment_pct: parseFloat(e.target.value) },
              })
            }
            className="w-full accent-amber-500 bg-slate-950 h-1.5 rounded"
          />
        </div>
      </div>

      {/* Section 3: Reaction Wheel RPM */}
      <div className="space-y-2 border-t border-slate-800 pt-3">
        <div className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
          Reaction Wheel Rotor RPM
        </div>
        {[0, 1, 2, 3].map((idx) => (
          <div key={`rw-ctrl-${idx}`}>
            <div className="flex justify-between mb-1 text-[11px]">
              <span>RW 0{idx + 1} Speed:</span>
              <span className="text-emerald-400 font-bold">
                {Math.round(visualState.reaction_wheel_states.speeds_rpm[idx])} RPM
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="6000"
              step="50"
              value={visualState.reaction_wheel_states.speeds_rpm[idx]}
              onChange={(e) => updateRwSpeed(idx, parseFloat(e.target.value))}
              className="w-full accent-emerald-500 bg-slate-950 h-1.5 rounded"
            />
          </div>
        ))}
      </div>

      {/* Section 4: Thruster Actuation */}
      <div className="border-t border-slate-800 pt-3">
        <button
          onClick={() =>
            onChange({
              ...visualState,
              thruster_states: { ...visualState.thruster_states, firing: !visualState.thruster_states.firing },
            })
          }
          className={`w-full py-2 px-3 rounded font-bold flex items-center justify-center gap-2 border transition ${
            visualState.thruster_states.firing
              ? 'bg-cyan-900/80 border-cyan-500 text-cyan-300 shadow-lg shadow-cyan-950/50 animate-pulse'
              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Flame className="w-4 h-4" />
          {visualState.thruster_states.firing ? 'FIRE THRUSTERS (ACTIVE)' : 'FIRE THRUSTERS (OFF)'}
        </button>
      </div>

      {/* Section 5: Subsystem Health Injection Controls */}
      <div className="space-y-2 border-t border-slate-800 pt-3">
        <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          Inject Component Fault State
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {(Object.keys(visualState.subsystem_health) as ComponentId[]).map((id) => (
            <div key={id} className="flex items-center justify-between bg-slate-950 p-1.5 rounded border border-slate-800">
              <span className="text-[10px] text-slate-300 font-semibold uppercase">{id}</span>
              <select
                value={visualState.subsystem_health[id]}
                onChange={(e) => updateHealth(id, e.target.value as ComponentHealthState)}
                className="bg-slate-900 text-slate-200 text-[10px] rounded border border-slate-700 px-1 py-0.5"
              >
                <option value="NOMINAL">NOMINAL</option>
                <option value="WARNING">WARNING</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="ISOLATED">ISOLATED</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
