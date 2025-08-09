'use client';

import React, { useRef, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Line, Html } from '@react-three/drei';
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
    
    const width = strikes.length;
    const height = dtes.length;
    
    // Create geometry
    const geometry = new THREE.PlaneGeometry(width - 1, height - 1, width - 1, height - 1);
    const positions = geometry.attributes.position.array as Float32Array;
    const colors = new Float32Array(positions.length);
    
    // Map gamma values to surface
    for (let i = 0; i < positions.length; i += 3) {
      const x = Math.floor((positions[i] + (width - 1) / 2));
      const y = Math.floor((positions[i + 1] + (height - 1) / 2));
      
      if (x >= 0 && x < width && y >= 0 && y < height) {
        const strike = strikes[x];
        const dte = dtes[y];
        
        const point = points.find(p => 
          Math.abs(p.strike - strike) < 0.01 && Math.abs(p.dte - dte) < 0.01
        );
        
        if (point) {
          // Set Z position (gamma value)
          positions[i + 2] = point.gamma * 1000; // Scale for visibility
          
          // Set colors based on gamma value
          const normalizedGamma = Math.max(-1, Math.min(1, point.gamma * 100));
          if (colorScheme === 'heatmap') {
            colors[i] = normalizedGamma > 0 ? normalizedGamma : 0; // Red
            colors[i + 1] = Math.abs(normalizedGamma); // Green
            colors[i + 2] = normalizedGamma < 0 ? -normalizedGamma : 0; // Blue
          } else {
            // Professional color scheme
            colors[i] = normalizedGamma > 0 ? 0.2 + normalizedGamma * 0.8 : 0.1; // Red
            colors[i + 1] = 0.8 - Math.abs(normalizedGamma) * 0.3; // Green
            colors[i + 2] = normalizedGamma < 0 ? 0.2 + (-normalizedGamma) * 0.8 : 0.9; // Blue
          }
        }
      }
    }
    
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    
    // Create material
    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      shininess: 100,
    });
    
    return { geometry, material };
  }, [points, colorScheme]);
  
  useFrame((state) => {
    if (meshRef.current) {
      // Subtle animation
      meshRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.1) * 0.02;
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
          color="rgba(255, 255, 255, 0.2)"
          lineWidth={1}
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
          color="rgba(255, 255, 255, 0.2)"
          lineWidth={1}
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
      
      {/* Current price indicator */}
      <Line
        points={[
          [0, -dtes.length / 2, -100],
          [0, dtes.length / 2, 100]
        ]}
        color="yellow"
        lineWidth={3}
      />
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

function CameraController() {
  const { camera, gl } = useThree();
  
  useEffect(() => {
    camera.position.set(15, 15, 15);
    camera.lookAt(0, 0, 0);
  }, [camera]);
  
  return (
    <OrbitControls
      enableDamping
      dampingFactor={0.05}
      minDistance={5}
      maxDistance={50}
      maxPolarAngle={Math.PI / 2}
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
    <div className="w-full h-96 bg-gray-900 rounded-lg relative">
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
        camera={{ position: [15, 15, 15], fov: 60 }}
        style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' }}
      >
        <CameraController />
        
        {/* Lighting */}
        <ambientLight intensity={0.4} />
        <directionalLight 
          position={[10, 10, 10]} 
          intensity={0.8} 
          castShadow 
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <pointLight position={[-10, -10, -10]} intensity={0.3} />
        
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
