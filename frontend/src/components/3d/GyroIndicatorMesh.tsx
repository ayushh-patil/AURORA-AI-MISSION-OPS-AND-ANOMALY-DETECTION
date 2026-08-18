import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface GyroIndicatorMeshProps {
  healthState?: ComponentHealthState;
}

export const GyroIndicatorMesh: React.FC<GyroIndicatorMeshProps> = ({
  healthState = 'NOMINAL',
}) => {
  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const colors = getHealthColors(healthState);

  // Slow continuous rotation of IMU reference gimbals
  useFrame((_, delta) => {
    if (outerRingRef.current && healthState !== 'ISOLATED') {
      outerRingRef.current.rotation.z += 0.5 * delta;
    }
    if (innerRingRef.current && healthState !== 'ISOLATED') {
      innerRingRef.current.rotation.x += 0.8 * delta;
    }
  });

  return (
    <SatelliteSubsystem
      id="gyro_indicator"
      name="Inertial Measurement Unit / Gyro Sensor Assembly"
      healthState={healthState}
      position={[0, 0, 0]}
    >
      <group>
        {/* Outer Gimbal Ring (Roll Axis) */}
        <group ref={outerRingRef}>
          <mesh>
            <torusGeometry args={[0.22, 0.012, 12, 32]} />
            <meshStandardMaterial
              color="#0ea5e9"
              emissive={colors.emissive}
              emissiveIntensity={colors.emissiveIntensity}
            />
          </mesh>

          {/* Inner Gimbal Ring (Pitch Axis) */}
          <group ref={innerRingRef} rotation={[Math.PI / 3, 0, 0]}>
            <mesh>
              <torusGeometry args={[0.17, 0.01, 12, 32]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.9} roughness={0.1} />
            </mesh>

            {/* Central Gyro Sensor Core Cube */}
            <mesh>
              <boxGeometry args={[0.1, 0.1, 0.1]} />
              <meshStandardMaterial
                color="#0284c7"
                emissive="#0369a1"
                emissiveIntensity={0.8}
                metalness={0.95}
                roughness={0.1}
              />
            </mesh>
          </group>
        </group>
      </group>
    </SatelliteSubsystem>
  );
};
