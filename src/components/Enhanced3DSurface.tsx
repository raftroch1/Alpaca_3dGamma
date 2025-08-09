'use client';

import React, { useRef, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Line, Html, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { GammaSurface, GammaSurfacePoint } from '../types';
import { GammaExposureData } from '../lib/gammaAnalytics';

interface Enhanced3DSurfaceProps {
  gammaSurface: GammaSurface;
  gammaData: GammaExposureData;
  spotPrice: number;
  symbol: string;
  showGrid?: boolean;
  showLabels?: boolean;
  colorScheme?: 'default' | 'heatmap' | 'professional';
}

interface SurfaceGeometryProps {
  points: GammaSurfacePoint[];
  spotPrice: number;
  zeroGammaLevel: number;
  colorScheme: string;
}

function SurfaceGeometry({ points, spotPrice, zeroGammaLevel, colorScheme }: SurfaceGeometryProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const { geometry, material } = useMemo(() => {
    // Create grid dimensions
    const strikes = [...new Set(points.map(p => p.strike))].sort((a, b) => a - b);
    const dtes = [...new Set(points.map(p => p.dte))].sort((a, b) => a - b);
    
    const strikeCount = strikes.length;
    const dteCount = dtes.length;
    
    // Create a lookup grid for faster gamma value access
    const gammaGrid: number[][] = [];
    for (let i = 0; i < strikeCount; i++) {
      gammaGrid[i] = [];
      for (let j = 0; j < dteCount; j++) {
        const strike = strikes[i];
        const dte = dtes[j];
        const point = points.find(p => 
          Math.abs(p.strike - strike) < 2.5 && Math.abs(p.dte - dte) < 0.5
        );
        gammaGrid[i][j] = point ? point.gamma : 0;
      }
    }
    
    // Bilinear interpolation function for smooth surface
    const getInterpolatedGamma = (u: number, v: number): number => {
      const x = u * (strikeCount - 1);
      const y = v * (dteCount - 1);
      
      const x1 = Math.floor(x);
      const x2 = Math.min(x1 + 1, strikeCount - 1);
      const y1 = Math.floor(y);
      const y2 = Math.min(y1 + 1, dteCount - 1);
      
      const fx = x - x1;
      const fy = y - y1;
      
      const g11 = gammaGrid[x1]?.[y1] || 0;
      const g12 = gammaGrid[x1]?.[y2] || 0;
      const g21 = gammaGrid[x2]?.[y1] || 0;
      const g22 = gammaGrid[x2]?.[y2] || 0;
      
      // Bilinear interpolation
      const g1 = g11 * (1 - fx) + g21 * fx;
      const g2 = g12 * (1 - fx) + g22 * fx;
      return g1 * (1 - fy) + g2 * fy;
    };
    
    // Create smooth gamma surface using Three.js BufferGeometry (modern approach)
    const segmentsX = 64;
    const segmentsY = 64;
    
    // Create BufferGeometry for the surface
    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    
    // Generate vertices in a grid pattern with smooth interpolation
    for (let j = 0; j <= segmentsY; j++) {
      for (let i = 0; i <= segmentsX; i++) {
        const u = i / segmentsX;
        const v = j / segmentsY;
        
        // Get interpolated gamma value
        const gamma = getInterpolatedGamma(u, v);
        
        // Map u,v to strike/dte coordinates
        const x = (u - 0.5) * (strikeCount - 1);
        const y = (v - 0.5) * (dteCount - 1);
        const z = gamma * 10000; // Scale for visibility
        
        vertices.push(x, y, z);
        
        // Color based on gamma value - proper heatmap
        const normalizedGamma = Math.max(-1, Math.min(1, gamma * 100));
        
        if (normalizedGamma < -0.4) {
          // Strong negative gamma - Deep Blue
          colors.push(0.1, 0.2, 1.0);
        } else if (normalizedGamma < -0.1) {
          // Mild negative gamma - Cyan
          colors.push(0.2, 0.7, 0.9);
        } else if (normalizedGamma < 0.1) {
          // Near zero gamma - Light Blue/Green
          colors.push(0.3, 0.8, 0.6);
        } else if (normalizedGamma < 0.4) {
          // Low positive gamma - Green
          colors.push(0.2, 0.9, 0.3);
        } else if (normalizedGamma < 0.7) {
          // Medium positive gamma - Yellow
          colors.push(0.95, 0.95, 0.2);
        } else {
          // High positive gamma - Red/Orange
          colors.push(1.0, 0.5, 0.1);
        }
      }
    }
    
    // Generate indices for triangular mesh (proper topology)
    for (let j = 0; j < segmentsY; j++) {
      for (let i = 0; i < segmentsX; i++) {
        const a = i + (segmentsX + 1) * j;
        const b = i + (segmentsX + 1) * (j + 1);
        const c = (i + 1) + (segmentsX + 1) * (j + 1);
        const d = (i + 1) + (segmentsX + 1) * j;
        
        // Two triangles per quad for smooth surface
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
    

    
    // Set geometry attributes using modern Three.js BufferGeometry approach
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); // Essential for smooth shading
    
    // Create material for smooth surface
    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      shininess: 20,
      specular: new THREE.Color(0x222222),
      wireframe: false,
      flatShading: false, // Smooth shading
    });
    
    return { geometry, material };
  }, [points, colorScheme]);
  
  useFrame((state) => {
    if (meshRef.current) {
      // Subtle animation
      meshRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.05) * 0.01;
    }
  });
  
  return (
    <mesh ref={meshRef} geometry={geometry} material={material} />
  );
}

