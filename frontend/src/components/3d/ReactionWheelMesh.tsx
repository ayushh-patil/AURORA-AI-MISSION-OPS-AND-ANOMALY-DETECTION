import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface ReactionWheelMeshProps {
  id: 'rw_01' | 'rw_02' | 'rw_03' | 'rw_04';
  wheelNumber: 1 | 2 | 3 | 4;
  speedRpm: number;
  healthState?: ComponentHealthState;
}

const WHEEL_CONFIGS: Record<number, { pos: [number, number, number]; rot: [number, number, number]; axisLabel: string }> = {
  1: { pos: [0.35, 0.2, 0.35], rot: [0, 0, Math.PI / 2], axisLabel: 'X-Axis Wheel' },
  2: { pos: [-0.35, 0.2, 0.35], rot: [0, 0, 0], axisLabel: 'Y-Axis Wheel' },
  3: { pos: [-0.35, 0.2, -0.35], rot: [Math.PI / 2, 0, 0], axisLabel: 'Z-Axis Wheel' },
  4: { pos: [0.35, 0.2, -0.35], rot: [Math.PI / 4, Math.PI / 4, 0], axisLabel: 'Pyramid Slant Wheel' },
};

export const ReactionWheelMesh: React.FC<ReactionWheelMeshProps> = ({
  id,
  wheelNumber,
  speedRpm,
  healthState = 'NOMINAL',
}) => {
  const rotorRef = useRef<THREE.Group>(null);
  const config = WHEEL_CONFIGS[wheelNumber];
  const colors = getHealthColors(healthState);

  // Spin rotor dynamically based on speedRpm using frame delta
  useFrame((_, delta) => {
    if (rotorRef.current && healthState !== 'ISOLATED') {
      // RPM -> Rad/sec conversion
      const radPerSec = (speedRpm * Math.PI * 2) / 60;
      rotorRef.current.rotation.y += radPerSec * delta;
    }
  });

  return (
    <SatelliteSubsystem
      id={id}
      name={`Reaction Wheel ${wheelNumber} (${config.axisLabel})`}
      healthState={healthState}
      position={config.pos}
      rotation={config.rot}
    >
      <group>
        {/* Outer Wheel Housing Ring */}
        <mesh>
          <cylinderGeometry args={[0.18, 0.18, 0.08, 24]} />
          <meshStandardMaterial
            color="#334155"
            metalness={0.9}
            roughness={0.3}
            emissive={colors.emissive}
            emissiveIntensity={colors.emissiveIntensity}
          />
        </mesh>

        {/* Spinning Metallic Flywheel Rotor */}
        <group ref={rotorRef}>
          {/* Heavy Steel Flywheel Rim */}
          <mesh>
            <torusGeometry args={[0.14, 0.025, 16, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.1} />
          </mesh>

          {/* Rotor Spokes (4 cross spokes) */}
          {[0, Math.PI / 2].map((angle, i) => (
            <mesh key={`spoke-${i}`} rotation={[0, angle, 0]}>
              <boxGeometry args={[0.26, 0.015, 0.02]} />
              <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.2} />
            </mesh>
          ))}

          {/* Center Hub Nut */}
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.04, 12]} />
            <meshStandardMaterial color="#0284c7" emissive="#0284c7" emissiveIntensity={0.5} />
          </mesh>
        </group>
      </group>
    </SatelliteSubsystem>
  );
};
