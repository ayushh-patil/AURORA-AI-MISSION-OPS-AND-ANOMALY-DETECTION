import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SpacecraftVisualState } from './types';

export type DemoScenarioId = '01' | '02' | '03' | '04' | 'default';

interface DemoSceneEffectsProps {
  scenario: DemoScenarioId;
  visualState: SpacecraftVisualState;
}

/** Scenario-specific high-fidelity 3D simulation effects driven by live Digital Twin telemetry. */
export const DemoSceneEffects: React.FC<DemoSceneEffectsProps> = ({ scenario, visualState }) => {
  const rw02GlowRef = useRef<THREE.Mesh>(null);
  const rw02RingRef = useRef<THREE.Mesh>(null);

  const thermalGlowRef = useRef<THREE.Mesh>(null);
  const thermalCoreRef = useRef<THREE.Mesh>(null);

  const thrusterPlumeRef = useRef<THREE.Mesh>(null);
  const thrusterGlowRef  = useRef<THREE.PointLight>(null);
  const trajectoryLineRef = useRef<THREE.Group>(null);

  const sensorPulseARef = useRef<THREE.Mesh>(null);
  const sensorPulseBRef = useRef<THREE.Mesh>(null);
  const sensorPulseCRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // ── DEMO 01: Reaction Wheel Friction Anomaly & 3-Wheel Momentum Recovery ──
    if (scenario === '01') {
      if (rw02GlowRef.current) {
        const rw02Health = visualState.subsystem_health.rw_02;
        if (rw02Health === 'CRITICAL' || rw02Health === 'WARNING') {
          const pulse = 0.7 + 0.3 * Math.sin(t * 8);
          rw02GlowRef.current.scale.setScalar(pulse);
          (rw02GlowRef.current.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.2 * pulse;
        } else if (rw02Health === 'ISOLATED') {
          rw02GlowRef.current.scale.setScalar(0.9 + 0.1 * Math.sin(t * 2));
          (rw02GlowRef.current.material as THREE.MeshBasicMaterial).opacity = 0.2;
        }
      }
      if (rw02RingRef.current) {
        rw02RingRef.current.rotation.z = t * 3;
      }
    }

    // ── DEMO 02: Thermal Escalation & Payload Load Shedding ──
    if (scenario === '02') {
      const busHealth = visualState.subsystem_health.bus;
      const isThermalCritical = busHealth === 'CRITICAL' || busHealth === 'WARNING';
      if (thermalGlowRef.current) {
        const scale = isThermalCritical ? 1.35 + 0.15 * Math.sin(t * 5) : 1.05 + 0.05 * Math.sin(t * 2);
        thermalGlowRef.current.scale.setScalar(scale);
        (thermalGlowRef.current.material as THREE.MeshBasicMaterial).opacity = isThermalCritical ? 0.35 : 0.12;
      }
      if (thermalCoreRef.current) {
        thermalCoreRef.current.rotation.y = t * 1.5;
      }
    }

    // ── DEMO 03: Orbit-Raising Burn & Thruster Abort ──
    if (scenario === '03') {
      const isFiring = visualState.thruster_states.firing;
      if (thrusterPlumeRef.current) {
        if (isFiring) {
          thrusterPlumeRef.current.scale.set(
            1.0 + 0.2 * Math.sin(t * 20),
            1.2 + 0.3 * Math.cos(t * 25),
            1.0 + 0.2 * Math.sin(t * 20)
          );
        } else {
          thrusterPlumeRef.current.scale.setScalar(0.01);
        }
      }
      if (thrusterGlowRef.current) {
        thrusterGlowRef.current.intensity = isFiring ? 4.5 + Math.random() * 1.0 : 0.2;
      }
      if (trajectoryLineRef.current) {
        trajectoryLineRef.current.rotation.y = t * 0.2;
      }
    }

    // ── DEMO 04: Redundant Sensor Disagreement Arbitration ──
    if (scenario === '04') {
      if (sensorPulseARef.current) {
        sensorPulseARef.current.rotation.z = t * 2;
      }
      if (sensorPulseBRef.current) {
        sensorPulseBRef.current.rotation.x = t * 2.5;
      }
      if (sensorPulseCRef.current) {
        const isIsolated = visualState.subsystem_health.gyro_indicator === 'WARNING' || visualState.subsystem_health.gyro_indicator === 'CRITICAL';
        const pulse = 0.5 + 0.5 * Math.sin(t * 10);
        sensorPulseCRef.current.scale.setScalar(isIsolated ? 0.8 : 1.0 + 0.2 * pulse);
        (sensorPulseCRef.current.material as THREE.MeshBasicMaterial).opacity = isIsolated ? 0.15 : 0.45;
      }
    }
  });

  // ── Render Scenario 01: RW-02 Bearing Friction & Recovery Aura ──
  if (scenario === '01') {
    const rw02Health = visualState.subsystem_health.rw_02;
    const isIsolated = rw02Health === 'ISOLATED';
    const isFaulted = rw02Health === 'WARNING' || rw02Health === 'CRITICAL';

    return (
      <group>
        {/* RW-02 Position Aura */}
        <mesh ref={rw02GlowRef} position={[-0.35, 0.2, 0.35]}>
          <sphereGeometry args={[0.38, 24, 24]} />
          <meshBasicMaterial
            color={isIsolated ? '#a855f7' : isFaulted ? '#f43f5e' : '#38bdf8'}
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>

        {/* Orbit Momentum Stabilization Ring */}
        <mesh ref={rw02RingRef} position={[0, 0, 0]} rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[1.3, 0.02, 16, 64]} />
          <meshBasicMaterial
            color={isIsolated ? '#10b981' : isFaulted ? '#ef4444' : '#06b6d4'}
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>

        {/* Dynamic Point Light */}
        <pointLight
          position={[-0.35, 0.2, 0.35]}
          color={isIsolated ? '#10b981' : isFaulted ? '#f43f5e' : '#38bdf8'}
          intensity={isFaulted ? 3.0 : 1.5}
          distance={3.0}
        />
      </group>
    );
  }

  // ── Render Scenario 02: Thermal Escalation Field ──
  if (scenario === '02') {
    const busHealth = visualState.subsystem_health.bus;
    const isThermalCritical = busHealth === 'CRITICAL' || busHealth === 'WARNING';

    return (
      <group>
        {/* Outer Heat Cloud */}
        <mesh ref={thermalGlowRef} position={[0, 0, 0]}>
          <boxGeometry args={[1.6, 1.1, 1.6]} />
          <meshBasicMaterial
            color={isThermalCritical ? '#ef4444' : '#f97316'}
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </mesh>

        {/* Inner Heat Core Wireframe */}
        <mesh ref={thermalCoreRef} position={[0, 0, 0]}>
          <octahedronGeometry args={[1.2, 2]} />
          <meshBasicMaterial
            color={isThermalCritical ? '#f59e0b' : '#38bdf8'}
            wireframe
            transparent
            opacity={isThermalCritical ? 0.3 : 0.1}
          />
        </mesh>

        {/* Radiant Heat Point Light */}
        <pointLight
          position={[0, 0, 0]}
          color={isThermalCritical ? '#dc2626' : '#f97316'}
          intensity={isThermalCritical ? 4.0 : 1.5}
          distance={4.0}
        />
      </group>
    );
  }

  // ── Render Scenario 03: Orbit-Raising Thruster Exhaust & Trajectory Arc ──
  if (scenario === '03') {
    const isFiring = visualState.thruster_states.firing;

    return (
      <group>
        {/* High-Velocity Thruster Exhaust Cone */}
        <mesh ref={thrusterPlumeRef} position={[0, -1.4, -0.8]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.6, 2.8, 32]} />
          <meshBasicMaterial
            color={isFiring ? '#06b6d4' : '#64748b'}
            transparent
            opacity={isFiring ? 0.6 : 0.05}
            depthWrite={false}
          />
        </mesh>

        {/* Engine Plume Light */}
        <pointLight
          ref={thrusterGlowRef}
          position={[0, -1.2, -0.8]}
          color="#06b6d4"
          intensity={isFiring ? 4.5 : 0.2}
          distance={5.0}
        />

        {/* Simulated Orbit Velocity Vector Ring */}
        <group ref={trajectoryLineRef}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[4.5, 0.015, 16, 128]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        </group>
      </group>
    );
  }

  // ── Render Scenario 04: Triple-Redundant Sensor Arbitration ──
  if (scenario === '04') {
    const gyroHealth = visualState.subsystem_health.gyro_indicator;
    const isDisagreement = gyroHealth === 'WARNING' || gyroHealth === 'CRITICAL';

    return (
      <group position={[0, 0.35, 0]}>
        {/* Sensor A Channel (Cyan) */}
        <mesh ref={sensorPulseARef}>
          <torusGeometry args={[0.45, 0.02, 8, 32]} />
          <meshBasicMaterial color="#06b6d4" transparent opacity={0.5} depthWrite={false} />
        </mesh>

        {/* Sensor B Channel (Emerald) */}
        <mesh ref={sensorPulseBRef}>
          <torusGeometry args={[0.55, 0.02, 8, 32]} />
          <meshBasicMaterial color="#10b981" transparent opacity={0.5} depthWrite={false} />
        </mesh>

        {/* Sensor C Channel (Pulsating Magenta/Red when biased) */}
        <mesh ref={sensorPulseCRef} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.65, 0.03, 8, 32]} />
          <meshBasicMaterial
            color={isDisagreement ? '#f43f5e' : '#a855f7'}
            transparent
            opacity={0.4}
            depthWrite={false}
          />
        </mesh>

        {/* Central Sensor Unit Point Light */}
        <pointLight
          position={[0, 0, 0]}
          color={isDisagreement ? '#f43f5e' : '#a855f7'}
          intensity={2.5}
          distance={2.5}
        />
      </group>
    );
  }

  return null;
};