function GridLines({ gammaSurface, spotPrice, zeroGammaLevel }: {
  gammaSurface: GammaSurface;
  spotPrice: number;
  zeroGammaLevel: number;
}) {
  const strikes = [...new Set(gammaSurface.points.map(p => p.strike))].sort((a, b) => a - b);
  const dtes = [...new Set(gammaSurface.points.map(p => p.dte))].sort((a, b) => a - b);
  
  return (
    <group>
      {/* Strike price grid lines */}
      {strikes.filter((_, i: number) => i % 2 === 0).map((strike, i) => (
        <Line
          key={`strike-${i}`}
          points={[
            [i * 2 - strikes.length / 2, -dtes.length / 2, -50],
            [i * 2 - strikes.length / 2, dtes.length / 2, -50]
          ]}
          color="rgba(100, 150, 255, 0.3)"
          lineWidth={0.5}
        />
      ))}
      
      {/* DTE grid lines */}
      {dtes.filter((_, i: number) => i % 2 === 0).map((dte, i) => (
        <Line
          key={`dte-${i}`}
          points={[
            [-strikes.length / 2, i * 2 - dtes.length / 2, -50],
            [strikes.length / 2, i * 2 - dtes.length / 2, -50]
          ]}
          color="rgba(100, 150, 255, 0.3)"
          lineWidth={0.5}
        />
      ))}
      
      {/* Zero gamma plane */}
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[strikes.length, dtes.length]} />
        <meshBasicMaterial 
          color="yellow" 
          transparent 
          opacity={0.1} 
          side={THREE.DoubleSide}
        />
      </mesh>
      
      {/* Removed distracting current price indicator line */}
    </group>
  );
}

function AxisLabels({ gammaSurface }: {
  gammaSurface: GammaSurface;
  spotPrice: number;
}) {
  const strikes = [...new Set(gammaSurface.points.map(p => p.strike))].sort((a, b) => a - b);
  const dtes = [...new Set(gammaSurface.points.map(p => p.dte))].sort((a, b) => a - b);
  
  return (
    <group>
      {/* Strike price labels */}
      {strikes.filter((_, i: number) => i % 3 === 0).map((strike, i) => (
        <Text
          key={`strike-label-${i}`}
          position={[i * 3 - strikes.length / 2, -dtes.length / 2 - 2, -50]}
          fontSize={0.8}
          color="white"
          anchorX="center"
          anchorY="middle"
        >
          ${strike.toFixed(0)}
        </Text>
      ))}
      
      {/* DTE labels */}
      {dtes.filter((_, i: number) => i % 2 === 0).map((dte, i) => (
        <Text
          key={`dte-label-${i}`}
          position={[-strikes.length / 2 - 2, i * 2 - dtes.length / 2, -50]}
          fontSize={0.6}
          color="white"
          anchorX="center"
          anchorY="middle"
          rotation={[0, 0, Math.PI / 2]}
        >
          {dte}D
        </Text>
      ))}
      
      {/* Axis titles */}
      <Text
        position={[0, -dtes.length / 2 - 4, -50]}
        fontSize={1.2}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        Strike Price
      </Text>
      
      <Text
        position={[-strikes.length / 2 - 4, 0, -50]}
        fontSize={1.2}
        color="white"
        anchorX="center"
        anchorY="middle"
        rotation={[0, 0, Math.PI / 2]}
      >
        Days to Expiry
      </Text>
      
      <Text
        position={[strikes.length / 2 + 2, dtes.length / 2 + 2, 50]}
        fontSize={1.2}
        color="white"
        anchorX="center"
        anchorY="middle"
        rotation={[Math.PI / 2, 0, 0]}
      >
        Total Gamma
      </Text>
    </group>
  );
}

