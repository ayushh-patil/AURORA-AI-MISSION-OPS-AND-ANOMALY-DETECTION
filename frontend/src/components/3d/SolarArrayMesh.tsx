import React from 'react';
import * as THREE from 'three';
import { ComponentHealthState } from './types';
import { SatelliteSubsystem, getHealthColors } from './SatelliteSubsystem';

interface SolarArrayMeshProps {
  side: 'left' | 'right';
  deploymentPct: number;   // 0–100
  rotationAngleDeg: number;
  healthState?: ComponentHealthState;
}

// Solar cell texture via canvas – generates a dark blue grid pattern
function makeSolarCellTexture(cols: number, rows: number): THREE.CanvasTexture {
  const W = 512, H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Base cell colour – deep navy/black like the reference
  ctx.fillStyle = '#0a1628';
  ctx.fillRect(0, 0, W, H);

  // Cell fill
  const cellW = W / cols, cellH = H / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0d1f3c' : '#0a1628';
      ctx.fillRect(c * cellW + 1, r * cellH + 1, cellW - 2, cellH - 2);
    }
  }

  // Grid lines – subtle metallic grey like reference image cells
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 1.5;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * cellH); ctx.lineTo(W, r * cellH); ctx.stroke();
  }
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath(); ctx.moveTo(c * cellW, 0); ctx.lineTo(c * cellW, H); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const SolarArrayMesh: React.FC<SolarArrayMeshProps> = ({
  side,
  deploymentPct,
  rotationAngleDeg,
  healthState = 'NOMINAL',
}) => {
  const componentId = side === 'left' ? 'solar_left' : 'solar_right';
  const name = side === 'left' ? 'Solar Array Left (-X)' : 'Solar Array Right (+X)';
  const dir = side === 'left' ? -1 : 1;
  const colors = getHealthColors(healthState);

  const hingeRad = ((100 - Math.max(0, Math.min(100, deploymentPct))) / 100) * (Math.PI / 2);
  const trackRad = (rotationAngleDeg * Math.PI) / 180;

  // Three wide panels (matching reference: 4 sub-segments per panel = wide array)
  // Each panel: 0.9 wide × 1.5 tall, 3 panels = 2.7 m span per wing
  const panelW = 0.9;
  const panelH = 1.5;
  const panelT = 0.028;
  const panelOffsets = [0.5, 1.5, 2.5]; // along X from hinge

  // Generate texture once (not inside render per frame)
  const cellTex = React.useMemo(() => makeSolarCellTexture(6, 10), []);

  return (
    <SatelliteSubsystem id={componentId} name={name} healthState={healthState}>
      {/* ── Root boom attachment at bus edge ── */}
      <group position={[dir * 0.61, 0, 0]}>

        {/* Yoke cross-bar */}
        <mesh position={[dir * 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.24, 12]} />
          <meshStandardMaterial color="#4b5563" metalness={0.92} roughness={0.18} />
        </mesh>

        {/* Hinge + sun-tracking rotation group */}
        <group
          position={[dir * 0.25, 0, 0]}
          rotation={[0, dir * hingeRad, dir * trackRad]}
        >
          {/* Main deployment boom tube */}
          <mesh position={[dir * 1.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 2.7, 10]} />
            <meshStandardMaterial color="#374151" metalness={0.94} roughness={0.14} />
          </mesh>

          {panelOffsets.map((offset, idx) => (
            <group key={`panel-${idx}`} position={[dir * offset, 0, 0]}>

              {/* ── Carbon-fibre panel substrate frame ── */}
              <mesh castShadow receiveShadow>
                <boxGeometry args={[panelW, panelH, panelT]} />
                <meshStandardMaterial color="#111827" metalness={0.7} roughness={0.45} />
              </mesh>

              {/* ── Photovoltaic cell face (sun side, +Z) ── */}
              <mesh position={[0, 0, panelT / 2 + 0.001]}>
                <planeGeometry args={[panelW - 0.04, panelH - 0.04]} />
                <meshStandardMaterial
                  map={cellTex}
                  color="#0c1f40"
                  metalness={0.75}
                  roughness={0.12}
                  emissive={colors.emissive}
                  emissiveIntensity={colors.emissiveIntensity * 0.6}
                />
              </mesh>

              {/* ── Cell grid highlight lines ── */}
              {/* Horizontal wires */}
              {Array.from({ length: 5 }, (_, r) => (
                <mesh key={`hw-${r}`} position={[0, -0.55 + r * 0.28, panelT / 2 + 0.003]}>
                  <boxGeometry args={[panelW - 0.06, 0.006, 0.003]} />
                  <meshStandardMaterial color="#1e3a5f" metalness={0.9} roughness={0.2} />
                </mesh>
              ))}
              {/* Vertical wires */}
              {Array.from({ length: 3 }, (_, c) => (
                <mesh key={`vw-${c}`} position={[-0.26 + c * 0.26, 0, panelT / 2 + 0.003]}>
                  <boxGeometry args={[0.006, panelH - 0.06, 0.003]} />
                  <meshStandardMaterial color="#1e3a5f" metalness={0.9} roughness={0.2} />
                </mesh>
              ))}

              {/* ── Rear face (dark backing) ── */}
              <mesh position={[0, 0, -(panelT / 2 + 0.001)]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[panelW - 0.04, panelH - 0.04]} />
                <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.5} />
              </mesh>

              {/* ── Edge frame extrusions ── */}
              <mesh position={[0, panelH / 2, 0]}>
                <boxGeometry args={[panelW + 0.02, 0.03, panelT + 0.02]} />
                <meshStandardMaterial color="#374151" metalness={0.96} roughness={0.14} />
              </mesh>
              <mesh position={[0, -panelH / 2, 0]}>
                <boxGeometry args={[panelW + 0.02, 0.03, panelT + 0.02]} />
                <meshStandardMaterial color="#374151" metalness={0.96} roughness={0.14} />
              </mesh>

              {/* ── Hinge pin between panels ── */}
              {idx < panelOffsets.length - 1 && (
                <mesh position={[dir * (panelW / 2 + 0.01), 0, 0]}>
                  <cylinderGeometry args={[0.025, 0.025, panelH - 0.1, 10]} />
                  <meshStandardMaterial color="#6b7280" metalness={0.95} roughness={0.1} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      </group>
    </SatelliteSubsystem>
  );
};
