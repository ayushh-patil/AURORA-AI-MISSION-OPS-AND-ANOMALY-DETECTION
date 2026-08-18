import React from 'react';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface PayloadCameraMeshProps {
  pitchDeg: number; // deg
  healthState?: ComponentHealthState;
}

export const PayloadCameraMesh: React.FC<PayloadCameraMeshProps> = ({
  pitchDeg,
  healthState = 'NOMINAL',
}) => {
  const colors = getHealthColors(healthState);
  const pitchRad = (pitchDeg * Math.PI) / 180;

  return (
    <SatelliteSubsystem id="payload" name="Earth Observation Optical Payload" healthState={healthState}>
      {/* Positioned on Nadir Face (-Y) of Bus */}
      <group position={[0, -0.81, 0]}>
        {/* Payload Mounting Base Flange */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.35, 0.08, 24]} />
          <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Gimbal & Camera Housing Assembly */}
        <group position={[0, -0.2, 0]} rotation={[pitchRad, 0, 0]}>
          {/* Outer Titanium Barrel */}
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.26, 0.28, 0.35, 32]} />
            <meshStandardMaterial
              color="#0f172a"
              metalness={0.9}
              roughness={0.2}
              emissive={colors.emissive}
              emissiveIntensity={colors.emissiveIntensity}
            />
          </mesh>

          {/* Optical Hood / Baffle Extension */}
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.28, 0.25, 0.12, 32, 1, true]} />
            <meshStandardMaterial color="#020617" metalness={0.8} roughness={0.4} side={2} />
          </mesh>

          {/* Optical Glass Lens Assembly */}
          <mesh position={[0, -0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.24, 32]} />
            <meshPhysicalMaterial
              color="#38bdf8"
              transmission={0.85}
              opacity={1}
              transparent={true}
              roughness={0.05}
              ior={1.52}
              reflectivity={0.9}
            />
          </mesh>

          {/* Internal Lens Sensor Iris Ring */}
          <mesh position={[0, -0.15, 0]}>
            <torusGeometry args={[0.2, 0.02, 16, 32]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>
    </SatelliteSubsystem>
  );
};
