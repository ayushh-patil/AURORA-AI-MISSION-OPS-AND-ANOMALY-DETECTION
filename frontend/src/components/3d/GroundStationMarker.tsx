import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface GroundStationMarkerProps {
  visible: boolean;
  earthPosition?: [number, number, number];
  earthRadius?: number;
}

export const GroundStationMarker: React.FC<GroundStationMarkerProps> = ({
  visible,
  earthPosition = [0, -14, -4],
  earthRadius = 9,
}) => {
  const lineRef = useRef<THREE.Line>(null);

  // Position of ISTRAC Bangalore ground station on Earth sphere surface
  // Convert Lat 13.0°N, Lon 77.5°E to 3D Cartesian relative to Earth center
  const latRad = (13.0 * Math.PI) / 180;
  const lonRad = (77.5 * Math.PI) / 180;
  const gsRelX = earthRadius * Math.cos(latRad) * Math.cos(lonRad);
  const gsRelY = earthRadius * Math.sin(latRad);
  const gsRelZ = earthRadius * Math.cos(latRad) * Math.sin(lonRad);

  const gsWorldPos: [number, number, number] = [
    earthPosition[0] + gsRelX,
    earthPosition[1] + gsRelY,
    earthPosition[2] + gsRelZ,
  ];

  // Dynamically update line geometry connecting GS to Satellite [0, 0, 0]
  useFrame(() => {
    if (lineRef.current && visible) {
      const positions = lineRef.current.geometry.attributes.position;
      positions.setXYZ(0, gsWorldPos[0], gsWorldPos[1], gsWorldPos[2]);
      positions.setXYZ(1, 0, 0, 0); // Satellite origin
      positions.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Ground Station Location Marker Pin on Earth Surface */}
      <group position={gsWorldPos}>
        {/* Red / Emerald GS Marker Sphere */}
        <mesh>
          <sphereGeometry args={[0.25, 16, 16]} />
          <meshBasicMaterial color={visible ? '#10b981' : '#f43f5e'} />
        </mesh>

        {/* Pulsing Signal Beacon Ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.5, 16]} />
          <meshBasicMaterial
            color={visible ? '#34d399' : '#fb7185'}
            transparent={true}
            opacity={0.7}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Ground Observation Mission Target Marker (Earth Surface Point) */}
      <group position={[earthPosition[0] + 2, earthPosition[1] + earthRadius * 0.9, earthPosition[2] + 4]}>
        <mesh>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshBasicMaterial color="#38bdf8" />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.25, 0.45, 16]} />
          <meshBasicMaterial color="#38bdf8" transparent={true} opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Communication Visibility Beam (Rendered when GS link is visible) */}
      {visible && (
        <line ref={lineRef as any}>
          <bufferGeometry args={[]}>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([...gsWorldPos, 0, 0, 0])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineDashedMaterial
            color="#06b6d4"
            dashSize={0.4}
            gapSize={0.2}
            linewidth={2}
            transparent={true}
            opacity={0.85}
          />
        </line>
      )}
    </group>
  );
};
