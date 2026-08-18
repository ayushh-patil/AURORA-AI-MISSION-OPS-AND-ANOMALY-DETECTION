import React, { useEffect, useState } from 'react';
import { useTelemetryStore } from '../lib/useTelemetry';
import { Satellite3D } from '../components/3d/Satellite3D';
import { SatelliteTelemetryOverlay, SatelliteTelemetryCards } from '../components/SatelliteTelemetryOverlay';
import { MissionVisualizerHeader } from '../components/MissionVisualizerHeader';
import { SpacecraftStatePanel } from '../components/SpacecraftStatePanel';
import { EventTimelinePanel } from '../components/3d/EventTimelinePanel';
import { MissionTimelineBottomBar } from '../components/MissionTimelineBottomBar';
import { SubsystemDrawer } from '../components/3d/SubsystemDrawer';
import { FollowCommandTracer } from '../components/FollowCommandTracer';
import { ExplainabilityModal } from '../components/ExplainabilityModal';
import { CameraPresetMode } from '../components/3d/CameraManager';
import { telemetryToVisualState, ComponentId } from '../components/3d/types';
import { DemoScenarioId } from '../components/3d/DemoSceneEffects';

function mapScenarioToDemoId(scId: string): DemoScenarioId {
  if (scId.includes('REACTION_WHEEL') || scId === '01') return '01';
  if (scId.includes('BATTERY') || scId.includes('THERMAL') || scId === '02') return '02';
  if (scId.includes('ORBIT') || scId.includes('PROPULSION') || scId === '03') return '03';
  if (scId.includes('GYRO') || scId.includes('SENSOR') || scId === '04') return '04';
  return 'default';
}

function getDefaultActionForScenario(scId: string): string {
  if (scId.includes('REACTION_WHEEL')) return 'ISOLATE_RW_02';
  if (scId.includes('BATTERY') || scId.includes('THERMAL')) return 'DISABLE_PAYLOAD';
  if (scId.includes('ORBIT')) return 'ABORT_MANEUVER';
  if (scId.includes('GYRO') || scId.includes('SENSOR')) return 'ISOLATE_SENSOR_C';
  if (scId.includes('COMM')) return 'SWITCH_COMMUNICATION_MODE';
  if (scId.includes('DEPLOY')) return 'CMD_SET_DEPLOY_PCT';
  return 'ISOLATE_RW_02';
}

