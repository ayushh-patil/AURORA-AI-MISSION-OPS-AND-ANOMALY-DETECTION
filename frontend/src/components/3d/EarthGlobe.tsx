import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface EarthGlobeProps {
  radius?: number;
  position?: [number, number, number];
}

// Procedural high-fidelity Earth texture generator (guaranteed to work offline & instantly)
function createProceduralEarthTexture(): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean background with subtle latitude gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0, '#041630');
  oceanGrad.addColorStop(0.2, '#062852');
  oceanGrad.addColorStop(0.5, '#073268');
  oceanGrad.addColorStop(0.8, '#062852');
  oceanGrad.addColorStop(1, '#041630');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, W, H);

  // Helper for drawing continent shapes
  const drawContinent = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string,
    detailColor: string
  ) => {
    ctx.save();
    ctx.beginPath();
    for (let angle = 0; angle < Math.PI * 2; angle += 0.08) {
      const noise = (Math.sin(angle * 7) + Math.cos(angle * 13) + Math.sin(angle * 23)) * 0.18;
      const r_x = rx * (1 + noise);
      const r_y = ry * (1 + noise);
      const px = cx + Math.cos(angle) * r_x;
      const py = cy + Math.sin(angle) * r_y;
      if (angle === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Internal vegetation / terrain accents
    ctx.beginPath();
    for (let angle = 0; angle < Math.PI * 2; angle += 0.15) {
      const r_x = rx * 0.6 * (1 + Math.sin(angle * 5) * 0.25);
      const r_y = ry * 0.6 * (1 + Math.cos(angle * 4) * 0.25);
      const px = cx + Math.cos(angle) * r_x;
      const py = cy + Math.sin(angle) * r_y;
      if (angle === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = detailColor;
    ctx.fill();
    ctx.restore();
  };

  // Eurasia & Africa landmass
  drawContinent(W * 0.55, H * 0.35, W * 0.22, H * 0.18, '#2d5a27', '#4b7d34');
  drawContinent(W * 0.52, H * 0.58, W * 0.12, H * 0.22, '#6b6638', '#4b5522'); // Africa
  drawContinent(W * 0.72, H * 0.42, W * 0.14, H * 0.16, '#284e22', '#3d6e2e'); // East Asia
  drawContinent(W * 0.62, H * 0.48, W * 0.07, H * 0.11, '#4a6730', '#63843e'); // India / South Asia
  drawContinent(W * 0.78, H * 0.72, W * 0.09, H * 0.12, '#856434', '#a07840'); // Australia

  // Americas landmass
  drawContinent(W * 0.24, H * 0.34, W * 0.16, H * 0.19, '#2f5e2b', '#487d3e'); // North America
  drawContinent(W * 0.30, H * 0.66, W * 0.11, H * 0.22, '#214e1d', '#326c2c'); // South America
  drawContinent(W * 0.21, H * 0.50, W * 0.04, H * 0.08, '#2f5e2b', '#487d3e'); // Central America

  // Polar Ice Caps
  const northCap = ctx.createLinearGradient(0, 0, 0, H * 0.12);
  northCap.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  northCap.addColorStop(0.7, 'rgba(220, 240, 255, 0.85)');
  northCap.addColorStop(1, 'rgba(200, 230, 255, 0.0)');
  ctx.fillStyle = northCap;
  ctx.fillRect(0, 0, W, H * 0.12);

  const southCap = ctx.createLinearGradient(0, H * 0.88, 0, H);
  southCap.addColorStop(0, 'rgba(200, 230, 255, 0.0)');
  southCap.addColorStop(0.3, 'rgba(220, 240, 255, 0.85)');
  southCap.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
  ctx.fillStyle = southCap;
  ctx.fillRect(0, H * 0.88, W, H * 0.12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Procedural Cloud Texture
function createProceduralCloudTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  // Cloud bands and swirl clusters
  const drawCloudBand = (cy: number, thickness: number, opacity: number) => {
    ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    for (let x = 0; x < W; x += 15) {
      const yOffset = Math.sin(x * 0.02) * 18 + Math.cos(x * 0.05) * 10;
      const radius = thickness * (0.6 + Math.sin(x * 0.03) * 0.4);
      ctx.beginPath();
      ctx.arc(x, cy + yOffset, Math.max(2, radius), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawCloudBand(H * 0.22, 28, 0.55);
  drawCloudBand(H * 0.38, 22, 0.45);
  drawCloudBand(H * 0.50, 32, 0.65); // Tropical cyclone / ITCZ band
  drawCloudBand(H * 0.65, 24, 0.50);
  drawCloudBand(H * 0.80, 30, 0.60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export const EarthGlobe: React.FC<EarthGlobeProps> = ({
  radius = 9.5,
  position = [0, -15, -5],
}) => {
  const earthRef = useRef<THREE.Group>(null);
  const cloudRef = useRef<THREE.Mesh>(null);

  // Load procedural textures first (guarantees immediate high-quality render)
  const defaultDayTex = useMemo(() => createProceduralEarthTexture(), []);
  const defaultCloudTex = useMemo(() => createProceduralCloudTexture(), []);

  const [earthTexture, setEarthTexture] = useState<THREE.Texture>(defaultDayTex);
  const [cloudTexture, setCloudTexture] = useState<THREE.Texture>(defaultCloudTex);

  // Attempt to upgrade to high-res NASA Blue Marble photo textures asynchronously
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-blue-marble.jpg',
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        setEarthTexture(tex);
      },
      undefined,
      () => {
        // Fallback to procedural texture seamlessly if offline
      }
    );

    loader.load(
      'https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-clouds.png',
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        setCloudTexture(tex);
      },
      undefined,
      () => {}
    );
  }, []);

  useFrame((_, delta) => {
    if (earthRef.current) earthRef.current.rotation.y += 0.015 * delta;
    if (cloudRef.current) cloudRef.current.rotation.y += 0.020 * delta;
  });

  // Calculate orbital radius from Earth centre to satellite at [0,0,0]
  const orbitRadius = Math.sqrt(
    position[0] ** 2 + position[1] ** 2 + position[2] ** 2
  );

  return (
    <group position={position}>
      {/* ── Main Rotating Earth Core ── */}
      <group ref={earthRef}>
        <mesh receiveShadow castShadow>
          <sphereGeometry args={[radius, 96, 96]} />
          <meshPhongMaterial
            map={earthTexture}
            specular={new THREE.Color(0x224488)}
            shininess={25}
          />
        </mesh>

        {/* ── Ocean Specular Water Glint Layer ── */}
        <mesh scale={[1.002, 1.002, 1.002]}>
          <sphereGeometry args={[radius, 48, 48]} />
          <meshPhongMaterial
            color="#0b2447"
            transparent
            opacity={0.08}
            specular={new THREE.Color(0x70b4ff)}
            shininess={140}
          />
        </mesh>
      </group>

      {/* ── Animated Atmospheric Cloud Layer ── */}
      <mesh ref={cloudRef} scale={[1.014, 1.014, 1.014]}>
        <sphereGeometry args={[radius, 64, 64]} />
        <meshStandardMaterial
          map={cloudTexture}
          transparent
          opacity={0.72}
          depthWrite={false}
          roughness={1}
        />
      </mesh>

      {/* ── Inner Atmospheric Cyan Scattering Shell ── */}
      <mesh scale={[1.028, 1.028, 1.028]}>
        <sphereGeometry args={[radius, 48, 48]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.12}
          side={THREE.BackSide}
        />
      </mesh>

      {/* ── Outer Horizon Blue Rim Glow (Limb Scattering from reference image) ── */}
      <mesh scale={[1.065, 1.065, 1.065]}>
        <sphereGeometry args={[radius, 48, 48]} />
        <meshBasicMaterial
          color="#0ea5e9"
          transparent
          opacity={0.18}
          side={THREE.BackSide}
        />
      </mesh>

      {/* ── Outer Deep Blue Exosphere Halo ── */}
      <mesh scale={[1.12, 1.12, 1.12]}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial
          color="#1e40af"
          transparent
          opacity={0.07}
          side={THREE.BackSide}
        />
      </mesh>

      {/* ── Primary Orbit Ground Track Ring ── */}
      <mesh rotation={[Math.PI / 3.2, 0.25, Math.PI / 7]}>
        <ringGeometry args={[orbitRadius - 0.05, orbitRadius + 0.05, 192]} />
        <meshBasicMaterial
          color="#06b6d4"
          side={THREE.DoubleSide}
          transparent
          opacity={0.65}
        />
      </mesh>

      {/* ── Secondary Inclined Trajectory Track ── */}
      <mesh rotation={[Math.PI / 4.8, 0.9, -Math.PI / 5]}>
        <ringGeometry args={[orbitRadius - 0.03, orbitRadius + 0.03, 192]} />
        <meshBasicMaterial
          color="#818cf8"
          side={THREE.DoubleSide}
          transparent
          opacity={0.35}
        />
      </mesh>
    </group>
  );
};
