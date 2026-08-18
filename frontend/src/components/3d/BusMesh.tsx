import React from 'react';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface BusMeshProps {
  healthState?: ComponentHealthState;
}

export const BusMesh: React.FC<BusMeshProps> = ({ healthState = 'NOMINAL' }) => {
  const colors = getHealthColors(healthState);

  // Realistic satellite bus: silver/titanium chassis, MLI thermal blanket panels,
  // equipment panels, structural ribs — matching the reference image aesthetic.
  return (
    <SatelliteSubsystem id="bus" name="Spacecraft Bus Structure" healthState={healthState}>

      {/* ── Primary Chassis Box (1.2 × 1.6 × 1.2 m) ── */}
      <mesh castShadow receiveShadow position={[0, 0, 0]}>
        <boxGeometry args={[1.2, 1.6, 1.2]} />
        <meshStandardMaterial
          color="#b0b8c8"        // Brushed aluminium / titanium
          metalness={0.88}
          roughness={0.18}
          emissive={colors.emissive}
          emissiveIntensity={colors.emissiveIntensity}
        />
      </mesh>

      {/* ── MLI Thermal Blanket Panels (+Z / -Z faces) — gold Kapton foil ── */}
      <mesh position={[0, 0, 0.605]}>
        <boxGeometry args={[1.18, 1.58, 0.004]} />
        <meshStandardMaterial color="#c8960c" metalness={0.7} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0, -0.605]}>
        <boxGeometry args={[1.18, 1.58, 0.004]} />
        <meshStandardMaterial color="#c8960c" metalness={0.7} roughness={0.45} />
      </mesh>

      {/* ── MLI side panels (+X / -X smaller patch) ── */}
      <mesh position={[0.605, 0.3, 0]}>
        <boxGeometry args={[0.004, 0.9, 1.18]} />
        <meshStandardMaterial color="#c8960c" metalness={0.7} roughness={0.45} />
      </mesh>
      <mesh position={[-0.605, 0.3, 0]}>
        <boxGeometry args={[0.004, 0.9, 1.18]} />
        <meshStandardMaterial color="#c8960c" metalness={0.7} roughness={0.45} />
      </mesh>

      {/* ── Thermal Radiator Panels (port & starboard white) ── */}
      <mesh position={[0.612, -0.35, 0]}>
        <boxGeometry args={[0.005, 0.7, 1.0]} />
        <meshStandardMaterial color="#e8edf2" metalness={0.55} roughness={0.12} />
      </mesh>
      <mesh position={[-0.612, -0.35, 0]}>
        <boxGeometry args={[0.005, 0.7, 1.0]} />
        <meshStandardMaterial color="#e8edf2" metalness={0.55} roughness={0.12} />
      </mesh>

      {/* ── Equipment Panel Face (-Y nadir side) grey ── */}
      <mesh position={[0, -0.802, 0]}>
        <boxGeometry args={[1.18, 0.005, 1.18]} />
        <meshStandardMaterial color="#6b7280" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* ── Structural Corner Extrusions (4 vertical rails) ── */}
      {([-0.58, 0.58] as number[]).flatMap((x) =>
        ([-0.58, 0.58] as number[]).map((z) => (
          <mesh key={`rail-${x}-${z}`} position={[x, 0, z]} castShadow>
            <boxGeometry args={[0.055, 1.65, 0.055]} />
            <meshStandardMaterial color="#374151" metalness={0.96} roughness={0.15} />
          </mesh>
        ))
      )}

      {/* ── Horizontal Belt Frames (top / mid / bottom) ── */}
      {[-0.75, 0.0, 0.75].map((y) => (
        <mesh key={`belt-${y}`} position={[0, y, 0]}>
          <boxGeometry args={[1.25, 0.045, 1.25]} />
          <meshStandardMaterial color="#374151" metalness={0.96} roughness={0.15} />
        </mesh>
      ))}

      {/* ── RCS Quad Thruster Pods (4 corners, nadir face) ── */}
      {([-0.52, 0.52] as number[]).flatMap((x) =>
        ([-0.52, 0.52] as number[]).map((z) => (
          <mesh key={`rcs-${x}-${z}`} position={[x, -0.82, z]} castShadow>
            <cylinderGeometry args={[0.065, 0.07, 0.14, 12]} />
            <meshStandardMaterial color="#1f2937" metalness={0.92} roughness={0.25} />
          </mesh>
        ))
      )}

      {/* ── Star Tracker Baffle (top face) ── */}
      <mesh position={[0.32, 0.82, -0.28]}>
        <cylinderGeometry args={[0.07, 0.09, 0.2, 16]} />
        <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.3} />
      </mesh>
      {/* Star tracker lens */}
      <mesh position={[0.32, 0.94, -0.28]}>
        <circleGeometry args={[0.065, 16]} />
        <meshPhysicalMaterial color="#0ea5e9" transmission={0.9} roughness={0.04} ior={1.5} />
      </mesh>

      {/* ── Propulsion Tank Bulge (centre bottom) ── */}
      <mesh position={[0, -0.55, 0]}>
        <sphereGeometry args={[0.38, 24, 24]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.85} roughness={0.2} />
      </mesh>

    </SatelliteSubsystem>
  );
};