export const MissionVisualizerPage: React.FC = () => {
  const { telemetry, history, connectWebSocket } = useTelemetryStore();
  const [currentCommand, setCurrentCommand] = useState<string>('NONE');
  const [autonomyStatus, setAutonomyStatus] = useState<string>('CONDITIONAL');
  const [cameraMode, setCameraMode] = useState<CameraPresetMode>('RESET');
  const [activeScenarioId, setActiveScenarioId] = useState<string>('NORMAL_MISSION');

  // UI Drawer & Panel toggles
  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId | null>(null);
  const [showCommandTracer, setShowCommandTracer] = useState<boolean>(false);
  const [tracedCommandId, setTracedCommandId] = useState<string | null>(null);
  const [showExplainability, setShowExplainability] = useState<boolean>(false);
  const [rightPanelMode, setRightPanelMode] = useState<'STATE' | 'TIMELINE'>('STATE');

  // Connect to live Digital Twin WebSocket stream on mount
  useEffect(() => {
    const unsubscribe = connectWebSocket();
    return () => unsubscribe();
  }, [connectWebSocket]);

  // Fetch initial FDIR status & active scenario
  useEffect(() => {
    fetch('/api/fdir/status')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.autonomy_level) {
          setAutonomyStatus(data.autonomy_level);
        }
      })
      .catch(() => {});

    // Sync active scenario from Digital Twin
    const syncScenario = () => {
      fetch('/api/scenarios/current')
        .then((res) => res.json())
        .then((data) => {
          if (data && data.current_scenario_id) {
            setActiveScenarioId(data.current_scenario_id);
          }
        })
        .catch(() => {});
    };

    syncScenario();
    const interval = setInterval(syncScenario, 2500);
    return () => clearInterval(interval);
  }, []);

  const handleSelectScenario = async (scId: string) => {
    try {
      setActiveScenarioId(scId);
      await fetch(`/api/scenarios/select?scenario_id=${scId}`, { method: 'POST' });
    } catch (e) {}
  };

  // Convert authoritative Digital Twin telemetry packet -> normalized 3D VisualState
  const visualState = telemetryToVisualState(telemetry, currentCommand, autonomyStatus);
  const demoScenario = mapScenarioToDemoId(activeScenarioId);

  const handleDispatchCommand = (cmdId: string) => {
    setCurrentCommand(cmdId);
    setTracedCommandId(cmdId);
    setShowCommandTracer(true);
  };

  const effectiveExplainAction =
    tracedCommandId ||
    (currentCommand !== 'NONE' ? currentCommand : getDefaultActionForScenario(activeScenarioId));

  return (
    <div className="space-y-3 font-sans min-h-[calc(100vh-100px)] flex flex-col justify-between select-none pb-4">
      {/* TOP BAR: Simulation Controls & Camera Presets & Scenario Link */}
      <MissionVisualizerHeader
        cameraMode={cameraMode}
        onSelectCameraMode={setCameraMode}
        onOpenExplainability={() => setShowExplainability(true)}
        onToggleCommandTracer={() => {
          setShowCommandTracer(!showCommandTracer);
          if (!tracedCommandId) setTracedCommandId(effectiveExplainAction);
        }}
        isTracerActive={showCommandTracer}
        activeScenarioId={activeScenarioId}
        onSelectScenario={handleSelectScenario}
      />

      {/* CENTER WORKSTATION VIEWPORT — Full-height 3D Satellite View */}
      <div style={{ flex: '1 1 0', minHeight: '500px', background: '#020617', border: '1px solid #1e293b', borderRadius: '1rem', position: 'relative', overflow: 'hidden', display: 'flex' }}>
        {/* LEFT / CENTER: 3D Scene Viewport */}
        <div style={{ position: 'relative', flex: 1, height: '100%', width: '100%', overflow: 'hidden' }}>
          <Satellite3D
            visualState={visualState}
            cameraMode={cameraMode}
            onSelectComponent={(id) => setSelectedSubsystem(id)}
            demoScenario={demoScenario}
          />

          {/* Aerospace HUD Overlay */}
          <SatelliteTelemetryOverlay visualState={visualState} />

          {/* Subsystem 3D Click Inspection Drawer */}
          <SubsystemDrawer
            componentId={selectedSubsystem}
            visualState={visualState}
            onClose={() => setSelectedSubsystem(null)}
          />

          {/* Floating "Follow Command" Flow Tracer */}
          {showCommandTracer && (
            <div className="absolute top-16 right-4 z-30 pointer-events-auto">
              <FollowCommandTracer
                commandId={tracedCommandId || effectiveExplainAction}
                onClose={() => setShowCommandTracer(false)}
              />
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Spacecraft State / Event Timeline Switcher */}
        <div className="w-80 border-l border-slate-800 bg-slate-900/95 flex flex-col h-full overflow-hidden shrink-0">
          {/* Panel Toggle Header */}
          <div className="flex border-b border-slate-800 bg-slate-950 p-1">
            <button
              onClick={() => setRightPanelMode('STATE')}
              className={`flex-1 py-1.5 rounded font-mono text-[10px] font-bold transition ${
                rightPanelMode === 'STATE'
                  ? 'bg-cyan-950 border border-cyan-500/60 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              REAL DIGITAL TWIN STATE
            </button>
            <button
              onClick={() => setRightPanelMode('TIMELINE')}
              className={`flex-1 py-1.5 rounded font-mono text-[10px] font-bold transition ${
                rightPanelMode === 'TIMELINE'
                  ? 'bg-cyan-950 border border-cyan-500/60 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              TELECOMMAND & EVENTS
            </button>
          </div>

          {rightPanelMode === 'STATE' ? (
            <SpacecraftStatePanel visualState={visualState} />
          ) : (
            <EventTimelinePanel
              visualState={visualState}
              onCommandDispatched={handleDispatchCommand}
            />
          )}
        </div>
      </div>

      {/* SHIFTED DOWN TELEMETRY DATA CARDS — Below the 3D simulation tab */}
      <SatelliteTelemetryCards visualState={visualState} />

      {/* BOTTOM BAR: Mission Timeline, MET Clock, Trend Chart, Event Ticker */}
      <MissionTimelineBottomBar visualState={visualState} history={history} />

      {/* "Why did ASTRA do this?" Decision Explainability Modal (Dynamic & Scenario-Grounded) */}
      <ExplainabilityModal
        isOpen={showExplainability}
        onClose={() => setShowExplainability(false)}
        actionId={effectiveExplainAction}
        scenarioId={activeScenarioId}
      />
    </div>
  );
};
