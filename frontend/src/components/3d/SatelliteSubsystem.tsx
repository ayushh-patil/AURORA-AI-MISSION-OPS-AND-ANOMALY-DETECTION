import React from 'react';
import { ComponentId, ComponentHealthState } from './types';

interface SatelliteSubsystemProps {
  id: ComponentId;
  name: string;
  healthState?: ComponentHealthState;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  children: React.ReactNode;
}

export const getHealthColors = (healthState: ComponentHealthState = 'NOMINAL') => {
  switch (healthState) {
    case 'NOMINAL':
      return {
        emissive: '#10b981',
        emissiveIntensity: 0.15,
        wireframeColor: '#34d399',
      };
    case 'WARNING':
      return {
        emissive: '#f59e0b',
        emissiveIntensity: 0.6,
        wireframeColor: '#fbbf24',
      };
    case 'CRITICAL':
      return {
        emissive: '#ef4444',
        emissiveIntensity: 1.0,
        wireframeColor: '#f87171',
      };
    case 'ISOLATED':
      return {
        emissive: '#a855f7',
        emissiveIntensity: 0.4,
        wireframeColor: '#c084fc',
      };
  }
};

export const SatelliteSubsystem: React.FC<SatelliteSubsystemProps> = ({
  id,
  name,
  healthState = 'NOMINAL',
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  children,
}) => {
  return (
    <group
      name={`subsystem-${id}`}
      userData={{ componentId: id, componentName: name, healthState }}
      position={position}
      rotation={rotation}
      scale={scale}
    >
      {children}
    </group>
  );
};
