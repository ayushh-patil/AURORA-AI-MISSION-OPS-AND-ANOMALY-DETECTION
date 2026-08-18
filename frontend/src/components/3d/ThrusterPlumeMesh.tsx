import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface ThrusterPlumeMeshProps {
  active: boolean;
  healthState?: ComponentHealthState;
}

export const ThrusterPlumeMesh: React.FC<ThrusterPlumeMeshProps> = ({
  active,
  healthState = 'NOMINAL',
}) => {
  const plumeRef = useRef<THREE.Mesh>(null);
  const colors = getHealthColors(healthState);

  // Pulse exhaust plume scale and opacity when thruster firing is active
  useFrame(({ clock }) => {
    if (plumeRef.current && active) {
      const t = clock.getElapsedTime() * 15;
      const pulseScale = 1.0 + 0.15 * Math.sin(t);
      plumeRef.current.scale.set(pulseScale, 1.0 + 0.25 * Math.cos(t * 0.8), pulseScale);
    }
  });

  return (
    <SatelliteSubsystem
      id="thruster_01"
      name="Primary Propulsion Thruster Nozzle"
      healthState={healthState}
      position={[0, 0, -0.61]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <group>
        {/* Titanium Thruster Nozzle Cone */}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.08, 0.16, 0.18, 24, 1, true]} />
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.95}
            roughness={0.2}
            side={2}
            emissive={colors.emissive}
            emissiveIntensity={colors.emissiveIntensity}
          />
        </mesh>

        {/* Inner Ceramic Combustion Chamber Rim */}
        <mesh position={[0, 0.16, 0]}>
          <torusGeometry args={[0.08, 0.015, 12, 24]} />
          <meshStandardMaterial color="#475569" metalness={0.9} roughness={0.3} />
        </mesh>

        {/* Dynamic Plasma Exhaust Plume (Rendered only when active) */}
        {active && (
          <group position={[0, -0.3, 0]}>
            {/* Outer Cyan Plasma Glow Cone */}
            <mesh ref={plumeRef} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.22, 0.7, 24]} />
              <meshBasicMaterial
                color="#06b6d4"
                transparent={true}
                opacity={0.7}
                side={2}
              />
            </mesh>

            {/* Inner White Hot Jet Beam */}
            <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.1, 0]}>
              <coneGeometry args={[0.08, 0.5, 16]} />
              <meshBasicMaterial color="#ffffff" transparent={true} opacity={0.95} />
            </mesh>

            {/* Thruster Plume Point Light Source */}
            <pointLight color="#06b6d4" intensity={4} distance={3} decay={2} />
          </group>
        )}
      </group>
    </SatelliteSubsystem>
  );
};
