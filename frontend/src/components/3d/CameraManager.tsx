import React, { useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type CameraPresetMode = 'RESET' | 'FOLLOW' | 'TOP' | 'FRONT' | 'SIDE' | 'EARTH' | 'FREE';

interface CameraManagerProps {
  mode: CameraPresetMode;
  controlsRef?: React.RefObject<any>;
}

// Optimized camera viewpoints showing satellite details clearly with Earth in background
export const PRESET_POSITIONS: Record<
  CameraPresetMode,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  RESET: { pos: [4.6, 2.2, 5.2], target: [0, 0, 0], label: 'Isometric Overview' },
  TOP: { pos: [0.01, 7.2, 0.4], target: [0, 0, 0], label: 'Top-Down View' },
  FRONT: { pos: [0, 0.6, 6.0], target: [0, 0, 0], label: 'Direct Front View' },
  SIDE: { pos: [6.2, 0.8, 0.2], target: [0, 0, 0], label: 'Side Wing View' },
  EARTH: { pos: [0.2, 2.8, 7.8], target: [0, -3.5, -4], label: 'Orbital Horizon View' },
  FOLLOW: { pos: [2.8, 1.4, 3.4], target: [0, 0, 0], label: 'Close Inspection' },
  FREE: { pos: [4.6, 2.2, 5.2], target: [0, 0, 0], label: 'Free Orbit Camera' },
};

export const CameraManager: React.FC<CameraManagerProps> = ({ mode, controlsRef }) => {
  const { camera } = useThree();
  const targetPosRef = React.useRef<THREE.Vector3>(new THREE.Vector3(4.6, 2.2, 5.2));
  const targetLookRef = React.useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const activeModeRef = React.useRef<CameraPresetMode>(mode);

  useEffect(() => {
    activeModeRef.current = mode;
    if (mode !== 'FREE') {
      const preset = PRESET_POSITIONS[mode] || PRESET_POSITIONS.RESET;
      targetPosRef.current.set(...preset.pos);
      targetLookRef.current.set(...preset.target);
    }
  }, [mode]);

  useFrame((_, delta) => {
    if (activeModeRef.current !== 'FREE') {
      // Smooth camera interpolation
      camera.position.lerp(targetPosRef.current, Math.min(1.0, 3.5 * delta));

      if (controlsRef?.current) {
        controlsRef.current.target.lerp(targetLookRef.current, Math.min(1.0, 3.5 * delta));
        controlsRef.current.update();
      }
    }
  });

  return null;
};