function CameraController({ camera }: { camera: THREE.PerspectiveCamera }) {
  const { gl } = useThree();
  const controlsRef = useRef<any>();
  
  useFrame((state, delta) => {
    if (controlsRef.current) {
      controlsRef.current.update();
    }
  });
  
  useEffect(() => {
    if (controlsRef.current) {
      // Set initial camera position for better view
      camera.position.set(15, 15, 15);
      camera.lookAt(0, 0, 0);
      controlsRef.current.update();
    }
  }, [camera]);
  
  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      minDistance={10}
      maxDistance={80}
      maxPolarAngle={Math.PI * 0.45}
      enablePan
      panSpeed={0.8}
      rotateSpeed={0.6}
      zoomSpeed={1.2}
    />
  );
}

export default function Enhanced3DSurface({
  gammaSurface,
  gammaData,
  spotPrice,
  symbol,
  showGrid = true,
  showLabels = true,
  colorScheme = 'professional'
}: Enhanced3DSurfaceProps) {
  
  return (
    <div className="w-full h-[800px] bg-gray-900 rounded-lg relative">
      {/* Title and metrics overlay */}
      <div className="absolute top-4 left-4 z-10 bg-black/50 backdrop-blur-sm rounded-lg p-3">
        <h3 className="text-white font-bold text-lg mb-2">
          {symbol} 3D Gamma Surface
        </h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-gray-400">Current Price</div>
            <div className="text-yellow-400 font-bold">${spotPrice.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-gray-400">Zero Gamma</div>
            <div className="text-blue-400 font-bold">${gammaData.zeroGammaLevel.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-gray-400">Total Points</div>
            <div className="text-white font-bold">{gammaSurface.points.length}</div>
          </div>
          <div>
            <div className="text-gray-400">Max Gamma</div>
            <div className="text-green-400 font-bold">${gammaData.maxGammaStrike.toFixed(0)}</div>
          </div>
        </div>
      </div>
      
      {/* Controls overlay */}
      <div className="absolute top-4 right-4 z-10 bg-black/50 backdrop-blur-sm rounded-lg p-3">
        <div className="text-white text-sm space-y-2">
          <div>🖱️ Drag to rotate</div>
          <div>🔍 Scroll to zoom</div>
          <div>📊 {gammaSurface.points.length} data points</div>
        </div>
      </div>
      
      {/* Color legend */}
      <div className="absolute bottom-4 left-4 z-10 bg-black/50 backdrop-blur-sm rounded-lg p-3">
        <div className="text-white text-sm">
          <div className="mb-2 font-semibold">Gamma Levels</div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span>High +</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-yellow-500 rounded"></div>
              <span>Zero</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span>High -</span>
            </div>
          </div>
        </div>
      </div>
      
      <Canvas
        camera={{ position: [25, 25, 20], fov: 75 }}
        style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' }}
      >
        {/* Enhanced Lighting for better surface visibility */}
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 10, 5]} intensity={1.2} castShadow />
        <directionalLight position={[-10, -10, -5]} intensity={0.8} />
        <pointLight position={[0, 20, 10]} intensity={0.7} />
        
        {/* Camera Controls */}
        <OrbitControls
          enableDamping
          dampingFactor={0.05}
          minDistance={10}
          maxDistance={80}
          maxPolarAngle={Math.PI * 0.45}
          enablePan
          panSpeed={0.8}
          rotateSpeed={0.6}
          zoomSpeed={1.2}
        />
        
        {/* Main surface */}
        <SurfaceGeometry 
          points={gammaSurface.points}
          spotPrice={spotPrice}
          zeroGammaLevel={gammaData.zeroGammaLevel}
          colorScheme={colorScheme}
        />
        
        {/* Grid and labels */}
        {showGrid && (
          <GridLines 
            gammaSurface={gammaSurface}
            spotPrice={spotPrice}
            zeroGammaLevel={gammaData.zeroGammaLevel}
          />
        )}
        
        {showLabels && (
          <AxisLabels 
            gammaSurface={gammaSurface}
            spotPrice={spotPrice}
          />
        )}
      </Canvas>
    </div>
  );
}
