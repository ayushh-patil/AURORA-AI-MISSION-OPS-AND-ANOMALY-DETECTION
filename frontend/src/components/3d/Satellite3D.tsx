import React, { Suspense, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import * as THREE from 'three';
import { SpacecraftVisualState, ComponentId } from './types';
import { BusMesh } from './BusMesh';
import { SolarArrayMesh } from './SolarArrayMesh';
import { AntennaMesh } from './AntennaMesh';
import { PayloadCameraMesh } from './PayloadCameraMesh';
import { ReactionWheelMesh } from './ReactionWheelMesh';
import { GyroIndicatorMesh } from './GyroIndicatorMesh';
import { ThrusterPlumeMesh } from './ThrusterPlumeMesh';
import { EarthGlobe } from './EarthGlobe';
import { GroundStationMarker } from './GroundStationMarker';
import { CameraManager, CameraPresetMode } from './CameraManager';
import { DemoSceneEffects, DemoScenarioId } from './DemoSceneEffects';
import { Camera } from 'lucide-react';

interface Satellite3DProps {
  visualState: SpacecraftVisualState;
  cameraMode?: CameraPresetMode;
  onSelectComponent?: (id: ComponentId) => void;
  className?: string;
  demoScenario?: DemoScenarioId;
  showCameraToolbar?: boolean;
}

const SatelliteAssembly: React.FC<{
  visualState: SpacecraftVisualState;
  onSelectComponent?: (id: ComponentId) => void;
}> = ({ visualState, onSelectComponent }) => {
  const groupRef = useRef<THREE.Group>(null);
  const targetQuaternionRef = useRef<THREE.Quaternion>(new THREE.Quaternion(0, 0, 0, 1));

  // Smooth Quaternion Slerp (Spherical Interpolation) to match Digital Twin attitude
  useFrame((_, delta) => {
    if (groupRef.current) {
      const [w, x, y, z] = visualState.quaternion;
      targetQuaternionRef.current.set(x, y, z, w);
      groupRef.current.quaternion.slerp(targetQuaternionRef.current, Math.min(1.0, 5.0 * delta));
    }
  });

  const handleMeshClick = (e: any, id: ComponentId) => {
    e.stopPropagation();
    if (onSelectComponent) {
      onSelectComponent(id);
    }
  };

  return (
    <group ref={groupRef}>
      {/* 1. Spacecraft Bus Body (Titanium chassis, Gold Kapton thermal blankets) */}
      <group onClick={(e) => handleMeshClick(e, 'bus')}>
        <BusMesh healthState={visualState.subsystem_health.bus} />
      </group>

      {/* 2. Solar Panel Array Left (-X) */}
      <group onClick={(e) => handleMeshClick(e, 'solar_left')}>
        <SolarArrayMesh
          side="left"
          deploymentPct={visualState.solar_panel_state.deployment_pct}
          rotationAngleDeg={visualState.solar_panel_state.rotation_deg}
          healthState={visualState.subsystem_health.solar_left}
        />
      </group>

      {/* 3. Solar Panel Array Right (+X) */}
      <group onClick={(e) => handleMeshClick(e, 'solar_right')}>
        <SolarArrayMesh
          side="right"
          deploymentPct={visualState.solar_panel_state.deployment_pct}
          rotationAngleDeg={visualState.solar_panel_state.rotation_deg}
          healthState={visualState.subsystem_health.solar_right}
        />
      </group>

      {/* 4. High-Gain Communications Parabolic Antenna Dish */}
      <group onClick={(e) => handleMeshClick(e, 'antenna')}>
        <AntennaMesh healthState={visualState.subsystem_health.antenna} />
      </group>

      {/* 5. Earth Observation Optical Payload Camera */}
      <group onClick={(e) => handleMeshClick(e, 'payload')}>
        <PayloadCameraMesh
          pitchDeg={visualState.payload_state.power_state === 'IMAGING' ? 15 : 0}
          healthState={visualState.subsystem_health.payload}
        />
      </group>

      {/* 6. Reaction Wheels 1..4 (Pyramid Configuration) */}
      <group onClick={(e) => handleMeshClick(e, 'rw_01')}>
        <ReactionWheelMesh
          id="rw_01"
          wheelNumber={1}
          speedRpm={visualState.reaction_wheel_states.speeds_rpm[0]}
          healthState={visualState.subsystem_health.rw_01}
        />
      </group>
      <group onClick={(e) => handleMeshClick(e, 'rw_02')}>
        <ReactionWheelMesh
          id="rw_02"
          wheelNumber={2}
          speedRpm={visualState.reaction_wheel_states.speeds_rpm[1]}
          healthState={visualState.subsystem_health.rw_02}
        />
      </group>
      <group onClick={(e) => handleMeshClick(e, 'rw_03')}>
        <ReactionWheelMesh
          id="rw_03"
          wheelNumber={3}
          speedRpm={visualState.reaction_wheel_states.speeds_rpm[2]}
          healthState={visualState.subsystem_health.rw_03}
        />
      </group>
      <group onClick={(e) => handleMeshClick(e, 'rw_04')}>
        <ReactionWheelMesh
          id="rw_04"
          wheelNumber={4}
          speedRpm={visualState.reaction_wheel_states.speeds_rpm[3]}
          healthState={visualState.subsystem_health.rw_04}
        />
      </group>

      {/* 7. Gyro Sensor / IMU Unit Indicator */}
      <group onClick={(e) => handleMeshClick(e, 'gyro_indicator')}>
        <GyroIndicatorMesh healthState={visualState.subsystem_health.gyro_indicator} />
      </group>

      {/* 8. Primary Propulsion Thruster */}
      <group onClick={(e) => handleMeshClick(e, 'thruster_01')}>
        <ThrusterPlumeMesh
          active={visualState.thruster_states.firing}
          healthState={visualState.subsystem_health.thruster_01}
        />
      </group>
    </group>
  );
};

export const Satellite3D: React.FC<Satellite3DProps> = ({
  visualState,
  cameraMode: externalCameraMode,
  onSelectComponent,
  className = 'w-full h-full',
  demoScenario = 'default',
  showCameraToolbar = true,
}) => {
  const controlsRef = useRef<any>(null);
  const [internalCameraMode, setInternalCameraMode] = useState<CameraPresetMode>('RESET');

  const effectiveCameraMode = externalCameraMode || internalCameraMode;

  const handleCameraSelect = (mode: CameraPresetMode) => {
    setInternalCameraMode(mode);
  };

  return (
    <div className={`relative w-full h-full bg-[#020617] overflow-hidden ${className}`}>
      {/* ── Quick Camera View Selector Toolbar (Floating HUD) ── */}
      {showCameraToolbar && (
        <div className="absolute top-3 right-3 z-30 flex items-center bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-1 shadow-2xl gap-1 text-[11px] font-mono text-slate-200">
          <div className="flex items-center gap-1 px-2 py-0.5 text-slate-400 font-bold text-[10px] uppercase border-r border-slate-700/80 mr-0.5">
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <span>VIEW:</span>
          </div>
          <button
            onClick={() => handleCameraSelect('RESET')}
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              effectiveCameraMode === 'RESET'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Isometric 3/4 Overview"
          >
            ISO
          </button>
          <button
            onClick={() => handleCameraSelect('TOP')}
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              effectiveCameraMode === 'TOP'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Top-Down Satellite View"
          >
            TOP
          </button>
          <button
            onClick={() => handleCameraSelect('FRONT')}
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              effectiveCameraMode === 'FRONT'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Direct Front View (Optical Payload & Arrays)"
          >
            FRONT
          </button>
          <button
            onClick={() => handleCameraSelect('SIDE')}
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              effectiveCameraMode === 'SIDE'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Side Profile View"
          >
            SIDE
          </button>
          <button
            onClick={() => handleCameraSelect('EARTH')}
            className={`px-2 py-1 rounded-lg font-semibold transition ${
              effectiveCameraMode === 'EARTH'
                ? 'bg-cyan-500 text-slate-950 font-bold shadow'
                : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Orbital Earth Horizon View"
          >
            EARTH
          </button>
        </div>
      )}

      {/* ── 3D Canvas ── */}
      <Canvas
        camera={{ position: [4.6, 2.2, 5.2], fov: 46 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        {/* ── Deep Space Cosmos Background ── */}
        <color attach="background" args={['#020617']} />
        <Stars radius={130} depth={60} count={6000} factor={5} saturation={0.3} fade speed={0.4} />

        {/* ── Photorealistic Solar Lighting Rig ── */}
        {/* Primary Sun (Warm Key Light) */}
        <directionalLight
          position={[14, 10, 8]}
          intensity={2.6}
          color="#fffaf0"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        {/* Earth Albedo Fill Light (Soft Blue from Below) */}
        <directionalLight
          position={[-4, -12, -6]}
          intensity={0.65}
          color="#60a5fa"
        />
        {/* Deep Space Ambient Rim */}
        <ambientLight intensity={0.22} color="#1e293b" />

        {/* Scenario Accent Lighting */}
        {demoScenario === '03' && <pointLight position={[0, -6, -2]} intensity={1.5} color="#06b6d4" />}
        {demoScenario === '04' && <pointLight position={[-6, 4, -8]} intensity={1.2} color="#a855f7" />}

        {/* Dynamic Camera Preset Interpolation Manager */}
        <CameraManager mode={effectiveCameraMode} controlsRef={controlsRef} />

        {/* ── Photorealistic Earth with Atmospheric Scattering ── */}
        <Suspense fallback={null}>
          <EarthGlobe radius={9.5} position={[0, -15, -5]} />
        </Suspense>

        {/* Ground Station Uplink Line */}
        <GroundStationMarker visible={visualState.communication_state.ground_station_visible} />

        {/* Spacecraft Assembly */}
        <SatelliteAssembly visualState={visualState} onSelectComponent={onSelectComponent} />

        {/* Scenario Special Visual Effects */}
        {demoScenario !== 'default' && (
          <DemoSceneEffects scenario={demoScenario} visualState={visualState} />
        )}

        {/* Interactive Orbit Controls with smooth damping */}
        <OrbitControls
          ref={controlsRef}
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={1.8}
          maxDistance={30}
          enableDamping={true}
          dampingFactor={0.08}
          makeDefault
        />
      </Canvas>
    </div>
  );
};
