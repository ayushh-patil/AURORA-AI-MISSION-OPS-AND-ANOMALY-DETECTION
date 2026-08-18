import React from 'react';
import * as THREE from 'three';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface AntennaMeshProps {
  healthState?: ComponentHealthState;
}

export const AntennaMesh: React.FC<AntennaMeshProps> = ({ healthState = 'NOMINAL' }) => {
  const colors = getHealthColors(healthState);

  return (
    <SatelliteSubsystem id="antenna" name="High-Gain Transceiver Antenna" healthState={healthState}>
      {/* ── Positioned on top (+Y) of spacecraft bus ── */}
      <group position={[0, 0.82, 0]}>

        {/* ── Base gimbal block ── */}
        <mesh castShadow position={[0, 0.06, 0]}>
          <boxGeometry args={[0.22, 0.14, 0.22]} />
          <meshStandardMaterial color="#374151" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* ── Elevation axis rotator ring ── */}
        <mesh position={[0, 0.16, 0]}>
          <torusGeometry args={[0.11, 0.025, 12, 36]} />
          <meshStandardMaterial color="#4b5563" metalness={0.92} roughness={0.18} />
        </mesh>

        {/* ── Mast / boom to dish ── */}
        <mesh position={[0, 0.38, 0.12]} rotation={[Math.PI / 10, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.028, 0.42, 12]} />
          <meshStandardMaterial color="#6b7280" metalness={0.88} roughness={0.22} />
        </mesh>

        {/* ── Dish assembly (tilted 15° toward nadir/Earth) ── */}
        <group position={[0, 0.62, 0.06]} rotation={[Math.PI / 12, 0, 0]}>

          {/* Parabolic reflector dish — white composite, open cup facing +Y */}
          <mesh castShadow rotation={[-Math.PI / 2, 0, 0]}>
            <sphereGeometry args={[0.58, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
            <meshStandardMaterial
              color="#dde8f0"
              metalness={0.55}
              roughness={0.25}
              side={THREE.DoubleSide}
              emissive={colors.emissive}
              emissiveIntensity={colors.emissiveIntensity}
            />
          </mesh>

          {/* Dish rim ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.56, 0.018, 12, 64]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.92} roughness={0.12} />
          </mesh>

          {/* Feed horn assembly (centre of dish) */}
          <mesh position={[0, 0.36, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.07, 0.18, 16]} />
            <meshStandardMaterial color="#0ea5e9" metalness={0.95} roughness={0.08} />
          </mesh>
          {/* Feed horn throat */}
          <mesh position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.04, 0.07, 0.1, 16]} />
            <meshStandardMaterial color="#1e3a5f" metalness={0.9} roughness={0.15} />
          </mesh>

          {/* Feed support struts (3 spokes) */}
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((angle, i) => {
            const r = 0.48;
            const x = r * Math.sin(angle);
            const z = r * Math.cos(angle);
            return (
              <mesh key={`strut-${i}`} position={[x / 2, 0.18, z / 2]} rotation={[0, angle, Math.PI / 8]}>
                <cylinderGeometry args={[0.007, 0.007, 0.52, 8]} />
                <meshStandardMaterial color="#6b7280" metalness={0.94} roughness={0.16} />
              </mesh>
            );
          })}

          {/* Subreflector (small dish at focus) */}
          <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <sphereGeometry args={[0.075, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#c8d8e8" metalness={0.88} roughness={0.1} side={THREE.DoubleSide} />
          </mesh>
        </group>

        {/* ── Omni antenna boom (thin rod on side) ── */}
        <mesh position={[-0.38, 0.25, 0]} rotation={[0, 0, -Math.PI / 8]}>
          <cylinderGeometry args={[0.008, 0.008, 1.2, 8]} />
          <meshStandardMaterial color="#9ca3af" metalness={0.95} roughness={0.1} />
        </mesh>
        {/* Tip sphere */}
        <mesh position={[-0.75, 0.55, 0]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial color="#374151" metalness={0.92} roughness={0.18} />
        </mesh>
      </group>
    </SatelliteSubsystem>
  );
};
